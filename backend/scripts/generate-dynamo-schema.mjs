import { readFileSync, writeFileSync } from 'node:fs';
import internals from '@prisma/internals';
const schema = readFileSync('prisma/schema.prisma', 'utf8');
const data = await internals.getDMMF({ datamodel: schema });
const models = data.datamodel.models;
writeFileSync('src/datastore/model-schema.ts',
  '// Generated from prisma/schema.prisma. Run npm run db:generate-dynamo after schema changes.\n' +
  'import type { Prisma } from "@prisma/client";\n' +
  'export const datastoreModels = ' + JSON.stringify(models, null, 2) +
  ' as unknown as (typeof Prisma.dmmf.datamodel.models);\n');
console.log(`Generated DynamoDB model constraints for ${models.length} models.`);
