import { datastoreModels } from "./model-schema.js";
import { randomUUID } from "node:crypto";
import { Prisma } from "@prisma/client";
import type { Change, UnitTransport } from "./dynamo-unit.js";

type Row = Record<string, any>;
type Model = (typeof Prisma.dmmf.datamodel.models)[number];
const models = new Map(datastoreModels.map((model) => [model.name, model]));
const failure = (code: string, message: string): never => {
  throw new Prisma.PrismaClientKnownRequestError(message, {
    code,
    clientVersion: "dynamo-document-store",
  });
};
const scalar = (value: any) =>
  value instanceof Date ? value.getTime() : value;
const identity = (model: Model, row: Row) =>
  (
    model.primaryKey?.fields ??
    model.fields.filter((field) => field.isId).map((field) => field.name)
  )
    .map((field) => encodeURIComponent(String(row[field])))
    .join("#");
const serialize = (value: any): string =>
  JSON.stringify(value, (_key, entry) =>
    entry instanceof Uint8Array
      ? { binary: Buffer.from(entry).toString("base64") }
      : entry,
  );

export class DocumentSession {
  private tables = new Map<string, Promise<Map<string, Row>>>();
  private originals = new Map<string, string>();
  private changed = new Map<string, { model: Model; id: string; row?: Row }>();
  constructor(
    private transport: UnitTransport,
    private decode: (model: Model, row: Row) => Row | Promise<Row> = (
      _model,
      row,
    ) => row,
    private encode: (model: Model, row: Row) => Promise<Row> = async (
      _model,
      row,
    ) => row,
  ) {}

