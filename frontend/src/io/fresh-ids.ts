import { childrenOf, cloneNode, withChildren } from '@formai/vector/engine/doc';
import type { Doc, LayerNode, VNode } from '@formai/vector/engine';

export function freshNodes(nodes: VNode[]): VNode[] {
  const copies = nodes.map((n) => cloneNode(n)), ids = new Map<string, string>();
  const pair = (from: VNode, to: VNode): void => {
    ids.set(from.id, to.id);
    const next = childrenOf(to);
    childrenOf(from)?.forEach((c, i) => { if (next?.[i]) pair(c, next[i]); });
    if (from.mask && to.mask) pair(from.mask.art, to.mask.art);
  };
  nodes.forEach((n, i) => pair(n, copies[i]));
  const now = (id: string): string => ids.get(id) ?? id;
  const relink = (n: VNode): VNode => {
    const ch = childrenOf(n);
    let out = ch ? ({ ...n, children: ch.map(relink) } as VNode) : n;
    if (out.mask) out = { ...out, mask: { ...out.mask, art: relink(out.mask.art) } };
    if (out.kind === 'text' && out.next) return { ...out, next: now(out.next) };
    if (out.kind !== 'group') return out;
    if (out.intertwine) out = { ...out, intertwine: { ...out.intertwine, zones: out.intertwine.zones.map((z) => ({ ...z, top: now(z.top) })) } };
    if (out.shaper) out = { ...out, shaper: { ...out.shaper, merges: out.shaper.merges.map((m) => ({ ...m, src: now(m.src) })) } };
    return out;
  };
  return copies.map(relink);
}

export function distinctIds(doc: Doc): Doc {
  const seen = new Set<string>();
  const visit = (list: VNode[]): VNode[] => {
    const again = list.filter((n) => seen.size === seen.add(n.id).size), fresh = freshNodes(again), swap = new Map(again.map((n, i) => [n, fresh[i]]));
    return list.map((n) => {
      const own = swap.get(n);
      if (own) return own;
      const ch = childrenOf(n), out = ch ? withChildren(n, visit(ch)) : n;
      return out.mask ? { ...out, mask: { ...out.mask, art: visit([out.mask.art])[0] } } : out;
    });
  };
  const layers = visit(doc.layers) as LayerNode[], known = new Set<string>();
  const symbols = doc.symbols.filter((s) => known.size !== known.add(s.id).size).map((s) => ({ ...s, art: visit([s.art])[0] }));
  return { ...doc, layers, symbols };
}
