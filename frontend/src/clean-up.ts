import { cleanDoc } from '@formai/vector/engine/ops/objects';
import type { Engine } from '@formai/vector/engine';

export function cleanUp(engine: Engine, ids?: string[]): number {
  let removed = 0;
  return engine.edit('Clean Up', (d) => { const r = cleanDoc(d, ids); removed = r.removed; return r.doc; }) ? removed : 0;
}
