import type { Artboard, Doc, Engine, ImageNode, LayerNode, Rect, VNode } from '@formai/vector/engine';
import { Project } from '@formai/vector/engine/project';
import { selectionBounds, visualBounds } from '@formai/vector/engine/bounds';
import { allNodes, findNode, inDocOrder, makeLayer, newDoc, newId, removeNodes, updateNodes, walk } from '@formai/vector/engine/doc';
import { isEmptyRect, mul, scaleAbout, translate } from '@formai/vector/engine/geometry';
import { transformNode } from '@formai/vector/engine/transform';
import { UNIT_PT } from '@formai/vector/engine';
import type { LinkAddress, LinkPlaced } from './api';

export interface SentObject { ids: string[]; artboard?: string; x: number; y: number; w: number; h: number }
export interface Arrived { doc: Doc; assets: Map<string, Blob> }
export type SendScope = 'selection' | 'artboard';
const MARKS = 8;

const r3 = (v: number): number => Math.round(v * 1000) / 1000;
const meets = (a: Rect, b: Rect): boolean => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;

const SENT_KEY = 'formpath.link.sent', SENT_KEPT = 40, REFERENCE_MAX = 500;
function longLists(): Array<[string, string[]]> {
  try { const v: unknown = JSON.parse(localStorage.getItem(SENT_KEY) ?? '[]'); return Array.isArray(v) ? (v as Array<[string, string[]]>) : []; } catch { return []; }
}

export function writeAddress(p: Project, s: SentObject): LinkAddress {
  const at = { ...s, x: r3(s.x), y: r3(s.y), w: r3(s.w), h: r3(s.h) }, whole = JSON.stringify(at);
  if (whole.length <= REFERENCE_MAX) return { app: 'formpath', document: p.id, object: whole };
  const list = newId('sent');
  try { localStorage.setItem(SENT_KEY, JSON.stringify([...longLists(), [list, s.ids]].slice(-SENT_KEPT))); } catch { }
  return { app: 'formpath', document: p.id, object: JSON.stringify({ ...at, ids: undefined, list }) };
}

export function readAddress(object: string | null | undefined): SentObject | null {
  try {
    const v = JSON.parse(object ?? '') as Partial<SentObject> & { list?: string };
    if (v.list) v.ids = longLists().find(([k]) => k === v.list)?.[1];
    const ids = Array.isArray(v.ids) ? v.ids.filter((x): x is string => typeof x === 'string' && !!x) : [];
    if (!ids.length || ![v.x, v.y, v.w, v.h].every((n) => typeof n === 'number' && Number.isFinite(n))) return null;
    return { ids, ...(typeof v.artboard === 'string' ? { artboard: v.artboard } : {}), x: Number(v.x), y: Number(v.y), w: Number(v.w), h: Number(v.h) };
  } catch { return null; }
}

export function homeOf(engine: Engine, back: LinkAddress, sent: SentObject): Project | null {
  const holds = (p: Project): boolean => sent.ids.some((id) => !!findNode(p.doc, id));
  const own = engine.projects.find((p) => p.id === back.document);
  if (own && holds(own)) return own;
  return engine.projects.find(holds) ?? null;
}

function boardOf(name: string, r: Rect, from?: Artboard): Artboard {
  return { id: from?.id ?? 'sent', name, x: r.x, y: r.y, w: Math.max(1, r.w), h: Math.max(1, r.h), bg: from?.bg ?? null };
}

