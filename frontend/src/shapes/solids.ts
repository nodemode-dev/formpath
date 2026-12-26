import { findNode, insertInto, newId, pathOf, topObjects } from '@formai/vector/engine/doc';
import { anchor } from '@formai/vector/engine/geometry';
import { flattenPath, offsetPath, regionParts, resolveSelf, simplifyPath, toPaper, uniteAll } from '@formai/vector/engine/kernel';
import { emptyAppearance, fill, mixColor, solid } from '@formai/vector/engine/paint';
import { geometryOf, shapeNode, type Geo } from '@formai/vector/engine/pathfinder';
import type { Anchor, Color, Doc, GroupNode, PathData, Pt, VNode } from '@formai/vector/engine';

export type Shapes = ReadonlyMap<string, Geo>;
export interface ContourArgs { side: 'outside' | 'inside'; steps: number; distance: number; joins: 'miter' | 'round' | 'bevel'; color: Color }
export interface BlockShadowArgs { distance: number; angle: number; color: Color; holes: boolean }
interface Made { doc: Doc; select: string[] }

function geometry(n: VNode, outlines: Shapes): Geo | null {
  const own = outlines.get(n.id);
  if (own) return own;
  if (n.kind !== 'group' || n.compoundShape || !n.children.some((c) => outlines.has(c.id) || c.kind === 'group')) return geometryOf(n);
  const parts = n.children.map((c) => geometry(c, outlines)).filter((g): g is Geo => !!g && g.d.length > 0);
  return parts.length ? { d: uniteAll(parts), rule: 'nonzero' } : null;
}

export function shapesOf(doc: Doc, ids: string[], outlines: Shapes): Map<string, Geo> {
  const out = new Map<string, Geo>();
  for (const id of topObjects(doc, ids)) {
    const n = findNode(doc, id), g = n ? geometry(n, outlines) : null, d = g?.d.filter((sp) => sp.closed) ?? [];
    if (g && d.length) out.set(id, { d, rule: g.rule });
  }
  return out;
}

const colorOf = (n: VNode, from: Color): Color => {
  const item = n.kind === 'text' ? null : n.ap.items.find((i) => i.kind === 'fill' && i.visible && i.paint.type === 'color');
  const p = n.kind === 'text' ? n.spans[0]?.style.fill : item?.paint;
  return p?.type === 'color' ? p.color : from;
};
const groupOf = (name: string, children: VNode[]): GroupNode => ({ id: newId('g'), kind: 'group', name, clip: false, children, opacity: 1, blend: 'normal', ap: emptyAppearance() });

function beside(doc: Doc, id: string, node: VNode, above: boolean): Doc {
  const at = pathOf(doc, id);
  return at ? insertInto(doc, at.slice(0, -1), at[at.length - 1] + (above ? 1 : 0), [node]) : doc;
}

const curved = (d: PathData): boolean => d.some((sp) => sp.pts.some((p) => Math.abs(p.ix - p.x) + Math.abs(p.iy - p.y) + Math.abs(p.ox - p.x) + Math.abs(p.oy - p.y) > 1e-9));

/** Curves through a ring of points, corner to corner. A ring with no corner is fitted as one open run that ends where it starts. */
function refit(pts: Anchor[]): Anchor[] {
  const n = pts.length, turn = (i: number): number => {
    const a = pts[(i + n - 1) % n], b = pts[i], c = pts[(i + 1) % n], d = Math.atan2(c.y - b.y, c.x - b.x) - Math.atan2(b.y - a.y, b.x - a.x);
    return Math.abs(Math.atan2(Math.sin(d), Math.cos(d)));
  };
  const corners = pts.map((_, i) => i).filter((i) => turn(i) > 0.3), stops = corners.length ? corners : [0], out: Anchor[] = [];
  stops.forEach((from, k) => {
    const to = stops[(k + 1) % stops.length], run: Anchor[] = [pts[from]];
    for (let i = (from + 1) % n; ; i = (i + 1) % n) { run.push(pts[i]); if (i === to) break; }
    const fit = run.length < 3 ? run.map((p) => anchor(p.x, p.y)) : simplifyPath([{ closed: false, pts: run.map((p) => anchor(p.x, p.y)) }], 0.03)[0].pts;
    const last = out[out.length - 1];
    if (last) { last.ox = fit[0].ox; last.oy = fit[0].oy; out.push(...fit.slice(1)); } else out.push(...fit);
  });
  const end = out.pop() as Anchor;
  out[0].ix = end.ix; out[0].iy = end.iy;
  return out;
}

