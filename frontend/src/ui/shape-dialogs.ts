import { selectionBounds } from '@formai/vector/engine/bounds';
import { allNodes, childrenOf, clip, findNode, insertInto, newId, pathOf, updateNodes } from '@formai/vector/engine/doc';
import { rectPath, transformPath } from '@formai/vector/engine/geometry';
import { emptyAppearance, fill, hex, parseColor, solid, toCmyk } from '@formai/vector/engine/paint';
import type { Geo } from '@formai/vector/engine/pathfinder';
import { DEFAULT_CHAR, DEFAULT_PARA, plainText } from '@formai/vector/engine/text';
import type { Color, Doc, Engine, FillRule, GroupNode, PathData, PathNode, TextNode, VNode } from '@formai/vector/engine';
import { previewEdit, type Field, type FieldValue } from '@formai/vector/ui/kit';
import { t } from '../i18n';
import { barsOf, BarcodeError, gridPath, qrGrid, type BarcodeKind, type QrLevel } from '../shapes/barcode';
import { blockShadow, contour, shapesOf, type Shapes } from '../shapes/solids';

type Values = Record<string, FieldValue>;
const KINDS: ReadonlyArray<readonly [BarcodeKind, string]> = [['qr', 'QR Code'], ['ean13', 'EAN-13'], ['ean8', 'EAN-8'], ['upca', 'UPC-A'], ['code128', 'Code 128']];
const LEVELS: ReadonlyArray<readonly [QrLevel, string]> = [['L', 'Low'], ['M', 'Medium'], ['Q', 'High'], ['H', 'Highest']];
const NAME = /^(QR Code|EAN-13|EAN-8|UPC-A|Code 128)(?: ([LMQH]))?: ([\s\S]*)$/;
const START = { kind: 'qr' as BarcodeKind, level: 'M' as QrLevel, text: 'https://', width: 144, height: 72, color: '#000000', back: true, label: true };
type Spec = typeof START;

const inkOf = (doc: Doc, raw: string): Color => {
  const c = parseColor(raw) ?? { kind: 'rgb', r: 0, g: 0, b: 0 };
  return doc.colorMode !== 'cmyk' ? c : raw === '#000000' ? { kind: 'cmyk', c: 0, m: 0, y: 0, k: 100 } : raw === '#ffffff' ? { kind: 'cmyk', c: 0, m: 0, y: 0, k: 0 } : toCmyk(c);
};
const path = (d: PathData, color: Color, rule: FillRule = 'nonzero'): PathNode => ({ id: newId('p'), kind: 'path', d, rule, opacity: 1, blend: 'normal', ap: { items: [fill(solid(color))], effects: [] } });

function caption(text: string, x: number, y: number, w: number, size: number, color: Color): TextNode {
  return { id: newId('t'), kind: 'text', mode: 'point', spans: [{ text, style: { ...DEFAULT_CHAR, size, fill: solid(color), stroke: { type: 'none' } } }], para: { ...DEFAULT_PARA, align: 'center' }, xf: [1, 0, 0, 1, x + w / 2, y], opacity: 1, blend: 'normal', ap: emptyAppearance() };
}

function barcodeNode(doc: Doc, s: Spec, cx: number, cy: number): GroupNode {
  const ink = inkOf(doc, s.color), kids: VNode[] = [], label = KINDS.find(([k]) => k === s.kind)?.[1] ?? '';
  let w = s.width, h = s.width;
  if (s.kind === 'qr') {
    const g = qrGrid(s.text, s.level), m = w / (g.size + 8);
    kids.push(path(transformPath(gridPath(g), [m, 0, 0, m, cx - w / 2 + 4 * m, cy - h / 2 + 4 * m]), ink, 'evenodd'));
  } else {
    h = s.height;
    const b = barsOf(s.kind, s.text), m = w / (b.modules + b.quiet[0] + b.quiet[1]), x0 = cx - w / 2 + b.quiet[0] * m, y0 = cy - h / 2;
    const size = s.label ? Math.max(4, Math.min(h * 0.18, m * 10)) : 0, tall = h - (size ? size * 1.15 : 0), long = size && b.guards.length ? tall + 5 * m : tall, d: PathData = [];
    b.runs.reduce((at, n, i) => { if (i % 2 === 0) d.push(...rectPath(x0 + at * m, y0, n * m, b.guards.some(([a, z]) => at >= a && at < z) ? Math.min(h, long) : tall)); return at + n; }, 0);
    kids.push(path(d, ink));
    if (size) for (const [text, at, wide] of labels(s.kind, b.text, b.modules)) kids.push(caption(text, x0 + at * m, y0 + tall + size * 0.95, wide * m, size, ink));
  }
  if (s.back) kids.unshift(path(rectPath(cx - w / 2, cy - h / 2, w, h), inkOf(doc, '#ffffff')));
  return { id: newId('g'), kind: 'group', name: `${label}${s.kind === 'qr' ? ` ${s.level}` : ''}: ${s.text}`, clip: false, children: kids, opacity: 1, blend: 'normal', ap: emptyAppearance() };
}

