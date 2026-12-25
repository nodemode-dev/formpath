import { childrenOf, cloneNodes, withChildren } from '@formai/vector/engine/doc';
import type { Doc, LayerNode, VNode } from '@formai/vector/engine';

export function distinctIds(doc: Doc): Doc {
  const seen = new Set<string>();
  const visit = (list: VNode[]): VNode[] => {
    const again = list.filter((n) => seen.size === seen.add(n.id).size), fresh = cloneNodes(again), swap = new Map(again.map((n, i) => [n, fresh[i]]));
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
