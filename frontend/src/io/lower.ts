import type { Project } from '@formai/vector/engine';
import { lowerDoc } from '@formai/vector/engine/kinds';

export function lowered(p: Project): Project {
  const doc = lowerDoc(p.doc);
  return doc === p.doc ? p : Object.assign(Object.create(p) as Project, { doc });
}