/** Text, start and width in modules: each run of digits sits between the long guard bars, single digits outside them. */
function labels(kind: BarcodeKind, d: string, modules: number): Array<[string, number, number]> {
  if (kind === 'code128') return [[d, 0, modules]];
  if (kind === 'ean8') return [[d.slice(0, 4), 3, 28], [d.slice(4), 36, 28]];
  if (kind === 'upca') return [[d[0], -9, 7], [d.slice(1, 6), 10, 35], [d.slice(6, 11), 50, 35], [d[11], 97, 7]];
  return [[d[0], -10, 8], [d.slice(1, 7), 3, 42], [d.slice(7), 50, 42]];
}

function specOf(doc: Doc, n: VNode): Spec | null {
  const m = n.kind === 'group' ? NAME.exec(n.name ?? '') : null;
  if (!m || n.kind !== 'group') return null;
  const kids = childrenOf(n) ?? [], b = selectionBounds(doc, [n], false), text = kids.find((c) => c.kind === 'text'), art = kids.filter((c) => c.kind === 'path').pop();
  const item = art?.ap.items.find((i) => i.kind === 'fill');
  return { kind: KINDS.find(([, l]) => l === m[1])?.[0] ?? 'qr', level: (m[2] ?? 'M') as QrLevel, text: m[3], width: b.w, height: b.h, color: item?.paint.type === 'color' ? hex(item.paint.color) : '#000000', back: kids.filter((c) => c.kind === 'path').length > 1, label: m[1] === 'QR Code' || !!text };
}

export async function barcodeDialog(engine: Engine): Promise<void> {
  const p = engine.current;
  if (!p) return;
  const picked = engine.selected(), old = picked.length === 1 ? picked[0] : null, was = old ? specOf(p.doc, old) : null, s = was ?? START;
  const b = was && old ? selectionBounds(p.doc, [old], false) : null, a = p.doc.artboards[p.activeArtboard] ?? p.doc.artboards[0];
  const cx = b ? b.x + b.w / 2 : a ? a.x + a.w / 2 : 0, cy = b ? b.y + b.h / 2 : a ? a.y + a.h / 2 : 0;
  const read = (v: Values): Spec => ({ kind: String(v.kind) as BarcodeKind, level: String(v.level) as QrLevel, text: String(v.text).trim(), width: Number(v.width), height: Number(v.height), color: String(v.color), back: v.back === true, label: v.label === true });
  let wrong = '';
  const build = (origin: Doc, v: Values): Doc | { doc: Doc; select: string[] } => {
    wrong = '';
    try {
      const made = barcodeNode(origin, read(v), cx, cy);
      if (old && was && findNode(origin, old.id)) return { doc: updateNodes(origin, [old.id], () => made), select: [made.id] };
      const layer = findNode(origin, p.activeLayer) ?? origin.layers[origin.layers.length - 1], at = layer ? pathOf(origin, layer.id) : null;
      return at && layer ? { doc: insertInto(origin, at, childrenOf(layer)?.length ?? 0, [made]), select: [made.id] } : origin;
    } catch (err) {
      if (!(err instanceof BarcodeError)) throw err;
      wrong = err.message;
      return origin;
    }
  };
  const fields: Field[] = [
    { kind: 'select', key: 'kind', label: 'Kind', value: s.kind, choices: KINDS }, { kind: 'text', key: 'text', label: 'Contents', value: s.text },
    { kind: 'select', key: 'level', label: 'Error correction', value: s.level, choices: LEVELS },
    { kind: 'number', key: 'width', label: 'Width', value: s.width, min: 10, max: 10000, unit: 'pt' }, { kind: 'number', key: 'height', label: 'Height', value: s.height, min: 10, max: 10000, unit: 'pt' },
    { kind: 'color', key: 'color', label: 'Color', value: s.color }, { kind: 'check', key: 'back', label: 'White background', value: s.back }, { kind: 'check', key: 'label', label: 'Number below the bars', value: s.label },
    { kind: 'note', text: 'Error correction is for QR codes, and a QR code is as high as it is wide. Bar codes use the height and the number.' },
  ];
  const v = await previewEdit(engine, 'Barcode', fields, build);
  if (v && wrong) engine.notice(t(wrong), 'error');
}