function distance(q: Pt, d: PathData): number {
  let best = Infinity;
  for (const { pts } of d) pts.forEach((a, i) => {
    const b = pts[(i + 1) % pts.length], dx = b.x - a.x, dy = b.y - a.y, t = Math.max(0, Math.min(1, ((q.x - a.x) * dx + (q.y - a.y) * dy) / (dx * dx + dy * dy || 1)));
    best = Math.min(best, Math.hypot(q.x - a.x - dx * t, q.y - a.y - dy * t));
  });
  return best;
}

/** The library's offset fits a closed ring with no corner badly at its start (3 pt off on a 6 pt offset of a circle), so curves are offset as points and fitted here. */
function offset(d: PathData, by: number, joins: ContourArgs['joins']): PathData {
  const bent = curved(d), flat = bent ? flattenPath(d, 0.05) : d, made = offsetPath(flat, by, joins, 4).filter((sp) => sp.pts.some((p) => distance(p, flat) > Math.abs(by) * 0.8));
  return bent || joins === 'round' ? made.filter((sp) => sp.pts.length > 2).map((sp) => ({ closed: true, pts: refit(sp.pts) })) : made;
}

export function contour(doc: Doc, shapes: Shapes, a: ContourArgs): Made {
  let out = doc;
  const select: string[] = [];
  for (const [id, g] of shapes) {
    const n = findNode(out, id);
    if (!n) continue;
    const from = colorOf(n, a.color), rings: VNode[] = [], parts = regionParts(resolveSelf(g.d, g.rule));
    for (let i = 1; i <= a.steps; i++) {
      const d = uniteAll(parts.map((p) => ({ d: offset(p, a.distance * i * (a.side === 'inside' ? -1 : 1), a.joins), rule: 'nonzero' as const })).filter((x) => x.d.length));
      if (!d.length) break;
      rings.push(shapeNode(d, { ...n, opacity: 1, blend: 'normal' }, { items: [fill(solid(mixColor(from, a.color, i / a.steps)))], effects: [] }));
    }
    if (!rings.length) continue;
    const made = groupOf('Contour', a.side === 'inside' ? rings : rings.reverse());
    out = beside(out, id, made, a.side === 'inside');
    select.push(made.id);
  }
  return { doc: out, select };
}

const mid = (p: Pt, q: Pt, t: number): Pt => ({ x: p.x + (q.x - p.x) * t, y: p.y + (q.y - p.y) * t });

/** One edge split where it runs along the direction, so each piece sweeps a region that does not fold over itself. */
function pieces(a: Anchor, b: Anchor, v: Pt): Array<[Pt, Pt, Pt, Pt]> {
  const p0 = { x: a.x, y: a.y }, p1 = { x: a.ox, y: a.oy }, p2 = { x: b.ix, y: b.iy }, p3 = { x: b.x, y: b.y };
  const side = (p: Pt, q: Pt): number => (q.x - p.x) * v.y - (q.y - p.y) * v.x;
  const d0 = side(p0, p1), d1 = side(p1, p2), d2 = side(p2, p3), A = d0 - 2 * d1 + d2, B = 2 * (d1 - d0), C = d0;
  const roots = Math.abs(A) < 1e-9 ? (Math.abs(B) < 1e-9 ? [] : [-C / B]) : B * B - 4 * A * C <= 0 ? [] : [(-B - Math.sqrt(B * B - 4 * A * C)) / (2 * A), (-B + Math.sqrt(B * B - 4 * A * C)) / (2 * A)];
  const cuts = roots.filter((t) => t > 1e-4 && t < 1 - 1e-4).sort((x, y) => x - y), out: Array<[Pt, Pt, Pt, Pt]> = [];
  let rest: [Pt, Pt, Pt, Pt] = [p0, p1, p2, p3], done = 0;
  for (const c of cuts) {
    const t = (c - done) / (1 - done), [q0, q1, q2, q3] = rest, x = mid(q0, q1, t), y = mid(q1, q2, t), z = mid(q2, q3, t), l = mid(x, y, t), r = mid(y, z, t), m = mid(l, r, t);
    out.push([q0, x, l, m]);
    rest = [m, r, z, q3];
    done = c;
  }
  out.push(rest);
  return out;
}

const signed = (pts: Anchor[]): number => pts.reduce((s, p, i) => {
  const q = pts[(i + 1) % pts.length];
  return s + p.x * p.oy - p.ox * p.y + p.ox * q.iy - q.ix * p.oy + q.ix * q.y - q.x * q.iy;
}, 0);
const largest = (d: PathData): number => d.reduce((m, sp) => { const s = signed(sp.pts); return Math.abs(s) > Math.abs(m) ? s : m; }, 0);
const reversed = (pts: Anchor[]): Anchor[] => pts.map((p) => anchor(p.x, p.y, p.ox, p.oy, p.ix, p.iy)).reverse();

