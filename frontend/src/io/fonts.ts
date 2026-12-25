import { parse, type Font, type PathCommand } from 'opentype.js';
import { anchor, mul, transformPath } from '@formai/vector/engine/geometry';
import { axesKey, fontsChanged, glyphMat, hasAxes, layoutText, scriptOf, setShaping, weightOf, type BidiLevels, type ComplexRun } from '@formai/vector/engine/text';
import type { Anchor, CharStyle, Mat, PathData, SubPath, TextNode } from '@formai/vector/engine';
import { api, type FontInfo, type SimilarFont } from './api';
import HB_WASM from 'harfbuzzjs/dist/harfbuzz.wasm?url';

const BUNDLED = import.meta.glob('../../node_modules/@fontsource/{inter,jetbrains-mono}/files/*-{latin,latin-ext,greek,greek-ext,cyrillic,cyrillic-ext,vietnamese}-*-{normal,italic}.woff', { query: '?url', import: 'default' }) as Record<string, () => Promise<string>>;
const SUBSETS = ['latin-ext', 'greek', 'greek-ext', 'cyrillic', 'cyrillic-ext', 'vietnamese'];

export const BUNDLED_FAMILIES = ['Inter', 'JetBrains Mono'];
export const WEB_FAMILIES = ['Arial', 'Helvetica', 'Georgia', 'Times New Roman', 'Courier New', 'Verdana', 'Trebuchet MS', 'Garamond', 'Palatino', 'Futura', 'Avenir', 'Gill Sans', 'Optima', 'Menlo', 'Impact'];
export const STYLES = ['Thin', 'Extra Light', 'Light', 'Regular', 'Medium', 'Semibold', 'Bold', 'Extra Bold', 'Black', 'Italic', 'Light Italic', 'Medium Italic', 'Bold Italic'];

function bundledLoader(family: string, style: string, subset = 'latin'): (() => Promise<string>) | null {
  const slug = family.toLowerCase().replace(/\s+/g, '-');
  if (slug !== 'inter' && slug !== 'jetbrains-mono') return null;
  const { weight, italic } = weightOf(style);
  const pick = (w: number, it: boolean): (() => Promise<string>) | null => {
    const key = Object.keys(BUNDLED).find((k) => k.endsWith(`/${slug}-${subset}-${w}-${it ? 'italic' : 'normal'}.woff`));
    return key ? BUNDLED[key] : null;
  };
  const ws = [weight, 400, 500, 600, 700, 300];
  for (const w of ws) { const l = pick(w, italic) ?? pick(w, false); if (l) return l; }
  return null;
}

export async function bundledFontFile(family: string, style: string): Promise<{ name: string; blob: Blob } | null> {
  const load = bundledLoader(family, style);
  if (!load) return null;
  try {
    const url = await load(), res = await fetch(url);
    if (!res.ok) return null;
    return { name: decodeURIComponent(url.split('?')[0].split('/').pop() ?? 'font.woff'), blob: await res.blob() };
  } catch { return null; }
}

const faces = new Set<string>();
let onFace: (() => void) | null = null;
export function onFontsLoaded(fn: () => void): void { onFace = fn; }

