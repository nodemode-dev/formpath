import { visualBounds } from '@formai/vector/engine/bounds';
import { inflate, pathBounds, rectPath, unionRect } from '@formai/vector/engine/geometry';
import type { Doc, GroupNode, PathData, PathNode, Rect, StrokeItem, SubPath, VNode } from '@formai/vector/engine';

export function outsideFrame(d: PathData, s: StrokeItem): PathData {
  const r = inflate(pathBounds(d), s.width * Math.max(s.join === 'miter' ? s.miter : 1, 1.5) + 1);
  return rectPath(r.x, r.y, r.w, r.h);
}

const near = (a: number, b: number): boolean => Math.abs(a - b) < 0.01;
const samePath = (a: PathData, b: PathData): boolean => a.length === b.length && a.every((sp, i) => sp.pts.length === b[i].pts.length && sp.pts.every((p, k) => { const q = b[i].pts[k]; return near(p.x, q.x) && near(p.y, q.y) && near(p.ix, q.ix) && near(p.iy, q.iy) && near(p.ox, q.ox) && near(p.oy, q.oy); }));

function rectOf(sp: SubPath): Rect | null {
  if (sp.pts.length !== 4 || sp.pts.some((p) => !near(p.x, p.ix) || !near(p.y, p.iy) || !near(p.x, p.ox) || !near(p.y, p.oy))) return null;
  const [a, b, c, e] = sp.pts, across = near(a.y, b.y) && near(b.x, c.x) && near(c.y, e.y) && near(e.x, a.x), down = near(a.x, b.x) && near(b.y, c.y) && near(c.x, e.x) && near(e.y, a.y);
  return across || down ? pathBounds([sp]) : null;
}
const covers = (a: Rect, b: Rect): boolean => a.x <= b.x + 0.01 && a.y <= b.y + 0.01 && a.x + a.w >= b.x + b.w - 0.01 && a.y + a.h >= b.y + b.h - 0.01;

function alignedStroke(g: GroupNode): PathNode | null {
  const [n, clip] = g.children, s = n?.ap.items[0];
  if (g.children.length !== 2 || n.kind !== 'path' || clip.kind !== 'path' || n.ap.items.length !== 1 || s.kind !== 'stroke' || s.align !== 'center' || !n.d.every((sp) => sp.closed)) return null;
  if (g.opacity !== 1 || g.blend !== 'normal' || g.mask || g.ap.items.length || g.ap.effects.length) return null;
  const item: StrokeItem = { ...s, width: s.width / 2, align: 'outside' }, frame = clip.rule === 'evenodd' && samePath(clip.d.slice(1), n.d) ? rectOf(clip.d[0]) : null;
  if (samePath(clip.d, n.d)) item.align = 'inside';
  else if (!frame || !covers(frame, pathBounds(outsideFrame(n.d, item)))) return null;
  return { ...n, rule: clip.rule, ap: { ...n.ap, items: [item] } };
}

export function tidyClip(g: GroupNode, doc: Doc, page: Rect): VNode {
  const one = alignedStroke(g), clip = g.children[g.children.length - 1];
  if (one || clip?.kind !== 'path') return one ?? g;
  const huge = clip.d.map((sp) => { const r = rectOf(sp); return !!r && r.w > 4 * page.w && r.h > 4 * page.h; });
  if (!huge.some(Boolean)) return g;
  const keep = inflate(g.children.slice(0, -1).reduce((r, c) => unionRect(r, visualBounds(doc, c)), unionRect(page, pathBounds(clip.d.filter((_, i) => !huge[i])))), 1);
  const held = clip.d.map((sp, i) => {
    if (!huge[i]) return sp;
    const r = rectOf(sp) as Rect, x = Math.max(r.x, keep.x), y = Math.max(r.y, keep.y);
    return rectPath(x, y, Math.max(0, Math.min(r.x + r.w, keep.x + keep.w) - x), Math.max(0, Math.min(r.y + r.h, keep.y + keep.h) - y))[0];
  });
  return { ...g, children: [...g.children.slice(0, -1), { ...clip, d: held }] };
}