  private table(name: string): Promise<Map<string, Row>> {
    if (!this.tables.has(name))
      this.tables.set(
        name,
        (async () => {
          const model = models.get(name)!;
          const rows = await this.transport.query(name);
          return new Map(
            await Promise.all(
              rows.map(async (item) => {
                const row = await this.decode(model, item.record),
                  id = identity(model, row);
                this.originals.set(`${name}:${id}`, serialize(row));
                return [id, row] as [string, Row];
              }),
            ),
          );
        })(),
      );
    return this.tables.get(name)!;
  }
  private relation(
    model: Model,
    field: any,
    row: Row,
  ): { model: Model; where: Row } {
    const target = models.get(field.type)!;
    if (field.relationFromFields?.length)
      return {
        model: target,
        where: Object.fromEntries(
          field.relationToFields!.map((name: string, i: number) => [
            name,
            row[field.relationFromFields[i]],
          ]),
        ),
      };
    const inverse: any = target.fields.find(
      (other) =>
        other.kind === "object" &&
        other.relationName === field.relationName &&
        (other.relationFromFields?.length ?? 0),
    );
    if (!inverse)
      throw new Error(`Unsupported relation ${model.name}.${field.name}`);
    return {
      model: target,
      where: Object.fromEntries(
        inverse.relationFromFields.map((name: string, i: number) => [
          name,
          row[inverse.relationToFields[i]],
        ]),
      ),
    };
  }
  private async related(model: Model, field: any, row: Row) {
    if (
      field.relationFromFields?.some(
        (name: string) => row[name] === null || row[name] === undefined,
      )
    )
      return [];
    const relation = this.relation(model, field, row);
    const result: Row[] = [];
    for (const other of (await this.table(relation.model.name)).values())
      if (await this.matches(relation.model, other, relation.where))
        result.push(other);
    return result;
  }
  async matches(model: Model, row: Row, where: Row = {}): Promise<boolean> {
    for (const [key, expected] of Object.entries(where)) {
      if (expected === undefined) continue;
      if (key === "AND" || key === "OR" || key === "NOT") {
        const clauses = Array.isArray(expected) ? expected : [expected];
        const matches = await Promise.all(
          clauses.map((clause) => this.matches(model, row, clause)),
        );
        if (
          (key === "AND" && !matches.every(Boolean)) ||
          (key === "OR" && !matches.some(Boolean)) ||
          (key === "NOT" && matches.some(Boolean))
        )
          return false;
        continue;
      }
      const field: any = model.fields.find((field) => field.name === key);
      if (!field) {
        const keys = model.primaryKey?.fields ?? [];
        const unique = [
          ...model.uniqueFields,
          ...(keys.length ? [keys] : []),
        ].find((fields) => fields.join("_") === key);
        if (unique && expected && typeof expected === "object") {
          if (!(await this.matches(model, row, expected))) return false;
          continue;
        }
        throw new Error(`Unsupported field ${model.name}.${key}`);
      }
      if (field.kind === "object") {
        const related = await this.related(model, field, row);
        if (expected === null) {
          if (related.length) return false;
          continue;
        }
        if (
          expected.some &&
          !(
            await Promise.all(
              related.map((other) =>
                this.matches(models.get(field.type)!, other, expected.some),
              ),
            )
          ).some(Boolean)
        )
          return false;
        else if (
          expected.none &&
          (
            await Promise.all(
              related.map((other) =>
                this.matches(models.get(field.type)!, other, expected.none),
              ),
            )
          ).some(Boolean)
        )
          return false;
        else if (
          expected.every &&
          !(
            await Promise.all(
              related.map((other) =>
                this.matches(models.get(field.type)!, other, expected.every),
              ),
            )
          ).every(Boolean)
        )
          return false;
        else if (!(
          "some" in expected ||
          "none" in expected ||
          "every" in expected
        )) {
          if ("is" in expected) {
            if (
              expected.is === null
                ? related.length > 0
                : !related.length ||
                  !(await this.matches(
                    models.get(field.type)!,
                    related[0],
                    expected.is,
                  ))
            )
              return false;
          } else if (
            !related.length ||
            !(await this.matches(models.get(field.type)!, related[0], expected))
          )
            return false;
        }
        continue;
      }
      if (!this.scalarMatches(row[key], expected)) return false;
    }
    return true;
  }
  private scalarMatches(actual: any, expected: any): boolean {
    if (
      expected === null ||
      typeof expected !== "object" ||
      expected instanceof Date ||
      expected instanceof Uint8Array
    )
      return scalar(actual) === scalar(expected);
    const value = scalar(actual);
    for (const [op, test] of Object.entries(expected)) {
      if (op === "mode") continue;
      if (op === "equals" && !this.scalarMatches(actual, test)) return false;
      else if (op === "not" && this.scalarMatches(actual, test)) return false;
      else if (
        op === "in" &&
        !(test as any[]).some((entry) => this.scalarMatches(actual, entry))
      )
        return false;
      else if (
        op === "notIn" &&
        (test as any[]).some((entry) => this.scalarMatches(actual, entry))
      )
        return false;
      else if (["gt", "gte", "lt", "lte"].includes(op)) {
        if (actual === null || actual === undefined) return false;
        const right: any = scalar(test);
        if (
          !(op === "gt"
            ? value > right
            : op === "gte"
              ? value >= right
              : op === "lt"
                ? value < right
                : value <= right)
        )
          return false;
      } else if (["contains", "startsWith", "endsWith"].includes(op)) {
        if (typeof actual !== "string" || typeof test !== "string")
          return false;
        const left =
          expected.mode === "insensitive" ? actual.toLowerCase() : actual;
        const right =
          expected.mode === "insensitive" ? test.toLowerCase() : test;
        if (
          !(op === "contains"
            ? left.includes(right)
            : op === "startsWith"
              ? left.startsWith(right)
              : left.endsWith(right))
        )
          return false;
      } else if (
        op === "has" &&
        (!Array.isArray(actual) || !actual.includes(test))
      )
        return false;
      else if (
        ![
          "equals",
          "not",
          "in",
          "notIn",
          "gt",
          "gte",
          "lt",
          "lte",
          "contains",
          "startsWith",
          "endsWith",
          "has",
        ].includes(op)
      )
        throw new Error(`Unsupported filter ${op}`);
    }
    return true;
  }
  private async find(model: Model, args: Row = {}, base?: Row[]) {
    const result: Row[] = [];
    for (const row of base ?? [...(await this.table(model.name)).values()])
      if (await this.matches(model, row, args.where)) result.push(row);
    const order = !args.orderBy
      ? []
      : Array.isArray(args.orderBy)
        ? args.orderBy
        : [args.orderBy];
    result.sort((left, right) => {
      for (const clause of order)
        for (const [key, direction] of Object.entries(clause)) {
          const a = scalar(left[key]),
            b = scalar(right[key]);
          if (a === b) continue;
          const comparison = a == null ? 1 : b == null ? -1 : a < b ? -1 : 1;
          return direction === "desc" ? -comparison : comparison;
        }
      return 0;
    });
    return result.slice(
      args.skip ?? 0,
      args.take === undefined ? undefined : (args.skip ?? 0) + args.take,
    );
  }
  private async project(model: Model, row: Row, args: Row = {}): Promise<Row> {
    const output: Row = {};
    const selected =
      args.select ??
      Object.fromEntries(
        model.fields
          .filter((field) => field.kind !== "object")
          .map((field) => [field.name, true]),
      );
    for (const [name, option] of Object.entries({
      ...selected,
      ...args.include,
    })) {
      if (!option) continue;
      if (name === "_count") {
        output._count = {};
        const list =
          option === true
            ? Object.fromEntries(
                model.fields
                  .filter((field) => field.isList && field.kind === "object")
                  .map((field) => [field.name, true]),
              )
            : (option as Row).select;
        for (const [relation, enabled] of Object.entries(list))
          if (enabled)
            output._count[relation] = (
              await this.related(
                model,
                model.fields.find((field) => field.name === relation),
                row,
              )
            ).length;
        continue;
      }
      const field: any = model.fields.find((field) => field.name === name);
      if (!field) throw new Error(`Unknown projection ${name}`);
      if (field.kind !== "object") output[name] = row[name];
      else {
        const selection = option === true ? {} : (option as Row);
        const children = await this.find(
          models.get(field.type)!,
          selection,
          await this.related(model, field, row),
        );
        const projected = await Promise.all(
          children.map((child) =>
            this.project(models.get(field.type)!, child, selection),
          ),
        );
        output[name] = field.isList ? projected : (projected[0] ?? null);
      }
    }
    return output;
  }
  private touch(model: Model, row: Row, deleted = false) {
    const id = identity(model, row);
    this.changed.set(`${model.name}:${id}`, {
      model,
      id,
      ...(deleted ? {} : { row }),
    });
  }
  private defaults(model: Model): Row {
    const row: Row = {};
    for (const field of model.fields) {
      if (field.kind === "object") continue;
      if (field.isUpdatedAt) row[field.name] = new Date();
      else if (field.hasDefaultValue) {
        const value: any = field.default;
        row[field.name] =
          value?.name === "uuid"
            ? randomUUID()
            : value?.name === "now"
              ? new Date()
              : field.type === "Json" && typeof value === "string"
                ? JSON.parse(value)
                : structuredClone(value);
      } else if (!field.isRequired) row[field.name] = null;
      else if (field.isList) row[field.name] = [];
    }
    return row;
  }
  private async nested(model: Model, row: Row, data: Row) {
    for (const field of model.fields.filter(
      (field) => field.kind === "object",
    )) {
      const nested = data[field.name];
      if (nested === undefined) continue;
      if (!nested || Object.keys(nested).some((key) => key !== "create"))
        throw new Error(`Unsupported nested write ${model.name}.${field.name}`);
      const target = this.relation(model, field, row);
      for (const child of Array.isArray(nested.create)
        ? nested.create
        : [nested.create])
        await this.execute(target.model.name, "create", {
          data: { ...child, ...target.where },
        });
    }
  }
  private async checkUnique(model: Model, row: Row, currentId?: string) {
    const keys = [
      ...model.fields
        .filter((field) => field.isUnique)
        .map((field) => [field.name]),
      ...model.uniqueFields,
    ];
    for (const fields of keys) {
      if (fields.some((field) => row[field] == null)) continue;
      for (const [id, other] of await this.table(model.name)) {
        if (
          id !== currentId &&
          fields.every((field) => scalar(other[field]) === scalar(row[field]))
        )
          failure("P2002", "Unique record already exists");
      }
    }
  }
  private async remove(model: Model, row: Row) {
    if (model.name === "AuditLog")
      throw new Error("Audit records are immutable");
    for (const target of models.values())
      for (const field of target.fields.filter(
        (field) =>
          field.kind === "object" &&
          field.type === model.name &&
          (field.relationFromFields?.length ?? 0),
      )) {
        const where = Object.fromEntries(
          field.relationFromFields!.map((name, index) => [
            name,
            row[field.relationToFields![index]],
          ]),
        );
        const children = await this.find(target, { where });
        if (children.length && field.relationOnDelete !== "Cascade")
          failure("P2003", "Record is referenced");
        for (const child of children) await this.remove(target, child);
      }
    (await this.table(model.name)).delete(identity(model, row));
    this.touch(model, row, true);
  }
  async execute(name: string, operation: string, args: Row = {}): Promise<any> {
    const model = models.get(name);
    if (!model) throw new Error(`Unknown model ${name}`);
    if (
      [
        "findMany",
        "findFirst",
        "findUnique",
        "findUniqueOrThrow",
        "findFirstOrThrow",
        "count",
        "groupBy",
      ].includes(operation)
    ) {
      const rows = await this.find(model, args);
      if (operation === "count") return rows.length;
      if (operation === "groupBy") {
        const groups = new Map<string, Row>();
        for (const row of rows) {
          const key = JSON.stringify(
            args.by.map((field: string) => row[field]),
          );
          const group = groups.get(key) ?? {
            ...Object.fromEntries(
              args.by.map((field: string) => [field, row[field]]),
            ),
            _count: 0,
          };
          group._count++;
          groups.set(key, group);
        }
        return [...groups.values()];
      }
      if (operation !== "findMany") {
        if (!rows.length && operation.endsWith("OrThrow"))
          failure("P2025", "Record not found");
        return rows.length ? this.project(model, rows[0], args) : null;
      }
      return Promise.all(rows.map((row) => this.project(model, row, args)));
    }
    if (operation === "createMany") {
      let count = 0;
      for (const data of args.data) {
        try {
          await this.execute(name, "create", { data });
          count++;
        } catch (error) {
          if (!args.skipDuplicates || (error as any).code !== "P2002")
            throw error;
        }
      }
      return { count };
    }
    if (operation === "upsert") {
      const existing = await this.find(model, { where: args.where });
      return this.execute(name, existing.length ? "update" : "create", {
        ...args,
        data: existing.length ? args.update : args.create,
      });
    }
    if (operation === "create") {
      const row = this.defaults(model);
      for (const field of model.fields.filter(
        (field) => field.kind !== "object",
      ))
        if (args.data[field.name] !== undefined)
          row[field.name] = structuredClone(args.data[field.name]);
      for (const field of model.fields.filter(
        (field) => field.kind !== "object" && field.isRequired,
      ))
        if (row[field.name] == null)
          throw new Error(`Required field ${name}.${field.name}`);
      const id = identity(model, row),
        table = await this.table(name);
      if (table.has(id)) failure("P2002", "Record already exists");
      await this.checkUnique(model, row);
      table.set(id, row);
      this.touch(model, row);
      await this.nested(model, row, args.data);
      return this.project(model, row, args);
    }
    if (["update", "updateMany", "delete", "deleteMany"].includes(operation)) {
      const rows = await this.find(model, { where: args.where });
      if (!rows.length && !operation.endsWith("Many"))
        failure("P2025", "Record not found");
      if (model.name === "AuditLog" && rows.length)
        throw new Error("Audit records are immutable");
      for (const original of operation.endsWith("Many")
        ? rows
        : rows.slice(0, 1)) {
        if (operation.startsWith("delete")) {
          await this.remove(model, original);
          continue;
        }
        const row = { ...original };
        for (const field of model.fields.filter(
          (field) => field.kind !== "object",
        )) {
          const value = args.data[field.name];
          if (value !== undefined)
            row[field.name] =
              value &&
              typeof value === "object" &&
              field.type !== "Json" &&
              !field.isList &&
              !(value instanceof Date) &&
              !(value instanceof Uint8Array)
                ? "increment" in value
                  ? row[field.name] + value.increment
                  : "decrement" in value
                    ? row[field.name] - value.decrement
                    : "set" in value
                      ? value.set
                      : (() => {
                          throw new Error("Unsupported update");
                        })()
                : structuredClone(value);
          if (field.isUpdatedAt) row[field.name] = new Date();
        }
        if (identity(model, row) !== identity(model, original))
          throw new Error("Changing a primary key is not supported");
        await this.checkUnique(model, row, identity(model, row));
        (await this.table(name)).set(identity(model, row), row);
        this.touch(model, row);
        await this.nested(model, row, args.data);
      }
      if (operation.endsWith("Many")) return { count: rows.length };
      return this.project(
        model,
        operation === "delete"
          ? rows[0]
          : (await this.table(name)).get(identity(model, rows[0]))!,
        args,
      );
    }
    throw new Error(`Unsupported operation ${operation}`);
  }
  async changes(): Promise<Change[]> {
    const changes: Change[] = [];
    for (const value of this.changed.values()) {
      const { model, id, row } = value;
      if (row && this.originals.get(`${model.name}:${id}`) === serialize(row))
        continue;
      if (row) {
        for (const field of model.fields.filter(
          (field) =>
            field.kind === "object" && (field.relationFromFields?.length ?? 0),
        )) {
          if (field.relationFromFields!.some((name) => row[name] == null))
            continue;
          const where = Object.fromEntries(
            field.relationToFields!.map((name, index) => [
              name,
              row[field.relationFromFields![index]],
            ]),
          );
          if (!(await this.find(models.get(field.type)!, { where })).length)
            failure("P2003", "Linked record not found");
        }
      }
      changes.push({
        key: { PK: `MODEL#${model.name}`, SK: `ID#${id}` },
        ...(row ? { record: await this.encode(model, row) } : {}),
      });
    }
    return changes;
  }
}