function declaredFace(family: string, weight: string, style: string): boolean {
  for (const f of document.fonts) if (f.family.replace(/^["']|["']$/g, '') === family && f.weight === weight && f.style === style) return true;
  return false;
}

export async function ensureFace(family: string, style: string): Promise<void> {
  const key = `${family}|${style}`;
  if (faces.has(key)) return;
  faces.add(key);
  const load = bundledLoader(family, style);
  if (!load) return;
  try {
    const { weight, italic } = weightOf(style), slant = italic ? 'italic' : 'normal';
    if (declaredFace(family, String(weight), slant)) await document.fonts.load(`${slant} ${weight} 16px "${family}"`);
    else {
      const face = new FontFace(family, `url(${await load()})`, { weight: String(weight), style: slant });
      await face.load();
      document.fonts.add(face);
    }
    fontsChanged();
    onFace?.();
  } catch { faces.delete(key); }
}

let systemList: FontInfo[] | null = null;
export async function systemFonts(): Promise<FontInfo[]> {
  if (systemList) return systemList;
  systemList = await api.fonts();
  return systemList;
}

export function families(): string[] {
  const sys = [...new Set((systemList ?? []).map((f) => f.family))].sort((a, b) => a.localeCompare(b));
  return [...BUNDLED_FAMILIES, ...WEB_FAMILIES.filter((f) => !sys.includes(f)), ...sys.filter((f) => !BUNDLED_FAMILIES.includes(f))];
}
let aliasText: Map<string, string> | null = null;
export function aliasesOf(family: string): string {
  if (!systemList) return '';
  if (!aliasText) { aliasText = new Map(); for (const f of systemList) if (f.aliases?.length) aliasText.set(f.family, `${aliasText.get(f.family) ?? ''}\n${f.aliases.join('\n')}`); }
  return aliasText.get(family) ?? '';
}
const byAlias = (list: FontInfo[], family: string): FontInfo[] => { const want = family.toLowerCase(); return list.filter((f) => f.aliases?.some((a) => a.toLowerCase() === want)); };
export async function findSimilarFonts(family: string, style = 'Regular', limit = 10): Promise<SimilarFont[] | null> {
  const list = await systemFonts(), own = list.filter((f) => f.family === family), of = own.length ? own : byAlias(list, family);
  const hit = of.find((f) => f.style === style) ?? of.find((f) => /^(regular|book|roman|normal)$/i.test(f.style)) ?? of[0];
  return hit ? api.similarFonts(hit.id, limit) : !list.length || BUNDLED_FAMILIES.includes(family) ? [] : null;
}
export function isVariableFamily(family: string): boolean { return (systemList ?? []).some((f) => f.family === family && !!f.variable); }

const instanceStyles = new Map<string, string[]>();
export function stylesOf(family: string): string[] {
  const sys = (systemList ?? []).filter((f) => f.family === family).map((f) => f.style);
  const inst = instanceStyles.get(family) ?? [];
  return sys.length || inst.length ? [...new Set([...sys, ...inst])] : STYLES;
}

export interface VariationAxis { tag: string; name: string; min: number; def: number; max: number }
export interface VariationInfo { axes: VariationAxis[]; instances: Array<{ name: string; coords: Record<string, number> }> }
export const AXIS_NAMES: Record<string, string> = { wght: 'Weight', wdth: 'Width', slnt: 'Slant', ital: 'Italic', opsz: 'Optical size' };
type Fvar = { axes?: Array<{ tag: string; minValue: number; defaultValue: number; maxValue: number; name?: Record<string, string> }>; instances?: Array<{ name?: Record<string, string>; coordinates: Record<string, number> }> };
const infoCache = new WeakMap<Font, VariationInfo | null>();
function infoOf(font: Font): VariationInfo | null {
  if (infoCache.has(font)) return infoCache.get(font) ?? null;
  const fv = font.tables.fvar as Fvar | undefined;
  const info: VariationInfo | null = fv?.axes?.length ? {
    axes: fv.axes.map((a) => ({ tag: a.tag, name: AXIS_NAMES[a.tag] ?? `${a.name?.en ?? a.tag} (${a.tag})`, min: a.minValue, def: a.defaultValue, max: a.maxValue })),
    instances: (fv.instances ?? []).map((i) => ({ name: i.name?.en ?? Object.values(i.name ?? {})[0] ?? '', coords: { ...i.coordinates } })).filter((i) => !!i.name),
  } : null;
  infoCache.set(font, info);
  return info;
}
export async function variationOf(family: string, style: string): Promise<VariationInfo | null> {
  const font = await fontFor(family, style);
  return font ? infoOf(font) : null;
}

const parsed = new Map<string, Promise<Font | null>>();
const byFile = new Map<string, Promise<Font | null>>();
const rawData = new WeakMap<Font, ArrayBuffer>();
const keep = (buf: ArrayBuffer): Font => { const f = parse(buf); rawData.set(f, buf); return f; };
const installedId = new WeakMap<Font, string>();
export function fontSource(font: Font): { id: string } | { bytes: ArrayBuffer } | null {
  const id = installedId.get(font), bytes = rawData.get(font);
  return id ? { id } : bytes ? { bytes } : null;
}
export function glyphAdvance(font: Font, gid: number, st: CharStyle): number { return variedGlyph(font, gid, st).adv; }
function aliasFace(family: string, style: string, font: Font): void {
  const buf = rawData.get(font), { weight, italic } = weightOf(style), slant = italic ? 'italic' : 'normal';
  if (!buf || typeof FontFace === 'undefined' || !globalThis.document?.fonts || declaredFace(family, String(weight), slant)) return;
  const face = new FontFace(family, buf, { weight: String(weight), style: slant });
  void face.load().then((f) => { document.fonts.add(f); fontsChanged(); onFace?.(); }).catch(() => undefined);
}
export function fontFor(family: string, style: string): Promise<Font | null> {
  const key = `${family}|${style}`;
  let p = parsed.get(key);
  if (!p) {
    p = (async () => {
      try {
        const load = bundledLoader(family, style);
        if (load) { const url = await load(); return keep(await (await fetch(url)).arrayBuffer()); }
        const hit = await api.findFont(family, style);
        if (!hit) return null;
        let f = byFile.get(hit.id);
        if (!f) { f = api.fontFile(hit.id).then(keep).catch(() => null); byFile.set(hit.id, f); }
        const font = await f;
        if (font) installedId.set(font, hit.id);
        if (font && hit.family.toLowerCase() !== family.toLowerCase()) aliasFace(family, style, font);
        const info = font ? infoOf(font) : null;
        if (info?.instances.length) {
          const names = info.instances.map((i) => i.name), had = instanceStyles.get(family) ?? [];
          if (names.some((x) => !had.includes(x))) instanceStyles.set(family, [...new Set([...had, ...names])]);
        }
        return font;
      } catch { parsed.delete(key); return null; }
    })();
    parsed.set(key, p);
  }
  return p;
}

const CJK_FALLBACKS = ['PingFang SC', 'Hiragino Sans GB', 'Hiragino Kaku Gothic ProN', 'Hiragino Sans', 'Apple SD Gothic Neo', 'Noto Sans CJK SC', 'Noto Sans CJK JP', 'Noto Sans CJK KR', 'Source Han Sans SC', 'Microsoft YaHei', 'Yu Gothic', 'Meiryo', 'Malgun Gothic', 'SimSun', 'MS Gothic', 'WenQuanYi Micro Hei', 'Droid Sans Fallback', 'Songti SC', 'Arial Unicode MS'];
const GENERAL_FALLBACKS = ['Helvetica Neue', 'Arial', 'Segoe UI', 'Noto Sans', 'DejaVu Sans', 'Liberation Sans', 'Lucida Grande', 'Arial Unicode MS', 'Segoe UI Symbol', 'Apple Symbols', 'Noto Sans Symbols', 'Noto Sans Symbols 2'];
const HAN_FIRST: Record<string, string[]> = {
  tw: ['Microsoft JhengHei', 'PingFang TC', 'Noto Sans CJK TC', 'Source Han Sans TC', 'Heiti TC', 'PMingLiU', 'MingLiU'],
  hk: ['Microsoft JhengHei', 'PingFang HK', 'Noto Sans CJK HK', 'Noto Sans CJK TC', 'Source Han Sans HK', 'MingLiU_HKSCS'],
  ja: ['Yu Gothic', 'Hiragino Sans', 'Hiragino Kaku Gothic ProN', 'Noto Sans CJK JP', 'Source Han Sans', 'Meiryo', 'MS Gothic'],
  ko: ['Malgun Gothic', 'Apple SD Gothic Neo', 'Noto Sans CJK KR', 'Source Han Sans K'],
};
function hanFirst(family: string): string[] {
  const lang = (globalThis.document?.documentElement.lang || globalThis.navigator?.language || '').toLowerCase();
  const by = /\bHK\b|HKSCS/.test(family) ? 'hk' : /\bTC\b|JhengHei|MingLiU|Heiti TC/.test(family) ? 'tw' : /\bJP\b|Hiragino|Meiryo|Mincho|Yu Gothic|MS Gothic/.test(family) ? 'ja' : /\bKR?\b|Malgun|Gulim|Batang/.test(family) ? 'ko' : /\bSC\b|YaHei|SimSun|SimHei/.test(family) ? '' : /^zh-(hk|mo)/.test(lang) ? 'hk' : /^zh-(tw|hant)/.test(lang) ? 'tw' : lang.startsWith('ja') ? 'ja' : lang.startsWith('ko') ? 'ko' : '';
  return HAN_FIRST[by] ?? [];
}
const isCjk = (cp: number): boolean => (cp >= 0x2e80 && cp <= 0x9fff) || (cp >= 0xac00 && cp <= 0xd7af) || (cp >= 0xf900 && cp <= 0xfaff) || (cp >= 0xfe30 && cp <= 0xfe4f) || (cp >= 0xff00 && cp <= 0xffef) || (cp >= 0x20000 && cp <= 0x3ffff);

export interface FallbackGlyph { font: Font; gid: number; family: string; source: string }
const covers = (font: Font | null, ch: string): number => (font ? font.charToGlyph(ch).index : 0);

function bundledSubset(family: string, style: string, subset: string): Promise<Font | null> {
  const key = `${family}|${style}|${subset}`;
  let p = parsed.get(key);
  if (!p) {
    const load = bundledLoader(family, style, subset);
    p = load ? load().then((url) => fetch(url)).then((r) => r.arrayBuffer()).then(keep).catch(() => { parsed.delete(key); return null; }) : Promise.resolve(null);
    parsed.set(key, p);
  }
  return p;
}

async function bundledFallback(family: string, style: string, ch: string): Promise<FallbackGlyph | null> {
  for (const sub of SUBSETS) {
    const font = await bundledSubset(family, style, sub), gid = covers(font, ch);
    if (font && gid) return { font, gid, family, source: `${family}/${sub}` };
  }
  return null;
}

const namesOf = new WeakMap<FontInfo[], Set<string>>();
function installedNames(list: FontInfo[]): Set<string> {
  let s = namesOf.get(list);
  if (!s) { s = new Set(list.flatMap((f) => [f.family, ...(f.aliases ?? [])].map((n) => n.toLowerCase()))); namesOf.set(list, s); }
  return s;
}
const fallbacks = new Map<string, Promise<FallbackGlyph | null>>();
export function fallbackGlyph(ch: string, family: string, style: string): Promise<FallbackGlyph | null> {
  if (invisibleChar(ch) || colourEmoji(ch)) return Promise.resolve(null);
  const key = `${family}|${style}|${ch}`;
  let p = fallbacks.get(key);
  if (!p) {
    p = (async () => {
      const own = await bundledFallback(family, style, ch);
      if (own) return own;
      const cp = ch.codePointAt(0) ?? 0, order = isCjk(cp) ? [...hanFirst(family), ...CJK_FALLBACKS, ...GENERAL_FALLBACKS] : [...GENERAL_FALLBACKS, ...CJK_FALLBACKS];
      const have = installedNames(await systemFonts().catch((): FontInfo[] => []));
      for (const fam of [...new Set(order)].filter((f) => f !== family && (!have.size || have.has(f.toLowerCase())))) {
        const font = await fontFor(fam, style).catch(() => null), gid = covers(font, ch);
        if (font && gid) return { font, gid, family: fam, source: fam };
      }
      const inter = family === 'Inter' ? null : await bundledFallback('Inter', style, ch);
      if (inter) return inter;
      const hit = await api.coverFont(cp, isCjk(cp) ? hanFirst(family) : []), font = hit ? await fontFor(hit.family, style).catch(() => null) : null, gid = covers(font, ch);
      return hit && font && gid ? { font, gid, family: hit.family, source: hit.family } : null;
    })();
    fallbacks.set(key, p);
  }
  return p;
}

const INVISIBLE = /^[\p{Cf}\p{M}︀-️]$/u;
const EMOJI = /^\p{Emoji_Presentation}$/u;
export const invisibleChar = (ch: string): boolean => INVISIBLE.test(ch);
export const colourEmoji = (ch: string): boolean => EMOJI.test(ch);

export interface GlyphPick extends FallbackGlyph { style: CharStyle; missing: boolean; skip: boolean }
export async function glyphOrFallback(ch: string, st: CharStyle, font: Font, gid: number): Promise<GlyphPick> {
  const own: GlyphPick = { font, gid, family: st.font, source: st.font, style: st, missing: false, skip: false };
  if (gid !== 0 || !ch.trim()) return own;
  if (invisibleChar(ch)) return { ...own, skip: true };
  if (colourEmoji(ch)) return { ...own, missing: true };
  const hit = await fallbackGlyph(ch, st.font, st.style);
  return hit ? { ...hit, style: { ...st, font: hit.family, axes: undefined }, missing: false, skip: false } : { ...own, missing: true };
}

export const SUBSTITUTE_FAMILY = 'Inter';
export interface ExportFace { font: Font; style: CharStyle; own: boolean }
export async function exportFace(st: CharStyle, swapped?: Set<string>): Promise<ExportFace | null> {
  const font = await fontFor(st.font, st.style);
  if (font) return { font, style: st, own: true };
  if (!swapped) return null;
  const sub = await fontFor(SUBSTITUTE_FAMILY, st.style);
  if (!sub) return null;
  swapped.add(st.font);
  return { font: sub, style: { ...st, font: SUBSTITUTE_FAMILY, axes: undefined }, own: false };
}
export const faceGlyph = (face: ExportFace, ch: string, gid?: number): number => (face.own ? gid ?? face.font.charToGlyph(ch).index : face.font.charToGlyph(ch).index);
export function substituteNotes(swapped: Iterable<string>): string[] {
  const fams = [...new Set(swapped)].filter(Boolean);
  if (!fams.length) return [];
  if (fams.length === 1) return [`${fams[0]} is not on this computer, so its type was set in ${SUBSTITUTE_FAMILY} at the same letter positions, with other fonts for characters ${SUBSTITUTE_FAMILY} lacks. Install it and export again to keep its own look.`];
  return [`${fams.join(', ')} are not on this computer, so their type was set in ${SUBSTITUTE_FAMILY} at the same letter positions, with other fonts for characters ${SUBSTITUTE_FAMILY} lacks. Install them and export again to keep their own look.`];
}

export async function missingGlyphs(n: TextNode, swapped?: Set<string>): Promise<string[]> {
  const out = new Set<string>();
  for (const g of layoutText(n).glyphs) {
    if (!g.ch.trim() || g.ch.charCodeAt(0) < 32 || invisibleChar(g.ch) || g.parts) continue;
    const face = await exportFace(g.style, swapped);
    if (!face) continue;
    const ch = g.mir ?? g.ch, pick = await glyphOrFallback(ch, face.style, face.font, faceGlyph(face, ch, g.gid));
    if (pick.missing) out.add(g.ch);
  }
  return [...out];
}

type Varied = { d: PathData; adv: number };
type VarGlyph = { advanceWidth?: number; _advanceWidth?: number; leftSideBearing?: number; _leftSideBearing?: number };
type VarFont = { variation?: { getTransform(g: number, coords: Record<string, number>): { advanceWidth?: number; path: { commands: PathCommand[] } } } };
const outlines = new WeakMap<Font, Map<string, Varied>>();
function variedGlyph(font: Font, gid: number, st: CharStyle): Varied {
  const key = `${gid}|${axesKey(st)}`;
  let m = outlines.get(font);
  if (!m) { m = new Map(); outlines.set(font, m); }
  const hit = m.get(key);
  if (hit) return hit;
  const g = font.glyphs.get(gid), upm = font.unitsPerEm || 1000, v = (font as unknown as VarFont).variation;
  let out: Varied = { d: g ? commandsToPath(g.getPath(0, 0, 1).commands, [1, 0, 0, 1, 0, 0]) : [], adv: (g?.advanceWidth ?? 0) / upm };
  if (g && v && hasAxes(st)) {
    const raw = g as unknown as VarGlyph;
    try {
      const t = v.getTransform(gid, { ...st.axes });
      out = { d: commandsToPath(t.path.commands, [1 / upm, 0, 0, -1 / upm, 0, 0]), adv: (t.advanceWidth ?? g.advanceWidth ?? 0) / upm };
    } catch { out = { ...out }; }
    if (raw._advanceWidth !== undefined) raw.advanceWidth = raw._advanceWidth;
    if (raw._leftSideBearing !== undefined) raw.leftSideBearing = raw._leftSideBearing;
  }
  m.set(key, out);
  return out;
}

function commandsToPath(cmds: PathCommand[], m: Mat): PathData {
  const out: SubPath[] = [];
  let cur: Anchor[] = [], last = { x: 0, y: 0 };
  const flush = (closed: boolean): void => {
    if (cur.length > 1) {
      if (closed) { const a = cur[0], b = cur[cur.length - 1]; if (Math.abs(a.x - b.x) < 1e-6 && Math.abs(a.y - b.y) < 1e-6) { a.ix = b.ix; a.iy = b.iy; cur.pop(); } }
      out.push({ closed, pts: cur });
    }
    cur = [];
  };
  for (const c of cmds) {
    if (c.type === 'M') { flush(true); last = { x: c.x ?? 0, y: c.y ?? 0 }; cur.push(anchor(last.x, last.y)); }
    else if (c.type === 'L') { last = { x: c.x ?? 0, y: c.y ?? 0 }; cur.push(anchor(last.x, last.y)); }
    else if (c.type === 'C') {
      const prev = cur[cur.length - 1];
      if (prev) { prev.ox = c.x1 ?? prev.x; prev.oy = c.y1 ?? prev.y; }
      last = { x: c.x ?? 0, y: c.y ?? 0 };
      cur.push({ x: last.x, y: last.y, ix: c.x2 ?? last.x, iy: c.y2 ?? last.y, ox: last.x, oy: last.y });
    } else if (c.type === 'Q') {
      const prev = cur[cur.length - 1], qx = c.x1 ?? 0, qy = c.y1 ?? 0, x = c.x ?? 0, y = c.y ?? 0;
      if (prev) { prev.ox = prev.x + (2 / 3) * (qx - prev.x); prev.oy = prev.y + (2 / 3) * (qy - prev.y); }
      cur.push({ x, y, ix: x + (2 / 3) * (qx - x), iy: y + (2 / 3) * (qy - y), ox: x, oy: y });
      last = { x, y };
    } else if (c.type === 'Z') flush(true);
  }
  flush(true);
  return transformPath(out, m);
}

export interface OutlineRun { d: PathData; style: CharStyle }
const sameInk = (a: CharStyle, b: CharStyle): boolean => a === b || ((a.strokeWidth === b.strokeWidth || a.stroke.type === 'none') && JSON.stringify([a.fill, a.stroke]) === JSON.stringify([b.fill, b.stroke]));

export async function outlineTextRuns(n: TextNode, swapped?: Set<string>): Promise<OutlineRun[] | null> {
  const lay = layoutText(n);
  const out: OutlineRun[] = [];
  const put = (d: PathData, style: CharStyle): void => {
    const last = out[out.length - 1];
    if (last && sameInk(last.style, style)) last.d.push(...d);
    else if (d.length) out.push({ d: [...d], style });
  };
  for (const g of lay.glyphs) {
    if (g.ch === ' ' || g.ch === '\t') continue;
    const local: Mat = mul(glyphMat(g), [(g.size * g.style.hscale) / 100, 0, 0, (g.size * g.style.vscale) / 100, 0, 0]);
    if (g.parts) {
      const fst = g.face ?? g.style, pf = await fontFor(fst.font, fst.style);
      if (!pf) return null;
      for (const p of g.parts) put(transformPath(variedGlyph(pf, p.gid, fst).d, mul(n.mode === 'path' ? local : mul(n.xf, local), [1, 0, 0, 1, p.x, p.y])), g.style);
      continue;
    }
    const face = await exportFace(g.style, swapped);
    if (!face) return null;
    const ch = g.mir ?? g.ch, pick = await glyphOrFallback(ch, face.style, face.font, faceGlyph(face, ch, g.gid));
    if (pick.skip) continue;
    put(transformPath(variedGlyph(pick.font, pick.gid, pick.style).d, n.mode === 'path' ? local : mul(n.xf, local)), g.style);
  }
  return out;
}

export async function outlineText(n: TextNode, swapped?: Set<string>): Promise<PathData | null> {
  return (await outlineTextRuns(n, swapped))?.flatMap((r) => r.d) ?? null;
}

const ready = new Map<string, Font | null>();
function fontNow(st: CharStyle): Font | null {
  const key = `${st.font}|${st.style}`;
  const hit = ready.get(key);
  if (hit !== undefined) return hit;
  ready.set(key, null);
  void fontFor(st.font, st.style).then((f) => { if (!f && !parsed.has(key)) { setTimeout(() => { if (ready.get(key) === null) ready.delete(key); }, 5000); return; } ready.set(key, f); if (f) { fontsChanged(); onFace?.(); } });
  return null;
}

interface Subs { single: Map<number, number>; ligs: Map<number, Array<{ rest: number[]; by: number }>> }
const subsCache = new WeakMap<Font, Map<string, Subs>>();
const CJK_SCRIPTS = ['DFLT', 'hani', 'kana', 'hang', 'latn'];
function subsOf(font: Font, tag: string, scripts: string[] = ['latn', 'DFLT']): Subs {
  let m = subsCache.get(font);
  if (!m) { m = new Map(); subsCache.set(font, m); }
  const ck = scripts.length === 2 && scripts[0] === 'latn' ? tag : `${tag}|${scripts.join(',')}`;
  const hit = m.get(ck);
  if (hit) return hit;
  const s: Subs = { single: new Map(), ligs: new Map() };
  for (const script of scripts) {
    try {
      for (const r of font.substitution.getSingle(tag, script)) if (!s.single.has(r.sub)) s.single.set(r.sub, r.by);
      for (const r of font.substitution.getAlternates(tag, script)) if (!s.single.has(r.sub) && r.by.length) s.single.set(r.sub, r.by[0]);
      for (const r of font.substitution.getLigatures(tag, script)) {
        const [first, ...rest] = r.sub, list = s.ligs.get(first) ?? [];
        if (!list.some((l) => l.rest.join() === rest.join())) list.push({ rest, by: r.by });
        s.ligs.set(first, list);
      }
    } catch { continue; }
  }
  for (const list of s.ligs.values()) list.sort((a, b) => b.rest.length - a.rest.length);
  m.set(ck, s);
  return s;
}

interface VMetrics { upm: number; long: number; adv: DataView | null; vmtx: number; vorg: Map<number, number> | null; vorgDefault: number }
const vmetricsCache = new WeakMap<Font, VMetrics>();
function vmetricsOf(font: Font): VMetrics {
  const hit = vmetricsCache.get(font);
  if (hit) return hit;
  const upm = font.unitsPerEm || 1000;
  const out: VMetrics = { upm, long: 0, adv: null, vmtx: 0, vorg: null, vorgDefault: upm * 0.88 };
  const buf = rawData.get(font);
  if (buf && buf.byteLength > 12) {
    try {
      const dv = new DataView(buf), sig = dv.getUint32(0);
      if (sig === 0x00010000 || sig === 0x4f54544f || sig === 0x74727565) {
        const tables = new Map<string, { off: number; len: number }>();
        for (let i = 0, n = dv.getUint16(4); i < n; i++) {
          const r = 12 + i * 16, tag = String.fromCharCode(dv.getUint8(r), dv.getUint8(r + 1), dv.getUint8(r + 2), dv.getUint8(r + 3));
          tables.set(tag, { off: dv.getUint32(r + 8), len: dv.getUint32(r + 12) });
        }
        const vhea = tables.get('vhea'), vmtx = tables.get('vmtx'), vorg = tables.get('VORG');
        if (vhea && vmtx) { out.long = dv.getUint16(vhea.off + 34); out.adv = dv; out.vmtx = vmtx.off; }
        if (vorg) {
          out.vorgDefault = dv.getInt16(vorg.off + 4);
          const m = new Map<number, number>();
          for (let i = 0, n = dv.getUint16(vorg.off + 6); i < n; i++) m.set(dv.getUint16(vorg.off + 8 + i * 4), dv.getInt16(vorg.off + 10 + i * 4));
          out.vorg = m;
        }
      }
    } catch { out.adv = null; }
  }
  vmetricsCache.set(font, out);
  return out;
}
function verticalMetrics(font: Font, gid: number): { vadv: number; vorg: number } {
  const v = vmetricsOf(font);
  let vadv = 1, org = v.vorg ? v.vorg.get(gid) ?? v.vorgDefault : null;
  if (v.adv && v.long > 0) {
    const i = Math.min(gid, v.long - 1);
    vadv = v.adv.getUint16(v.vmtx + i * 4) / v.upm;
    if (org === null) {
      const tsb = gid < v.long ? v.adv.getInt16(v.vmtx + gid * 4 + 2) : v.adv.getInt16(v.vmtx + v.long * 4 + (gid - v.long) * 2);
      const g = font.glyphs.get(gid) as unknown as { yMax?: number; getBoundingBox?: () => { y2: number } };
      const yMax = g?.yMax ?? (g?.getBoundingBox ? g.getBoundingBox().y2 : undefined);
      org = yMax !== undefined && Number.isFinite(yMax) ? yMax + tsb : v.vorgDefault;
    }
  }
  return { vadv, vorg: (org ?? v.vorgDefault) / v.upm };
}

interface G { gid: number; chars: number; ch: string }
const isDigit = (ch: string): boolean => ch >= '0' && ch <= '9';

type Cov = { format: number; glyphs?: number[]; ranges?: Array<{ start: number; end: number; index: number }> };
type ClassDef = { format: number; startGlyph?: number; classes?: number[]; ranges?: Array<{ start: number; end: number; classId?: number; value?: number }> };
type Rec = { sequenceIndex: number; lookupListIndex: number };
type Rule = { backtrack?: number[]; input?: number[]; lookahead?: number[]; lookupRecords?: Rec[]; substLookupRecords?: Rec[] };
type Sub = {
  substFormat: number; coverage?: Cov; deltaGlyphId?: number; substitute?: number[]; alternateSets?: number[][]; ligatureSets?: Array<Array<{ ligGlyph: number; components: number[] }>>;
  ruleSets?: Rule[][]; classSets?: Rule[][]; chainRuleSets?: Rule[][]; chainClassSet?: Rule[][]; classDef?: ClassDef; backtrackClassDef?: ClassDef; inputClassDef?: ClassDef; lookaheadClassDef?: ClassDef;
  coverages?: Cov[]; backtrackCoverage?: Cov[]; inputCoverage?: Cov[]; lookaheadCoverage?: Cov[]; lookupRecords?: Rec[];
  lookupType?: number; extension?: Sub;
};
type Lookup = { lookupType: number; subtables: Sub[] };
type Gsub = { features?: Array<{ tag: string; feature?: { lookupListIndexes?: number[] } }>; lookups?: Lookup[] };

function covIndex(c: Cov | undefined, gid: number): number {
  if (!c) return -1;
  if (c.format === 1) return c.glyphs?.indexOf(gid) ?? -1;
  for (const r of c.ranges ?? []) if (gid >= r.start && gid <= r.end) return r.index + gid - r.start;
  return -1;
}
function classOf(cd: ClassDef | undefined, gid: number): number {
  if (!cd) return 0;
  if (cd.format === 1) { const i = gid - (cd.startGlyph ?? 0); return i >= 0 && i < (cd.classes?.length ?? 0) ? cd.classes?.[i] ?? 0 : 0; }
  for (const r of cd.ranges ?? []) if (gid >= r.start && gid <= r.end) return r.classId ?? r.value ?? 0;
  return 0;
}

function applyLookup(gsub: Gsub, li: number, gs: G[], i: number, depth = 0): number {
  const lk0 = gsub.lookups?.[li];
  const lk = lk0?.lookupType === 7 ? { lookupType: lk0.subtables[0]?.lookupType ?? 0, subtables: lk0.subtables.map((s) => s.extension ?? s) } : lk0;
  if (!lk || depth > 6) return 0;
  for (const st of lk.subtables) {
    const g = gs[i];
    if (!g) return 0;
    if (lk.lookupType === 1) {
      const k = covIndex(st.coverage, g.gid);
      if (k < 0) continue;
      gs[i] = { ...g, gid: st.substFormat === 1 ? (g.gid + (st.deltaGlyphId ?? 0)) & 0xffff : st.substitute?.[k] ?? g.gid };
      return 1;
    }
    if (lk.lookupType === 3) {
      const k = covIndex(st.coverage, g.gid), alt = k >= 0 ? st.alternateSets?.[k]?.[0] : undefined;
      if (alt === undefined) continue;
      gs[i] = { ...g, gid: alt };
      return 1;
    }
    if (lk.lookupType === 4) {
      const k = covIndex(st.coverage, g.gid);
      if (k < 0) continue;
      const lig = st.ligatureSets?.[k]?.find((l) => l.components.every((c, n) => gs[i + 1 + n]?.gid === c));
      if (!lig) continue;
      const parts = gs.slice(i, i + 1 + lig.components.length);
      gs.splice(i, parts.length, { gid: lig.ligGlyph, chars: parts.reduce((a, p) => a + p.chars, 0), ch: parts.map((p) => p.ch).join('') });
      return 1;
    }
    if (lk.lookupType === 5 || lk.lookupType === 6) {
      const n = contextMatch(lk.lookupType === 6, st, gs, i);
      if (n === null) continue;
      const recs = n.recs;
      let len = n.len;
      for (const r of recs) { const before = gs.length; applyLookup(gsub, r.lookupListIndex, gs, i + r.sequenceIndex, depth + 1); len -= before - gs.length; }
      return Math.max(1, len);
    }
  }
  return 0;
}

function contextMatch(chain: boolean, st: Sub, gs: G[], i: number): { len: number; recs: Rec[] } | null {
  const at = (k: number): number | undefined => gs[k]?.gid;
  const seqOk = (seq: number[] | undefined, start: number, dir: 1 | -1, test: (gid: number, v: number) => boolean): boolean => (seq ?? []).every((v, n) => { const g = at(start + dir * n); return g !== undefined && test(g, v); });
  if (st.substFormat === 3) {
    const input = chain ? st.inputCoverage ?? [] : st.coverages ?? [];
    if (!input.length || !input.every((c, n) => { const g = at(i + n); return g !== undefined && covIndex(c, g) >= 0; })) return null;
    if (chain) {
      if (!(st.backtrackCoverage ?? []).every((c, n) => { const g = at(i - 1 - n); return g !== undefined && covIndex(c, g) >= 0; })) return null;
      if (!(st.lookaheadCoverage ?? []).every((c, n) => { const g = at(i + input.length + n); return g !== undefined && covIndex(c, g) >= 0; })) return null;
    }
    return { len: input.length, recs: st.lookupRecords ?? (st as { substLookupRecords?: Rec[] }).substLookupRecords ?? [] };
  }
  const first = at(i);
  if (first === undefined) return null;
  if (st.substFormat === 1) {
    const k = covIndex(st.coverage, first);
    if (k < 0) return null;
    for (const r of (chain ? st.chainRuleSets?.[k] : st.ruleSets?.[k]) ?? []) {
      const input = r.input ?? [];
      if (!seqOk(input, i + 1, 1, (g, v) => g === v)) continue;
      if (chain && (!seqOk(r.backtrack, i - 1, -1, (g, v) => g === v) || !seqOk(r.lookahead, i + 1 + input.length, 1, (g, v) => g === v))) continue;
      return { len: input.length + 1, recs: r.lookupRecords ?? r.substLookupRecords ?? [] };
    }
    return null;
  }
  if (st.substFormat === 2) {
    if (covIndex(st.coverage, first) < 0) return null;
    const icd = chain ? st.inputClassDef : st.classDef;
    for (const r of (chain ? st.chainClassSet?.[classOf(icd, first)] : st.classSets?.[classOf(icd, first)]) ?? []) {
      const input = r.input ?? [];
      if (!seqOk(input, i + 1, 1, (g, v) => classOf(icd, g) === v)) continue;
      if (chain && (!seqOk(r.backtrack, i - 1, -1, (g, v) => classOf(st.backtrackClassDef, g) === v) || !seqOk(r.lookahead, i + 1 + input.length, 1, (g, v) => classOf(st.lookaheadClassDef, g) === v))) continue;
      return { len: input.length + 1, recs: r.lookupRecords ?? r.substLookupRecords ?? [] };
    }
  }
  return null;
}

function gsubFeature(font: Font, tag: string, gs: G[]): G[] {
  const gsub = font.tables.gsub as Gsub | undefined;
  const lookups = [...new Set((gsub?.features ?? []).filter((f) => f.tag === tag).flatMap((f) => f.feature?.lookupListIndexes ?? []))].sort((a, b) => a - b);
  if (!gsub || !lookups.length) return gs;
  const out = gs.slice();
  for (const li of lookups) for (let i = 0; i < out.length;) { let n = 0; try { n = applyLookup(gsub, li, out, i); } catch { n = 0; } i += Math.max(1, n); }
  return out;
}
function single(font: Font, tag: string, gs: G[], only?: (i: number) => boolean, scripts?: string[]): G[] {
  const s = subsOf(font, tag, scripts).single;
  return s.size ? gs.map((g, i) => (s.has(g.gid) && (!only || only(i)) ? { ...g, gid: s.get(g.gid) as number } : g)) : gs;
}
function ligate(font: Font, tag: string, gs: G[]): G[] {
  const s = subsOf(font, tag).ligs;
  if (!s.size) return gs;
  const out: G[] = [];
  for (let i = 0; i < gs.length;) {
    const hit = s.get(gs[i].gid)?.find((c) => c.rest.every((r, k) => gs[i + 1 + k]?.gid === r));
    if (!hit) { out.push(gs[i++]); continue; }
    const parts = gs.slice(i, i + 1 + hit.rest.length);
    out.push({ gid: hit.by, chars: parts.reduce((a, p) => a + p.chars, 0), ch: parts.map((p) => p.ch).join('') });
    i += parts.length;
  }
  return out;
}
function fractions(font: Font, gs: G[]): G[] {
  const numr = subsOf(font, 'numr').single, dnom = subsOf(font, 'dnom').single, slash = font.charToGlyph('⁄').index;
  if (!numr.size || !dnom.size) return gs;
  const out = gs.slice();
  for (let i = 1; i < out.length - 1; i++) {
    if (out[i].ch !== '/' || !isDigit(out[i - 1].ch) || !isDigit(out[i + 1].ch)) continue;
    for (let k = i - 1; k >= 0 && isDigit(out[k].ch); k--) out[k] = { ...out[k], gid: numr.get(out[k].gid) ?? out[k].gid };
    for (let k = i + 1; k < out.length && isDigit(out[k].ch); k++) out[k] = { ...out[k], gid: dnom.get(out[k].gid) ?? out[k].gid };
    if (slash) out[i] = { ...out[i], gid: slash };
  }
  return out;
}

export const OT_ORDER = ['frac', 'ordn', 'ccmp', 'rlig', 'liga', 'clig', 'calt', 'dlig', 'smcp', 'c2sc', 'case', 'lnum', 'onum', 'pnum', 'tnum', 'zero', 'sups', 'subs', 'sinf', 'numr', 'dnom', 'titl', 'swsh', 'salt', ...Array.from({ length: 20 }, (_, i) => `ss${String(i + 1).padStart(2, '0')}`)];

function featureGlyphs(font: Font, st: CharStyle, text: string, features: string[]): G[] {
  let gs: G[] = Array.from(text, (ch) => ({ gid: font.charToGlyph(ch).index, chars: ch.length, ch }));
  const want = new Set(features);
  for (const tag of [...OT_ORDER, ...features.filter((f) => !OT_ORDER.includes(f))]) {
    if (!want.has(tag)) continue;
    if (tag === 'frac') gs = fractions(font, gs);
    else if (tag === 'calt' || tag === 'clig' || tag === 'rlig') gs = gsubFeature(font, tag, gs);
    else if (tag === 'ordn') gs = single(font, 'ordn', gs, (i) => { let k = i - 1; while (k >= 0 && /[a-z]/i.test(gs[k].ch)) k--; return k >= 0 && isDigit(gs[k].ch) && /[a-z]/i.test(gs[i].ch); });
    else gs = single(font, tag, ligate(font, tag, gs));
  }
  if (st.alt !== undefined && gs.length === 1 && font.glyphs.get(st.alt)) gs = [{ ...gs[0], gid: st.alt }];
  return gs;
}

type Hb = typeof import('harfbuzzjs');
type HbFont = InstanceType<Hb['Font']>;
type BidiApi = ReturnType<typeof import('bidi-js').default>;
let hb: Hb | null = null, hbBuf: InstanceType<Hb['Buffer']> | null = null, bidiApi: BidiApi | null = null, shaperLoad: Promise<void> | null = null, shaperAfter = 0;
function loadShaper(): void {
  if (shaperLoad || performance.now() < shaperAfter) return;
  shaperLoad = fetch(HB_WASM).then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(String(r.status))))).then(() => Promise.all([import('harfbuzzjs'), import('bidi-js')])).then(([h, b]) => { hb = h; hbBuf = new h.Buffer(); bidiApi = b.default(); fontsChanged(); onFace?.(); }).catch(() => { shaperLoad = null; shaperAfter = performance.now() + 3000; });
}
const isSfnt = (font: Font): boolean => { const b = rawData.get(font); if (!b || b.byteLength < 12) return false; const s = new DataView(b).getUint32(0); return s === 0x00010000 || s === 0x4f54544f || s === 0x74727565; };
const hbFonts = new WeakMap<Font, { font: HbFont; upem: number } | null>();
function hbFontOf(font: Font): { font: HbFont; upem: number } | null {
  if (!hb) return null;
  if (hbFonts.has(font)) return hbFonts.get(font) ?? null;
  let out: { font: HbFont; upem: number } | null = null;
  const buf = rawData.get(font);
  if (buf && isSfnt(font)) { try { const face = new hb.Face(new hb.Blob(buf), 0); out = { font: new hb.Font(face), upem: face.upem || font.unitsPerEm || 1000 }; } catch { out = null; } }
  hbFonts.set(font, out);
  return out;
}
const SCRIPT_FONTS: Record<string, string[]> = {
  Arab: ['Noto Naskh Arabic', 'Noto Sans Arabic', 'Geeza Pro', 'Segoe UI', 'Arial', 'Tahoma', 'Times New Roman', 'DejaVu Sans'],
  Hebr: ['Noto Sans Hebrew', 'Arial Hebrew', 'Segoe UI', 'Arial', 'Times New Roman', 'DejaVu Sans'],
  Syrc: ['Noto Sans Syriac', 'Estrangelo Edessa', 'Segoe UI Historic'],
  Thaa: ['Noto Sans Thaana', 'MV Boli'],
  Nkoo: ['Noto Sans NKo', 'Ebrima'],
  Deva: ['Noto Sans Devanagari', 'Kohinoor Devanagari', 'Devanagari Sangam MN', 'Nirmala UI', 'Mangal', 'Lohit Devanagari'],
  Beng: ['Noto Sans Bengali', 'Kohinoor Bangla', 'Bangla Sangam MN', 'Nirmala UI', 'Vrinda', 'Lohit Bengali'],
  Guru: ['Noto Sans Gurmukhi', 'Gurmukhi Sangam MN', 'Nirmala UI', 'Raavi', 'Lohit Gurmukhi'],
  Gujr: ['Noto Sans Gujarati', 'Gujarati Sangam MN', 'Nirmala UI', 'Shruti', 'Lohit Gujarati'],
  Orya: ['Noto Sans Oriya', 'Oriya Sangam MN', 'Nirmala UI', 'Kalinga', 'Lohit Odia'],
  Taml: ['Noto Sans Tamil', 'Tamil Sangam MN', 'Nirmala UI', 'Latha', 'Lohit Tamil'],
  Telu: ['Noto Sans Telugu', 'Telugu Sangam MN', 'Nirmala UI', 'Gautami', 'Lohit Telugu'],
  Knda: ['Noto Sans Kannada', 'Kannada Sangam MN', 'Nirmala UI', 'Tunga', 'Lohit Kannada'],
  Mlym: ['Noto Sans Malayalam', 'Malayalam Sangam MN', 'Nirmala UI', 'Kartika', 'Lohit Malayalam'],
  Sinh: ['Noto Sans Sinhala', 'Sinhala Sangam MN', 'Nirmala UI', 'Iskoola Pota'],
  Thai: ['Noto Sans Thai', 'Thonburi', 'Leelawadee UI', 'Tahoma'],
  Laoo: ['Noto Sans Lao', 'Lao Sangam MN', 'Leelawadee UI', 'Lao UI'],
  Khmr: ['Noto Sans Khmer', 'Khmer Sangam MN', 'Leelawadee UI', 'Khmer UI'],
  Mymr: ['Noto Sans Myanmar', 'Myanmar Sangam MN', 'Myanmar Text'],
  Tibt: ['Noto Serif Tibetan', 'Kokonor', 'Microsoft Himalaya'],
  Mong: ['Noto Sans Mongolian', 'Mongolian Baiti'],
};
interface ScriptFace { font: Font; style: CharStyle }
const scriptFaces = new Map<string, ScriptFace | null>(), facesPending = new Set<string>();
async function resolveScriptFace(st: CharStyle, script: string, ch: string): Promise<ScriptFace | null> {
  const ok = (f: Font | null): f is Font => !!f && isSfnt(f) && covers(f, ch) > 0;
  const have = installedNames(await systemFonts().catch((): FontInfo[] => []));
  const own = !have.size || have.has(st.font.toLowerCase()) ? await fontFor(st.font, st.style).catch(() => null) : null;
  if (ok(own)) return { font: own, style: st };
  for (const fam of (SCRIPT_FONTS[script] ?? []).filter((f) => f !== st.font && (!have.size || have.has(f.toLowerCase())))) {
    const f = await fontFor(fam, st.style).catch(() => null);
    if (ok(f)) return { font: f, style: { ...st, font: fam, axes: undefined } };
  }
  const hit = await api.coverFont(ch.codePointAt(0) ?? 0, []), f = hit ? await fontFor(hit.family, st.style).catch(() => null) : null;
  return hit && ok(f) ? { font: f, style: { ...st, font: hit.family, axes: undefined } } : null;
}
function scriptFace(st: CharStyle, script: string, ch: string, exact = false): ScriptFace | null {
  const key = `${st.font}|${st.style}|${axesKey(st)}|${script}${exact ? `|${ch}` : ''}`, hit = scriptFaces.get(key);
  if (hit !== undefined) return hit;
  if (!facesPending.has(key)) {
    facesPending.add(key);
    void resolveScriptFace(st, script, ch).catch(() => null).then((p) => { scriptFaces.set(key, p); facesPending.delete(key); if (!p) return; ready.set(`${p.style.font}|${p.style.style}`, p.font); fontsChanged(); onFace?.(); });
  }
  return null;
}
function shapeComplex(st: CharStyle, text: string, start: number, end: number, rtl: boolean, script: string, features: string[]): ComplexRun | null {
  const h = hb, buf = hbBuf;
  if (!h || !buf) { loadShaper(); return null; }
  let ch = '';
  for (const c of text.slice(start, end)) if (scriptOf(c.codePointAt(0) ?? 0) === script) { ch = c; break; }
  const pick = ch ? scriptFace(st, script, ch) : null, hf = pick ? hbFontOf(pick.font) : null;
  if (!pick || !hf) return null;
  const run = (f: { font: HbFont; upem: number }, face: CharStyle, a: number, b: number): ComplexRun['glyphs'] => {
    f.font.setVariations(hasAxes(face) ? Object.entries(face.axes ?? {}).map(([t, v]) => new h.Variation(t, v)) : []);
    buf.reset();
    buf.addText(text, a, b - a);
    buf.setDirection(rtl ? h.Direction.RTL : h.Direction.LTR);
    if (script !== 'Zzzz') buf.setScript(script);
    buf.guessSegmentProperties();
    h.shape(f.font, buf, [...features.filter((t) => /^[a-z0-9]{4}$/.test(t)).map((t) => new h.Feature(t, 1)), ...(st.kerning === 'none' ? [new h.Feature('kern', 0)] : [])]);
    const k = 1 / f.upem;
    return buf.getGlyphInfosAndPositions().map((g) => ({ gid: g.codepoint, cl: g.cluster, ax: (g.xAdvance ?? 0) * k, dx: (g.xOffset ?? 0) * k, dy: (g.yOffset ?? 0) * k }));
  };
  const glyphs = run(hf, pick.style, start, end), bad = new Set(glyphs.filter((g) => !g.gid).map((g) => g.cl));
  if (!bad.size) return { face: pick.style, glyphs };
  const cls = [...new Set(glyphs.map((g) => g.cl))].sort((a, b) => a - b), out = glyphs.filter((g) => !bad.has(g.cl));
  for (let q = 0; q < cls.length;) {
    if (!bad.has(cls[q])) { q++; continue; }
    let e = q, c = '';
    while (e < cls.length && bad.has(cls[e])) e++;
    const a = cls[q], b = e < cls.length ? cls[e] : end;
    for (const x of text.slice(a, b)) if (!covers(pick.font, x) && scriptOf(x.codePointAt(0) ?? 0) === script) { c = x; break; }
    const fb = c ? scriptFace(st, script, c, true) : null, ff = fb && fb.font !== pick.font ? hbFontOf(fb.font) : null;
    out.push(...(fb && ff ? run(ff, fb.style, a, b).map((g) => ({ ...g, face: fb.style })) : glyphs.filter((g) => g.cl >= a && g.cl < b)));
    q = e;
  }
  return { face: pick.style, glyphs: out };
}
function bidiLevels(text: string): BidiLevels | null {
  if (!bidiApi) { loadShaper(); return null; }
  const r = bidiApi.getEmbeddingLevels(text);
  return { levels: r.levels, paras: r.paragraphs };
}