function partOf(p: Project, name: string, board: Artboard, layers: LayerNode[]): Project {
  const doc: Doc = { ...p.doc, title: name, artboards: [board], layers, guides: [] };
  for (const k of ['exportAssets', 'variables', 'dataSets', 'dataSet'] as const) delete doc[k];
  const used = new Set<string>(), text = JSON.stringify([doc.layers, doc.symbols, doc.patterns, doc.brushes, doc.styles]);
  for (const key of Object.keys(doc.images)) if (text.includes(JSON.stringify(key)) || doc.images[key].mime !== undefined && !/^image\//.test(doc.images[key].mime)) used.add(key);
  doc.images = Object.fromEntries(Object.entries(doc.images).filter(([k]) => used.has(k)));
  const q = new Project(newId('sent'), doc, name);
  for (const k of used) {
    const a = p.assets.get(k), b = p.bitmaps.get(k), v = p.previews.get(k);
    if (a) q.assets.set(k, a);
    if (b) q.bitmaps.set(k, b);
    if (v) q.previews.set(k, v);
  }
  return q;
}

export function outgoing(engine: Engine, scope: SendScope, artboard: number, wanted?: string[]): { part: Project; sent: SentObject } | null {
  const p = engine.current;
  if (!p) return null;
  if (scope === 'selection') {
    const ids = inDocOrder(p.doc, engine.targetIds(wanted)), nodes = ids.map((id) => findNode(p.doc, id)).filter((n): n is VNode => !!n);
    const b = nodes.length ? selectionBounds(p.doc, nodes, true) : null;
    if (!b || isEmptyRect(b)) return null;
    const layer = { ...makeLayer(p.name, 0), children: nodes };
    return { part: partOf(p, p.name, boardOf(p.name, b), [layer]), sent: { ids, x: b.x, y: b.y, w: b.w, h: b.h } };
  }
  const a = p.doc.artboards[artboard] ?? p.doc.artboards[0];
  if (!a) return null;
  const on = (n: VNode): boolean => { if (n.hidden) return false; const b = visualBounds(p.doc, n); return !isEmptyRect(b) && meets(b, a); };
  const keep = (l: LayerNode): LayerNode => ({ ...l, children: l.children.flatMap((c): VNode[] => (c.kind === 'layer' ? (c.hidden ? [] : [keep(c)]) : on(c) ? [c] : [])) });
  const layers = p.doc.layers.filter((l) => !l.hidden).map(keep).filter((l) => l.children.length);
  if (!layers.length) return null;
  const name = p.doc.artboards.length > 1 ? `${p.name} ${a.name}` : p.name;
  return { part: partOf(p, name, boardOf(a.name, a, a), layers), sent: { ids: tops(layers).map((n) => n.id), artboard: a.id, x: a.x, y: a.y, w: a.w, h: a.h } };
}

export function outgoingWhole(p: Project): Project {
  const first = p.doc.artboards[0];
  return partOf(p, p.name, boardOf(first?.name ?? p.name, first ?? { x: 0, y: 0, w: 612, h: 792 }, first), p.doc.layers);
}

function tops(layers: readonly VNode[]): VNode[] {
  return layers.flatMap((l) => (l.kind === 'layer' ? tops(l.children) : [l]));
}

function renamed<T>(v: T, map: ReadonlyMap<string, string>): T {
  if (!map.size) return v;
  if (typeof v === 'string') return (map.get(v) ?? v) as T;
  if (Array.isArray(v)) return v.map((x) => renamed(x, map)) as T;
  if (v && typeof v === 'object' && Object.getPrototypeOf(v) === Object.prototype) return Object.fromEntries(Object.entries(v).map(([k, x]) => [map.get(k) ?? k, renamed(x, map)])) as T;
  return v;
}

const DEFS = ['symbols', 'swatches', 'patterns', 'brushes', 'styles', 'charStyles', 'paraStyles', 'graphDesigns'] as const;
type Def = { id: string };
const defsOf = (d: Doc, k: (typeof DEFS)[number]): Def[] => (d[k] ?? []) as Def[];

export interface Brought { nodes: VNode[]; merge(d: Doc): Doc; assets: Map<string, Blob> }

export function bring(into: Project, staying: Doc, from: Arrived, nodes: VNode[]): Brought {
  const map = new Map<string, string>(), here = new Set(allNodes(staying).map((n) => n.id));
  walk(nodes, (n) => { if (here.has(n.id)) map.set(n.id, newId('n')); });
  const defs = new Map<(typeof DEFS)[number], Def[]>();
  let reach = JSON.stringify(nodes);
  for (let grew = true; grew;) {
    grew = false;
    for (const k of DEFS) for (const def of defsOf(from.doc, k)) {
      const had = defs.get(k) ?? [];
      if (had.includes(def) || !reach.includes(JSON.stringify(def.id))) continue;
      const mine = defsOf(into.doc, k).find((x) => x.id === def.id);
      if (mine && JSON.stringify(mine) === JSON.stringify(def)) continue;
      if (mine) map.set(def.id, newId('n'));
      defs.set(k, [...had, def]);
      reach += JSON.stringify(def);
      grew = true;
    }
  }
  const images: Doc['images'] = {}, assets = new Map<string, Blob>();
  for (const [key, img] of Object.entries(from.doc.images)) {
    if (!reach.includes(JSON.stringify(key)) && /^image\//.test(img.mime)) continue;
    const blob = from.assets.get(key), mine = into.doc.images[key], held = into.assets.get(key);
    if (mine && (!blob || (held?.size === blob.size && mine.w === img.w && mine.h === img.h))) continue;
    const to = mine || held ? key.replace(/^([^.]*)/, () => `img-${newId('').replace(/[^a-z0-9]/gi, '')}`) : key;
    if (to !== key) map.set(key, to);
    images[to] = img;
    if (blob) assets.set(to, blob);
  }
  return {
    nodes: renamed(nodes, map), assets,
    merge: (d) => {
      let out: Doc = Object.keys(images).length ? { ...d, images: { ...d.images, ...images } } : d;
      for (const [k, list] of defs) out = { ...out, [k]: [...defsOf(out, k), ...renamed(list, map)] };
      return out;
    },
  };
}

const groupOf = (children: VNode[], name: string): VNode => ({ id: newId('g'), kind: 'group', clip: false, children, opacity: 1, blend: 'normal', ap: { items: [], effects: [] }, name });

export function artOf(doc: Doc): VNode[] { return tops(doc.layers.filter((l) => !l.hidden)); }

export function replaceSent(engine: Engine, home: Project, sent: SentObject, from: Arrived, label: string, fit = false): string[] {
  if (engine.current?.id !== home.id) engine.switchTo(home.id);
  const d = home.doc, ids = inDocOrder(d, sent.ids.filter((id) => !!findNode(d, id))), art = artOf(from.doc), board = from.doc.artboards[0];
  if (!ids.length || !art.length || !board) return [];
  const ab = sent.artboard ? d.artboards.find((a) => a.id === sent.artboard) : undefined;
  const now = ab ?? (ids.length === sent.ids.length && !sent.artboard ? selectionBounds(d, ids.map((id) => findNode(d, id) as VNode), true) : sent);
  const scale = fit ? sent.w / board.w : 1;
  const xf = mul(translate(now.x - board.x, now.y - board.y), scaleAbout(scale, scale, board.x, board.y));
  const got = bring(home, removeNodes(d, ids), from, art.map((n) => transformNode(n, xf)));
  const top = ids[ids.length - 1], old = findNode(d, top) as VNode, spots = new Map<string, VNode[]>();
  const matched = got.nodes.filter((n) => ids.includes(n.id));
  if (matched.length) {
    let at = matched[0].id;
    for (const n of got.nodes) { if (ids.includes(n.id)) at = n.id; spots.set(at, [...(spots.get(at) ?? []), n]); }
  } else {
    const one = got.nodes.length === 1 ? got.nodes[0] : groupOf(got.nodes, old.name ?? from.doc.title);
    spots.set(top, [{ ...one, id: top, ...(one.name || !old.name ? {} : { name: old.name }) } as VNode]);
  }
  for (const [k, b] of got.assets) home.assets.set(k, b);
  const placed = [...spots.values()].flat().map((n) => n.id);
  return engine.edit(label, (doc) => ({ doc: updateNodes(got.merge(doc), ids, (n) => spots.get(n.id) ?? null), select: placed })) ? placed : [];
}

export function placeArrived(engine: Engine, from: Arrived, label: string, name: string): { id: string; at: Omit<LinkPlaced, 'back'> } | null {
  const p = engine.current, art = artOf(from.doc), board = from.doc.artboards[0];
  if (!p || !art.length || !board) return null;
  const v = p.viewport, c = v.toDoc(v.centerX, v.height / 2);
  const got = bring(p, p.doc, from, art.map((n) => transformNode(n, translate(c.x - board.x - board.w / 2, c.y - board.y - board.h / 2))));
  for (const [k, b] of got.assets) p.assets.set(k, b);
  const id = engine.addNodes(label, [got.nodes.length === 1 ? got.nodes[0] : groupOf(got.nodes, name)], { first: (d) => got.merge(d) })[0];
  if (!id) return null;
  const marks = got.nodes.slice(0, MARKS).map((n): [string, number, number] => { const b = visualBounds(p.doc, n); return [n.id, b.x, b.y]; });
  return { id, at: { board: { x: c.x - board.w / 2, y: c.y - board.h / 2, w: board.w, h: board.h }, marks } };
}

export function boardNow(p: Project, at: Omit<LinkPlaced, 'back'>): Rect | null {
  for (const [id, x, y] of at.board ? at.marks ?? [] : []) {
    const n = findNode(p.doc, id), b = n ? visualBounds(p.doc, n) : null;
    if (b && at.board && !isEmptyRect(b)) return { ...at.board, x: at.board.x + b.x - x, y: at.board.y + b.y - y };
  }
  return null;
}

export function pictureDoc(blob: Blob, w: number, h: number, name: string): Arrived {
  const key = `img-${newId('').replace(/[^a-z0-9]/gi, '')}.png`;
  const node: ImageNode = { id: newId('im'), kind: 'image', src: key, w, h, xf: [1, 0, 0, 1, 0, 0], opacity: 1, blend: 'normal', ap: { items: [], effects: [] }, name };
  const doc: Doc = { ...newDoc(w, h, { title: name }), layers: [{ ...makeLayer(name, 0), children: [node] }], images: { [key]: { mime: blob.type || 'image/png', w, h } } };
  return { doc, assets: new Map([[key, blob]]) };
}

export interface ImportedPage { doc: Doc; assets: Map<string, Blob>; width: number; height: number; unit: string; name: string }

export function joinPages(pages: ImportedPage[], base: Doc): Arrived {
  const GAP = 36, artboards: Artboard[] = [], layers: LayerNode[] = [], assets = new Map<string, Blob>();
  let doc: Doc = base, x = 0;
  for (const p of pages) {
    const from = p.doc.artboards[0], k = UNIT_PT[p.unit as keyof typeof UNIT_PT] ?? 1;
    const w = p.width > 0 ? p.width * k : from.w, h = p.height > 0 ? p.height * k : from.h, s = w / from.w;
    const xf = mul(translate(x - from.x, -from.y), scaleAbout(s, s, from.x, from.y));
    artboards.push({ id: newId('ab'), name: p.name, x, y: 0, w, h, bg: null });
    layers.push({ ...makeLayer(p.name, layers.length), children: artOf(p.doc).map((n) => transformNode(n, xf)) });
    doc = { ...doc, images: { ...doc.images, ...p.doc.images }, symbols: [...doc.symbols, ...p.doc.symbols], patterns: [...doc.patterns, ...p.doc.patterns] };
    for (const [key, b] of p.assets) assets.set(key, b);
    x += w + GAP;
  }
  return { doc: { ...doc, artboards, layers }, assets };
}