async function closedShapes(engine: Engine, outline: (n: TextNode) => Promise<PathData | null>): Promise<Shapes | null> {
  const doc = engine.doc;
  if (!doc) return null;
  const ids = engine.targetIds(), inside = new Set<string>(), visit = (n: VNode): void => { inside.add(n.id); childrenOf(n)?.forEach(visit); };
  for (const id of ids) { const n = findNode(doc, id); if (n) visit(n); }
  const outlines = new Map<string, Geo>();
  let gone: TextNode | null = null;
  for (const n of allNodes(doc)) if (n.kind === 'text' && inside.has(n.id)) { const d = await outline(n); if (d?.length) outlines.set(n.id, { d, rule: 'nonzero' }); else if (!d) gone ??= n; }
  const shapes = shapesOf(doc, ids, outlines);
  if (gone) engine.notice(t(`The outlines of “${clip(plainText(gone), 30)}” need its font, ${gone.spans[0]?.style.font ?? ''}, which formpath could not load.`), 'error');
  else if (!shapes.size) engine.notice(t('Select a closed shape or type first.'));
  return shapes.size ? shapes : null;
}

export async function contourDialog(engine: Engine, outline: (n: TextNode) => Promise<PathData | null>): Promise<void> {
  const shapes = await closedShapes(engine, outline);
  if (!shapes) return;
  await previewEdit(engine, 'Contour', [
    { kind: 'select', key: 'side', label: 'Position', value: 'outside', choices: [['outside', 'Outside'], ['inside', 'Inside']] },
    { kind: 'number', key: 'steps', label: 'Steps', value: 3, min: 1, max: 50, step: 1 }, { kind: 'number', key: 'distance', label: 'Distance', value: 6, min: 0.1, max: 1000, unit: 'pt' },
    { kind: 'select', key: 'joins', label: 'Joins', value: 'round', choices: [['miter', 'Miter'], ['round', 'Round'], ['bevel', 'Bevel']] },
    { kind: 'color', key: 'color', label: 'Last color', value: '#ffb000' },
  ], (origin, v) => contour(origin, shapes, { side: v.side === 'inside' ? 'inside' : 'outside', steps: Math.round(Number(v.steps)), distance: Number(v.distance), joins: v.joins as 'miter', color: inkOf(origin, String(v.color)) }));
}

export async function blockShadowDialog(engine: Engine, outline: (n: TextNode) => Promise<PathData | null>): Promise<void> {
  const shapes = await closedShapes(engine, outline);
  if (!shapes) return;
  await previewEdit(engine, 'Block Shadow', [
    { kind: 'number', key: 'distance', label: 'Distance', value: 18, min: 0.1, max: 5000, unit: 'pt' }, { kind: 'number', key: 'angle', label: 'Angle', value: -45, min: -360, max: 360, unit: '°' },
    { kind: 'color', key: 'color', label: 'Color', value: '#444444' }, { kind: 'check', key: 'holes', label: 'Keep holes', value: true },
  ], (origin, v) => blockShadow(origin, shapes, { distance: Number(v.distance), angle: Number(v.angle), color: inkOf(origin, String(v.color)), holes: v.holes === true }));
}