export function installShaping(): void {
  setShaping({
    complex: shapeComplex,
    bidi: bidiLevels,
    mirror: (ch) => bidiApi?.getMirroredCharacter(ch) ?? null,
    vertical: (st, text, features) => {
      const font = fontNow(st);
      if (!font) return null;
      const gs = featureGlyphs(font, st, text, features), vs = single(font, 'vert', gs, undefined, CJK_SCRIPTS), upm = font.unitsPerEm || 1000;
      return vs.map((g, i) => { const vm = verticalMetrics(font, g.gid); return { gid: g.gid, chars: g.chars, adv: (font.glyphs.get(g.gid)?.advanceWidth ?? 0) / upm, vadv: vm.vadv, vorg: vm.vorg, sub: g.gid !== gs[i].gid }; });
    },
    metrics: (st) => {
      const font = fontNow(st);
      if (!font) return null;
      const upm = font.unitsPerEm || 1000, os2 = font.tables.os2 as { sCapHeight?: number; sxHeight?: number } | undefined;
      return { cap: os2?.sCapHeight ? os2.sCapHeight / upm : 0.7, x: os2?.sxHeight ? os2.sxHeight / upm : 0.5, ascender: (font.ascender || upm * 0.8) / upm };
    },
    shape: (st, text, features) => {
      const font = fontNow(st);
      if (!font) return null;
      const gs = featureGlyphs(font, st, text, features);
      const upm = font.unitsPerEm || 1000;
      const vary = hasAxes(st);
      return gs.map((g, i) => {
        let adv = vary ? variedGlyph(font, g.gid, st).adv : (font.glyphs.get(g.gid)?.advanceWidth ?? 0) / upm;
        const next = gs[i + 1];
        if (next && st.kerning === 'auto') { try { adv += font.getKerningValue(g.gid, next.gid) / upm; } catch { adv += 0; } }
        return { gid: g.gid, chars: g.chars, adv };
      });
    },
    outline: (st, gid) => {
      const font = fontNow(st);
      return font ? variedGlyph(font, gid, st).d : null;
    },
    has: (st, feature) => !!fontNow(st)?.tables.gsub?.features?.some((f) => f.tag === feature),
  });
}

