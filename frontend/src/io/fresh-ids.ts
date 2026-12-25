import { childrenOf, cloneNode } from '@formai/vector/engine/doc';
import type { VNode } from '@formai/vector/engine';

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
