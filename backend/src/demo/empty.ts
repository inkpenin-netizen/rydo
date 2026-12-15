import { modules } from './catalog.js';
import type { Workspace } from './types.js';

export function emptyWorkspace(): Workspace {
  return { seededAt: new Date().toISOString(), modules: Object.fromEntries(modules.map(module => [module.key, []])) };
}
