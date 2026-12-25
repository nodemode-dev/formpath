import { ancestors, removeNodes, walk } from '@formai/vector/engine/doc';
import type { Doc, Engine, VNode } from '@formai/vector/engine';

const painted = (n: VNode): boolean => n.ap.items.some((i) => i.paint.type !== 'none');
const shows = (n: VNode): boolean => painted(n) || n.ap.effects.some((e) => e.visible);

function clutter(doc: Doc): string[] {
  const out: string[] = [], threaded = new Set<string>();
  walk(doc.layers, (n) => { if (n.kind === 'text' && n.next) threaded.add(n.id).add(n.next); });
  const visit = (n: VNode): void => {
    if (n.hidden || n.locked || n.wrap) return;
    if (n.kind === 'layer' || n.kind === 'group') {
      if (painted(n) || (n.kind === 'layer' ? n.clipBelow : n.trace || n.livePaint || n.dim || n.intertwine || n.shaper || n.graph || n.compoundShape)) return;
      (n.clip ? n.children.slice(0, -1) : n.children).forEach(visit);
    } else if (n.kind === 'path') { if (!n.guide && (n.d.every((sp) => sp.pts.length < 2) || !shows(n))) out.push(n.id); }
    else if (n.kind === 'compound') { if (!shows(n)) out.push(n.id); }
    else if (n.kind === 'text' && !threaded.has(n.id) && !n.spans.some((s) => s.text.trim())) out.push(n.id);
  };
  doc.layers.forEach(visit);
  return out;
}

export function cleanUp(engine: Engine, ids?: string[]): number {
  const doc = engine.doc, within = ids ? new Set(ids) : null;
  if (!doc) return 0;
  const gone = clutter(doc).filter((id) => !within || within.has(id) || ancestors(doc, id).some((a) => within.has(a.id)));
  return gone.length && engine.edit('Clean Up', (d) => removeNodes(d, gone)) ? gone.length : 0;
}