/** The runs of an outline that face the direction: only these leave the shape when it moves that way. */
function facing(pts: Anchor[], v: Pt): Anchor[][] {
  const all = pts.flatMap((a, i) => pieces(a, pts[(i + 1) % pts.length], v)).map((p) => ({ p, front: (p[3].x - p[0].x) * v.y - (p[3].y - p[0].y) * v.x < -1e-6 }));
  const from = all.findIndex((x) => !x.front), out: Anchor[][] = [];
  if (from < 0) return out;
  let run: Anchor[] | null = null;
  for (const { p: [a, b, c, d], front } of [...all.slice(from), ...all.slice(0, from)]) {
    if (!front) { run = null; continue; }
    if (!run) { run = [anchor(a.x, a.y)]; out.push(run); }
    const last = run[run.length - 1];
    last.ox = b.x; last.oy = b.y;
    run.push(anchor(d.x, d.y, c.x, c.y));
  }
  return out;
}

const shifted = (pts: Anchor[], x: number, y: number): Anchor[] => pts.map((p) => anchor(p.x + x, p.y + y, p.ix + x, p.iy + y, p.ox + x, p.oy + y));
const SINK = 0.02;
const NUDGES = [3e-4, -4e-4, 1e-3, -1.3e-3, 2e-3, 0];

/** Edges that run along the direction can defeat the union, so the direction is turned by 0.02 degrees or a little more, and a result counts once it covers every point that it must and a second turn gives the same area. */
export function sweep(g: Geo, v: Pt): PathData {
  const base = resolveSelf(g.d, g.rule), flip = largest(base) < 0;
  const parts = regionParts(flip ? base.map((sp) => ({ closed: true, pts: reversed(sp.pts) })) : base);
  const probes = parts.flat().flatMap((sp) => facing(sp.pts, v)).flatMap((run) => run.slice(1).flatMap((b, i) => { const a = run[i], m = { x: (a.x + 3 * a.ox + 3 * b.ix + b.x) / 8, y: (a.y + 3 * a.oy + 3 * b.iy + b.y) / 8 }; return [0.1, 0.5, 0.95].map((t) => ({ x: m.x + v.x * t, y: m.y + v.y * t })); }));
  const tries: Array<{ d: PathData; hit: number; area: number }> = [];
  for (const k of NUDGES) {
    const d = sweepOnce(parts, { x: v.x - v.y * k, y: v.y + v.x * k }), item = toPaper(d), hit = probes.filter((q) => item.contains([q.x, q.y])).length, area = Math.abs(d.reduce((s, sp) => s + signed(sp.pts), 0));
    if (hit === probes.length && tries.some((o) => o.hit === hit && Math.abs(o.area - area) < area * 2e-3)) return d;
    tries.push({ d, hit, area });
  }
  return tries.reduce((a, b) => (b.hit > a.hit ? b : a)).d;
}

function sweepOnce(parts: PathData[], v: Pt): PathData {
  const len = Math.hypot(v.x, v.y);
  return uniteAll(parts.map((part) => {
    const swept = part.flatMap((sp) => facing(sp.pts, v)).map((run) => ({ rule: 'nonzero' as const, d: [{ closed: true, pts: [...shifted(run, (-v.x / len) * SINK, (-v.y / len) * SINK), ...reversed(shifted(run, v.x, v.y))] }] }));
    return { rule: 'nonzero' as const, d: uniteAll([{ d: part, rule: 'nonzero' as const }, ...swept]) };
  }));
}

export function blockShadow(doc: Doc, shapes: Shapes, a: BlockShadowArgs): Made {
  const r = (a.angle * Math.PI) / 180, v = { x: Math.cos(r) * a.distance, y: -Math.sin(r) * a.distance };
  let out = doc;
  const select: string[] = [];
  for (const [id, g] of shapes) {
    const n = findNode(out, id);
    if (!n) continue;
    const swept = sweep(g, v), d = a.holes ? swept : swept.filter((sp) => signed(sp.pts) * largest(swept) > 0);
    if (!d.length) continue;
    const made = { ...shapeNode(d, { ...n, opacity: 1, blend: 'normal' }, { items: [fill(solid(a.color))], effects: [] }), name: 'Block Shadow' } as VNode;
    out = beside(out, id, made, false);
    select.push(made.id);
  }
  return { doc: out, select };
}