const ALT_TAGS = ['aalt', 'salt', 'swsh', 'calt', 'titl', 'case', 'ornm', 'hist', 'nalt', 'smcp', 'c2sc', ...Array.from({ length: 20 }, (_, i) => `ss${String(i + 1).padStart(2, '0')}`), ...Array.from({ length: 30 }, (_, i) => `cv${String(i + 1).padStart(2, '0')}`)];
export async function glyphAlternates(family: string, style: string, ch: string): Promise<Array<{ gid: number; d: string; adv: number }>> {
  const font = await fontFor(family, style);
  if (!font || !ch) return [];
  const base = font.charToGlyph(ch).index, seen = new Set<number>([base]), out: number[] = [];
  const add = (g: number): void => { if (!seen.has(g) && font.glyphs.get(g)) { seen.add(g); out.push(g); } };
  for (const tag of ALT_TAGS) for (const script of ['latn', 'DFLT']) {
    try {
      for (const r of font.substitution.getAlternates(tag, script)) if (r.sub === base) r.by.forEach(add);
      for (const r of font.substitution.getSingle(tag, script)) if (r.sub === base) add(r.by);
    } catch { continue; }
  }
  const upm = font.unitsPerEm || 1000;
  return [base, ...out].map((gid) => { const g = font.glyphs.get(gid); return { gid, d: g ? g.getPath(0, 0.8 * 100, 100).toPathData(2) : '', adv: (g?.advanceWidth ?? upm) / upm }; });
}

export async function featuresOf(family: string, style: string): Promise<Set<string>> {
  const font = await fontFor(family, style);
  return new Set((font?.tables.gsub?.features ?? []).map((f) => f.tag));
}

export async function glyphList(family: string, style: string, limit = 2000): Promise<string[]> {
  const font = await fontFor(family, style);
  if (!font) return [];
  const out: string[] = [];
  for (let i = 0; i < Math.min(font.glyphs.length, limit); i++) {
    const g = font.glyphs.get(i);
    for (const u of g.unicodes ?? []) if (u > 31) out.push(String.fromCodePoint(u));
  }
  return [...new Set(out)];
}
