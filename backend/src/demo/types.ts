export type Scalar = string | number | boolean | null;
export type DemoEvent = {
  at: string;
  action: string;
  actor: string;
  note: string;
};
export type DemoDocument = {
  name: string;
  status: string;
  expiry: string;
  reference: string;
};
export type DemoRecord = {
  id: string;
  name: string;
  status: string;
  city: string;
  createdAt: string;
  updatedAt: string;
  fields: Record<string, Scalar>;
  events: DemoEvent[];
  documents: DemoDocument[];
  versions?: {
    at: string;
    version: number;
    fields: Record<string, Scalar>;
    status: string;
  }[];
};
export type Workspace = {
  seededAt: string;
  modules: Record<string, DemoRecord[]>;
};
export type Field = {
  key: string;
  label: string;
  type:
    | "text"
    | "email"
    | "number"
    | "money"
    | "select"
    | "date"
    | "textarea"
    | "checkbox";
  required?: boolean;
  options?: string[];
  min?: number;
  max?: number;
};
export type Module = {
  key: string;
  title: string;
  singular: string;
  group: string;
  description: string;
  columns: string[];
  fields: Field[];
  statuses: string[];
  actions: string[];
  create?: boolean;
  edit?: boolean;
};
