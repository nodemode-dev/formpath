import { makeLayer, newDoc, newId } from '@formai/vector/engine/doc';
import { apply, IDENTITY, mul, transformPath } from '@formai/vector/engine/geometry';
import { cmyk, fill, gray, rgb, solid, stroke as strokeItem, NONE, stop } from '@formai/vector/engine/paint';
import { cssFont, DEFAULT_CHAR, DEFAULT_PARA, layoutText } from '@formai/vector/engine/text';
import type { Anchor, BlendMode, Cap, CharStyle, Color, Doc, Gradient, GroupNode, ImageAsset, ImageNode, Join, LayerNode, Mat, MeshNode, Paint, PathData, PathNode, PatternDef, Pt, Rect, Span, SubPath, TextNode, VNode } from '@formai/vector/engine';
import { families, systemFonts } from './fonts';
import { api, type FontInfo as InstalledFont } from './api';
import { openCrypt, type CryptMethod, type CryptParams, type PdfCrypt } from './pdf-crypt';
import { gridMesh, latticeMesh, patchTriangles, rasterTriangles, readLattice, readPatches, readTriangles, type MeshSpec, type Patch, type RV } from './pdf-mesh';
import { tidyClip } from './stroke-clip';

export class PdfPasswordError extends Error {
  constructor(readonly wrong: boolean) { super(wrong ? 'the password is not right' : 'it needs a password'); }
}

class Name { constructor(readonly v: string) {} }
class Ref { constructor(readonly n: number, readonly g: number) {} }
class Op { constructor(readonly v: string) {} }
class Str { constructor(readonly b: Uint8Array) {} }
class Stream { num = 0; gen = 0; constructor(readonly dict: PDict, readonly raw: Uint8Array) {} }
type PDict = Map<string, Val>;
type Val = number | boolean | null | Name | Str | Ref | Op | Stream | PDict | Val[];

const WS = new Set([0, 9, 10, 12, 13, 32]);
const DELIM = new Set([40, 41, 60, 62, 91, 93, 123, 125, 47, 37]);
const ESC: Record<number, number> = { 110: 10, 114: 13, 116: 9, 98: 8, 102: 12, 40: 40, 41: 41, 92: 92 };

class Lexer {
  i: number;
  constructor(readonly s: Uint8Array, at = 0, private readonly refs = true) { this.i = at; }
  skip(): void {
    const s = this.s;
    while (this.i < s.length) {
      const c = s[this.i];
      if (WS.has(c)) { this.i++; continue; }
      if (c === 37) { while (this.i < s.length && s[this.i] !== 10 && s[this.i] !== 13) this.i++; continue; }
      break;
    }
  }
  word(): string { const s = this.s, a = this.i; while (this.i < s.length && !WS.has(s[this.i]) && !DELIM.has(s[this.i])) this.i++; return latin(s.subarray(a, this.i)); }
  value(): Val | undefined {
    this.skip();
    const s = this.s;
    if (this.i >= s.length) return undefined;
    const c = s[this.i];
    if (c === 47) { this.i++; return new Name(this.word().replace(/#([0-9a-fA-F]{2})/g, (_, h: string) => String.fromCharCode(parseInt(h, 16)))); }
    if (c === 40) return this.literal();
    if (c === 60 && s[this.i + 1] === 60) {
      this.i += 2;
      const m: PDict = new Map();
      for (;;) {
        this.skip();
        if (this.i >= s.length) return m;
        if (s[this.i] === 62 && s[this.i + 1] === 62) { this.i += 2; return m; }
        const k = this.value();
        if (k === undefined) return m;
        if (k instanceof Name) m.set(k.v, this.value() ?? null);
      }
    }
    if (c === 60) {
      this.i++;
      const a = this.i;
      while (this.i < s.length && s[this.i] !== 62) this.i++;
      const hex = latin(s.subarray(a, this.i)).replace(/[^0-9a-fA-F]/g, ''), h = hex.length % 2 ? `${hex}0` : hex, out = new Uint8Array(h.length / 2);
      this.i++;
      for (let k = 0; k < out.length; k++) out[k] = parseInt(h.slice(k * 2, k * 2 + 2), 16);
      return new Str(out);
    }
    if (c === 91) {
      this.i++;
      const arr: Val[] = [];
      for (;;) { this.skip(); if (this.i >= s.length) return arr; if (s[this.i] === 93) { this.i++; return arr; } const v = this.value(); if (v === undefined) return arr; arr.push(v); }
    }
    if (DELIM.has(c)) { this.i++; return new Op(String.fromCharCode(c)); }
    const w = this.word();
    if (/^[+-]?(\d+\.?\d*|\.\d+)$/.test(w)) {
      if (this.refs && /^\d+$/.test(w)) {
        const save = this.i;
        this.skip();
        const g = this.word();
        if (/^\d+$/.test(g)) { this.skip(); if (this.word() === 'R') return new Ref(Number(w), Number(g)); }
        this.i = save;
      }
      return Number(w);
    }
    if (w === 'true') return true;
    if (w === 'false') return false;
    if (w === 'null') return null;
    return new Op(w);
  }
  literal(): Str {
    const s = this.s, out: number[] = [];
    let depth = 0;
    this.i++;
    while (this.i < s.length) {
      const c = s[this.i++];
      if (c === 92) {
        const d = s[this.i++];
        if (ESC[d] !== undefined) out.push(ESC[d]);
        else if (d >= 48 && d <= 55) { let v = d - 48; for (let k = 0; k < 2 && s[this.i] >= 48 && s[this.i] <= 55; k++) v = v * 8 + s[this.i++] - 48; out.push(v & 255); }
        else if (d === 13) { if (s[this.i] === 10) this.i++; }
        else if (d !== 10) out.push(d);
        continue;
      }
      if (c === 40) depth++;
      if (c === 41) { if (depth === 0) break; depth--; }
      out.push(c);
    }
    return new Str(Uint8Array.from(out));
  }
}

function latin(b: Uint8Array): string { let s = ''; for (let i = 0; i < b.length; i += 0x8000) s += String.fromCharCode(...b.subarray(i, i + 0x8000)); return s; }
const num = (v: Val | undefined, d = 0): number => (typeof v === 'number' ? v : d);
const nameOf = (v: Val | undefined): string => (v instanceof Name ? v.v : '');
const mat6 = (a: number[]): Mat | null => (a.length === 6 ? [a[0], a[1], a[2], a[3], a[4], a[5]] : null);
const corner = (p: { x: number; y: number }): Anchor => ({ x: p.x, y: p.y, ix: p.x, iy: p.y, ox: p.x, oy: p.y });

async function inflate(data: Uint8Array): Promise<Uint8Array> {
  for (const fmt of ['deflate', 'deflate-raw'] as const) {
    const ds = new DecompressionStream(fmt), w = ds.writable.getWriter();
    void w.write(data as unknown as BufferSource).catch(() => undefined);
    void w.close().catch(() => undefined);
    const r = ds.readable.getReader(), parts: Uint8Array[] = [];
    let total = 0;
    for (;;) { let res: ReadableStreamReadResult<Uint8Array>; try { res = await r.read(); } catch { break; } if (res.done) break; parts.push(res.value); total += res.value.length; }
    if (!total) continue;
    const out = new Uint8Array(total);
    let o = 0;
    for (const p of parts) { out.set(p, o); o += p.length; }
    return out;
  }
  throw new Error('a compressed stream could not be read');
}

function unpredict(data: Uint8Array, parms: PDict | null): Uint8Array {
  if (num(parms?.get('Predictor'), 1) < 10) return data;
  const colors = num(parms?.get('Colors'), 1), bpc = num(parms?.get('BitsPerComponent'), 8), cols = num(parms?.get('Columns'), 1);
  const bpp = Math.max(1, Math.ceil((colors * bpc) / 8)), row = Math.ceil((colors * bpc * cols) / 8), rows = Math.floor(data.length / (row + 1));
  const out = new Uint8Array(rows * row);
  for (let r = 0; r < rows; r++) {
    const t = data[r * (row + 1)], src = r * (row + 1) + 1, line = r * row, prev = (r - 1) * row;
    for (let k = 0; k < row; k++) {
      const x = data[src + k], a = k >= bpp ? out[line + k - bpp] : 0, b = r ? out[prev + k] : 0, c = r && k >= bpp ? out[prev + k - bpp] : 0;
      let v = x;
      if (t === 1) v = x + a; else if (t === 2) v = x + b; else if (t === 3) v = x + ((a + b) >> 1);
      else if (t === 4) { const p = a + b - c, pa = Math.abs(p - a), pb = Math.abs(p - b), pc = Math.abs(p - c); v = x + (pa <= pb && pa <= pc ? a : pb <= pc ? b : c); }
      out[line + k] = v & 255;
    }
  }
  return out;
}

function ascii85(d: Uint8Array): Uint8Array {
  const out: number[] = [];
  let tuple = 0, n = 0;
  for (let i = 0; i < d.length; i++) {
    const c = d[i];
    if (c === 126) break;
    if (WS.has(c)) continue;
    if (c === 122 && n === 0) { out.push(0, 0, 0, 0); continue; }
    tuple = tuple * 85 + (c - 33); n++;
    if (n === 5) { out.push((tuple >>> 24) & 255, (tuple >>> 16) & 255, (tuple >>> 8) & 255, tuple & 255); tuple = 0; n = 0; }
  }
  if (n > 1) { for (let k = n; k < 5; k++) tuple = tuple * 85 + 84; out.push(...[(tuple >>> 24) & 255, (tuple >>> 16) & 255, (tuple >>> 8) & 255, tuple & 255].slice(0, n - 1)); }
  return Uint8Array.from(out);
}

class PdfFile {
  private readonly offsets = new Map<number, number>();
  private readonly cache = new Map<number, Val>();
  private readonly packed = new Map<number, Val>();
  private readonly gens = new Map<number, number>();
  private crypt: PdfCrypt | null = null;
  private encryptObj = -1;
  readonly trailer: PDict = new Map();
  readonly text: string;

  constructor(readonly bytes: Uint8Array) {
    this.text = latin(bytes);
    const re = /(\d+)\s+(\d+)\s+obj\b/g;
    let m: RegExpExecArray | null;
    while ((m = re.exec(this.text))) { this.offsets.set(Number(m[1]), m.index + m[0].length); this.gens.set(Number(m[1]), Number(m[2])); }
    for (let at = this.text.lastIndexOf('trailer'); at >= 0; at = this.text.lastIndexOf('trailer', at - 1)) {
      const v = new Lexer(bytes, at + 7).value();
      if (v instanceof Map) { for (const [k, x] of v) if (!this.trailer.has(k)) this.trailer.set(k, x); if (this.trailer.has('Root')) break; }
    }
  }

  async init(password?: string): Promise<void> {
    const keys = [...this.offsets.keys()];
    for (const n of keys) {
      const o = this.raw(n);
      if (o instanceof Stream && nameOf(o.dict.get('Type')) === 'XRef') for (const k of ['Root', 'Encrypt', 'ID']) if (!this.trailer.has(k) && o.dict.has(k)) this.trailer.set(k, o.dict.get(k) as Val);
    }
    if (this.trailer.has('Encrypt')) await this.unlock(password);
    for (const n of keys) {
      const o = this.raw(n);
      if (!(o instanceof Stream)) continue;
      if (nameOf(o.dict.get('Type')) !== 'ObjStm') continue;
      try {
        const data = await this.decode(o), count = num(o.dict.get('N')), first = num(o.dict.get('First')), lx = new Lexer(data, 0, false), pairs: number[] = [];
        for (let k = 0; k < count * 2; k++) pairs.push(num(lx.value()));
        for (let k = 0; k < count; k++) if (!this.offsets.has(pairs[k * 2])) this.packed.set(pairs[k * 2], new Lexer(data, first + pairs[k * 2 + 1]).value() ?? null);
      } catch { continue; }
    }
  }

  private async unlock(password: string | undefined): Promise<void> {
    const ev = this.trailer.get('Encrypt'), enc = this.dict(ev);
    if (ev instanceof Ref) this.encryptObj = ev.n;
    if (!enc) throw new Error('its encryption could not be read');
    const filter = nameOf(enc.get('Filter'));
    if (filter && filter !== 'Standard') throw new Error(`it uses the ${filter} security handler`);
    const v = this.n(enc.get('V')), r = this.n(enc.get('R'), 2), bytes = (x: Val | undefined): Uint8Array => { const s = this.get(x); return s instanceof Str ? s.b : new Uint8Array(); };
    const cf = this.dict(enc.get('CF')), method = (name: string): CryptMethod => {
      if (v < 4) return 'V2';
      const m = nameOf(this.get(this.dict(cf?.get(name))?.get('CFM')));
      return name === 'Identity' || !name ? 'None' : m === 'AESV2' || m === 'AESV3' || m === 'V2' ? m : 'None';
    };
    const ids = this.arr(this.trailer.get('ID')), idv = this.get(ids[0]);
    const params: CryptParams = {
      v, r, length: v === 1 ? 40 : v === 4 ? 128 : v >= 5 ? 256 : this.n(enc.get('Length'), 40), o: bytes(enc.get('O')), u: bytes(enc.get('U')), oe: bytes(enc.get('OE')), ue: bytes(enc.get('UE')), p: this.n(enc.get('P')),
      id: idv instanceof Str ? idv.b : new Uint8Array(), encryptMetadata: this.get(enc.get('EncryptMetadata')) !== false, stm: method(nameOf(this.get(enc.get('StmF'))) || 'Identity'), str: method(nameOf(this.get(enc.get('StrF'))) || 'Identity'),
    };
    const c = await openCrypt(params, password ?? '');
    if (!c) throw new PdfPasswordError(!!password);
    this.crypt = c;
    for (const [n, val] of [...this.cache]) {
      if (n === this.encryptObj || (val instanceof Stream && nameOf(val.dict.get('Type')) === 'XRef')) continue;
      this.cache.set(n, await this.shield(n, val));
    }
  }

  private async shield(n: number, v: Val, depth = 0): Promise<Val> {
    const c = this.crypt;
    if (!c || depth > 24) return v;
    if (v instanceof Str) return new Str(await c.string(n, this.gens.get(n) ?? 0, v.b));
    if (Array.isArray(v)) { for (let i = 0; i < v.length; i++) v[i] = await this.shield(n, v[i], depth + 1); return v; }
    const d = v instanceof Map ? v : v instanceof Stream ? v.dict : null;
    if (d) for (const [k, x] of [...d]) d.set(k, await this.shield(n, x, depth + 1));
    return v;
  }

  private raw(n: number): Val {
    if (this.cache.has(n)) return this.cache.get(n) as Val;
    const at = this.offsets.get(n);
    if (at === undefined) return this.packed.get(n) ?? null;
    this.cache.set(n, null);
    const lx = new Lexer(this.bytes, at), v = lx.value() ?? null;
    let out: Val = v;
    if (v instanceof Map) {
      lx.skip();
      if (latin(this.bytes.subarray(lx.i, lx.i + 6)) === 'stream') {
        let p = lx.i + 6;
        if (this.bytes[p] === 13) p++;
        if (this.bytes[p] === 10) p++;
        const lenV = v.get('Length'), len = lenV instanceof Ref ? num(this.raw(lenV.n), -1) : num(lenV, -1);
        let end = len >= 0 ? p + len : -1;
        if (end < 0 || !/^\s*endstream/.test(this.text.slice(end, end + 24))) {
          end = this.text.indexOf('endstream', p);
          if (end < 0) end = this.bytes.length;
          if (end > p && this.bytes[end - 1] === 10) end--;
          if (end > p && this.bytes[end - 1] === 13) end--;
        }
        const st = new Stream(v, this.bytes.subarray(p, Math.max(p, end)));
        st.num = n;
        st.gen = this.gens.get(n) ?? 0;
        out = st;
      }
    }
    this.cache.set(n, out);
    return out;
  }

  get(v: Val | undefined): Val { let x: Val = v ?? null; for (let k = 0; k < 16 && x instanceof Ref; k++) x = this.raw(x.n); return x; }
  dict(v: Val | undefined): PDict | null { const x = this.get(v); return x instanceof Map ? x : x instanceof Stream ? x.dict : null; }
  arr(v: Val | undefined): Val[] { const x = this.get(v); return Array.isArray(x) ? x : []; }
  nums(v: Val | undefined): number[] { return this.arr(v).map((x) => num(this.get(x))); }
  n(v: Val | undefined, d = 0): number { return num(this.get(v), d); }
  filters(s: Stream): string[] { const f = this.get(s.dict.get('Filter')); return (Array.isArray(f) ? f : f ? [f] : []).map((x) => nameOf(this.get(x))); }

  async decode(s: Stream): Promise<Uint8Array> {
    let data = s.raw;
    const fs = this.filters(s), pv = this.get(s.dict.get('DecodeParms')), ps = Array.isArray(pv) ? pv.map((x) => this.dict(x)) : [this.dict(pv)], type = nameOf(this.get(s.dict.get('Type')));
    if (this.crypt && !fs.includes('Crypt') && type !== 'XRef' && !(type === 'Metadata' && !this.crypt.encryptMetadata)) data = await this.crypt.stream(s.num, s.gen, data);
    for (let k = 0; k < fs.length; k++) {
      const f = fs[k];
      if (f === 'Crypt') continue;
      if (f === 'FlateDecode' || f === 'Fl') data = unpredict(await inflate(data), ps[k] ?? null);
      else if (f === 'ASCIIHexDecode' || f === 'AHx') { const t = latin(data).replace(/[^0-9a-fA-F]/g, ''), out = new Uint8Array(Math.floor(t.length / 2)); for (let i = 0; i < out.length; i++) out[i] = parseInt(t.slice(i * 2, i * 2 + 2), 16); data = out; }
      else if (f === 'ASCII85Decode' || f === 'A85') data = ascii85(data);
      else if (f === 'DCTDecode' || f === 'DCT') return data;
      else throw new Error(`the ${f} filter`);
    }
    return data;
  }
}

const strict = (b: Uint8Array, label: string): string | null => { try { return new TextDecoder(label, { fatal: true }).decode(b); } catch { return null; } };
const BYTE_CMAPS: Array<[RegExp, string]> = [[/^(B5pc|ETen-B5|ETenms-B5|HKscs-B5|HKdl[ab]-B5|HKgccs-B5|HKm\d+-B5)-/, 'big5'], [/^(GBK-EUC|GBKp-EUC|GBK2K|GB-EUC|GBpc-EUC)-/, 'gb18030'], [/^(90msp?-RKSJ|90pv-RKSJ|83pv-RKSJ|Add-RKSJ|Ext-RKSJ)-/, 'shift_jis'], [/^EUC-/, 'euc-jp'], [/^(KSCms-UHC|KSC-EUC|KSCpc-EUC)-/, 'euc-kr']];
const SEVEN_BIT_CMAPS: Array<[RegExp, string]> = [[/^(Ext-|Add-)?[HV]$/, 'euc-jp'], [/^GB-[HV]$/, 'gbk'], [/^KSC-[HV]$/, 'euc-kr']];
const ORDERINGS: Record<string, string> = { CNS1: 'big5', GB1: 'gbk', Japan1: 'shift_jis', Korea1: 'euc-kr' };
const BROKEN = /[�-￿]|[\ud800-\udbff](?![\udc00-\udfff])|(?:^|[^\ud800-\udbff])[\udc00-\udfff]/;
interface FontProgram { data: Stream; kind: 'gid' | 'cid' | 'code'; enc: string; chars: Map<number, string>; map: Val | undefined; table: Uint8Array | null; key: string; whole: boolean; dead: boolean; upm: number; glyphs: Map<number, PathData> }
interface CidMap { space: number[][]; map: Map<number, number>; identity: boolean }
interface Piece { seen: string; gaps: Map<number, number>; spoken: boolean; style: CharStyle; xf: Mat; ink: number; end: number; opacity: number; blend: BlendMode; flat: boolean }
interface FontInfo { family: string; style: string; shown: string; vertical: boolean; dw2: [number, number]; w2: Map<number, number[]> | null; cmap: Stream | null; cids: CidMap | null; collection: string; std: Map<number, string> | null; own: boolean; named: Map<number, string>; program: FontProgram | null; widths: Map<number, number>; dw: number; two: boolean; direct: boolean; bytes: string; high: boolean; uni: Map<number, string> | null; enc: Map<number, string> | null; type3: { matrix: Mat; procs: PDict; res: PDict | null; names: Map<number, string> } | null }
interface GS {
  ctm: Mat; fill: Paint; stroke: Paint; fa: number; sa: number; lw: number; cap: Cap; join: Join; miter: number; dash: number[]; phase: number; blend: BlendMode;
  fcs: Val[]; scs: Val[]; target: VNode[]; sm: { g: GroupNode; outer: VNode[] } | null; font: FontInfo | null; size: number; tc: number; tw: number; th: number; tl: number; rise: number; tr: number;
}

const BM: Record<string, BlendMode> = { Normal: 'normal', Multiply: 'multiply', Screen: 'screen', Overlay: 'overlay', Darken: 'darken', Lighten: 'lighten', ColorDodge: 'color_dodge', ColorBurn: 'color_burn', HardLight: 'hard_light', SoftLight: 'soft_light', Difference: 'difference', Exclusion: 'exclusion', Hue: 'hue', Saturation: 'saturation', Color: 'color', Luminosity: 'luminosity' };
const CAPS: Cap[] = ['butt', 'round', 'square'];
const JOINS: Join[] = ['miter', 'round', 'bevel'];
const WIN: Record<number, string> = { 128: '€', 130: '‚', 131: 'ƒ', 132: '„', 133: '…', 134: '†', 135: '‡', 136: 'ˆ', 137: '‰', 138: 'Š', 139: '‹', 140: 'Œ', 142: 'Ž', 145: '‘', 146: '’', 147: '“', 148: '”', 149: '•', 150: '–', 151: '\u2014', 152: '˜', 153: '™', 154: 'š', 155: '›', 156: 'œ', 158: 'ž', 159: 'Ÿ' };
const GLYPH: Record<string, string> = { space: ' ', exclam: '!', quotedbl: '"', numbersign: '#', dollar: '$', percent: '%', ampersand: '&', quotesingle: "'", quoteright: '’', quoteleft: '‘', parenleft: '(', parenright: ')', asterisk: '*', plus: '+', comma: ',', hyphen: '-', minus: '−', period: '.', slash: '/', zero: '0', one: '1', two: '2', three: '3', four: '4', five: '5', six: '6', seven: '7', eight: '8', nine: '9', colon: ':', semicolon: ';', less: '<', equal: '=', greater: '>', question: '?', at: '@', bracketleft: '[', backslash: '\\', bracketright: ']', asciicircum: '^', underscore: '_', grave: '`', braceleft: '{', bar: '|', braceright: '}', asciitilde: '~', bullet: '•', endash: '–', emdash: '\u2014', quotedblleft: '“', quotedblright: '”', fi: 'fi', fl: 'fl', ff: 'ff', ffi: 'ffi', ffl: 'ffl', ellipsis: '…', copyright: '©', registered: '®', trademark: '™', degree: '°', dagger: '†', daggerdbl: '‡', section: '§', paragraph: '¶', periodcentered: '·', guillemotleft: '«', guillemotright: '»', nbspace: ' ' };

const MARKS: Record<string, number> = { grave: 0x300, acute: 0x301, circumflex: 0x302, tilde: 0x303, macron: 0x304, breve: 0x306, dotaccent: 0x307, dieresis: 0x308, ring: 0x30a, hungarumlaut: 0x30b, caron: 0x30c, cedilla: 0x327, ogonek: 0x328, commaaccent: 0x327 };
const LETTERS: Record<string, string> = { AE: 'Æ', ae: 'æ', OE: 'Œ', oe: 'œ', Oslash: 'Ø', oslash: 'ø', Lslash: 'Ł', lslash: 'ł', Eth: 'Ð', eth: 'ð', Thorn: 'Þ', thorn: 'þ', germandbls: 'ß', dotlessi: 'ı', Dcroat: 'Đ', dcroat: 'đ', exclamdown: '¡', questiondown: '¿', cent: '¢', sterling: '£', yen: '¥', Euro: '€', currency: '¤', florin: 'ƒ', multiply: '×', divide: '÷', plusminus: '±', mu: 'µ', ordfeminine: 'ª', ordmasculine: 'º', quotesinglbase: '‚', quotedblbase: '„', guilsinglleft: '‹', guilsinglright: '›', perthousand: '‰', fraction: '⁄', onequarter: '¼', onehalf: '½', threequarters: '¾', onesuperior: '¹', twosuperior: '²', threesuperior: '³', brokenbar: '¦', logicalnot: '¬', dieresis: '¨', acute: '´', cedilla: '¸', macron: '¯', circumflex: 'ˆ', tilde: '˜', caron: 'ˇ', breve: '˘', dotaccent: '˙', ring: '˚', ogonek: '˛', hungarumlaut: '˝', Scommaaccent: 'Ș', scommaaccent: 'ș', Tcommaaccent: 'Ţ', tcommaaccent: 'ţ' };

function glyphChar(name: string): string {
  if (GLYPH[name]) return GLYPH[name];
  if (/^[A-Za-z]$/.test(name)) return name;
  if (LETTERS[name]) return LETTERS[name];
  const u = /^uni([0-9A-Fa-f]{4})$/.exec(name) ?? /^u([0-9A-Fa-f]{4,6})$/.exec(name);
  if (u) { const cp = parseInt(u[1], 16); return cp < 32 || cp > 0x10ffff || (cp >= 0xd800 && cp <= 0xf8ff) || cp >= 0xf0000 ? '' : String.fromCodePoint(cp); }
  const m = /^([A-Za-z]|dotlessi)([a-z]+)$/.exec(name), mark = m ? MARKS[m[2]] : undefined;
  if (m && mark) { const made = ((m[1] === 'dotlessi' ? 'i' : m[1]) + String.fromCharCode(mark)).normalize('NFC'); if (made.length === 1) return made; }
  if (name.includes('_')) { const parts = name.split('.')[0].split('_').map(glyphChar); return parts.every(Boolean) ? parts.join('') : ''; }
  const base = name.split('.')[0];
  return base !== name ? glyphChar(base) : '';
}

let measure: OffscreenCanvasRenderingContext2D | null = null;
function emOf(css: string, ch: string): number {
  measure ??= new OffscreenCanvas(1, 1).getContext('2d');
  if (!measure) return ch === ' ' ? 0.25 : 0.5;
  measure.font = css;
  return measure.measureText(ch).width / 100;
}

function fitRun(n: TextNode, want: number, count: number): TextNode {
  const line = layoutText(n).lines[0];
  if (!line || count < 2 || want <= 0 || Math.abs(want - line.width) < want * 0.004) return n;
  const extra = (want - line.width) / count;
  return { ...n, spans: n.spans.map((s) => ({ ...s, style: { ...s.style, tracking: Math.round((s.style.tracking + (extra / s.style.size) * 1000) * 10) / 10 } })) };
}

const squash = (s: string): string => s.toLowerCase().replace(/[^a-z0-9]/g, '');
const FONT_ALIAS: Record<string, string> = { times: 'Times New Roman', timesroman: 'Times New Roman', courier: 'Courier New', helvetica: 'Helvetica', arial: 'Arial', symbol: 'Times New Roman' };
const MONO_FONT = /Mono|Courier|Cursor|Typewriter|Code|Consol|^CMTT/i, SERIF_FONT = /Roman|Times|Serif|Termes|Schola|Pagella|Bonum|Garamond|Georgia|Minion|Book|Palat|Caslon|Baskerville|^CM(?!SS)/i;

class FontNames {
  private readonly known = new Map<string, string>();
  private readonly postscript = new Map<string, { family: string; style: string }>();
  readonly substituted = new Map<string, string>();
  readonly outlined = new Set<string>();
  private readonly localized = new Map<string, { family: string; style: string }>();
  constructor(list: string[], installed: InstalledFont[]) {
    for (const f of list) if (!this.known.has(squash(f))) this.known.set(squash(f), f);
    for (const f of installed) if (f.postscript) this.postscript.set(squash(f.postscript), { family: f.family, style: f.style });
    for (const f of installed) for (const a of f.aliases ?? []) if (/[^\x00-\x7f]/.test(a) && !this.localized.has(a)) this.localized.set(a, { family: f.family, style: f.style });
  }

  resolve(name: string, charset?: string): { family: string; style: string; shown: string } {
    const bytes = /[\x80-\xff]/.test(name) ? Uint8Array.from(name, (c) => c.charCodeAt(0) & 255) : null, base = (bytes && (strict(bytes, 'utf-8') ?? (charset ? strict(bytes, charset) : null))) || name;
    const raw = base.replace(/^[A-Z]{6}\+/, ''), exact = this.postscript.get(squash(raw));
    if (exact) return { ...exact, shown: exact.family };
    const [famPart, stylePart = ''] = raw.split(/[-,]/);
    const s = `${stylePart} ${famPart}`;
    const weight = /Black|Heavy/i.test(s) ? 'Black' : /Semi ?bold|Demi/i.test(s) ? 'Semibold' : /Bold/i.test(s) ? 'Bold' : /Medium/i.test(s) ? 'Medium' : /Light/i.test(s) ? 'Light' : '';
    const italic = /Ital|Obli/i.test(s), style = weight && italic ? `${weight} Italic` : weight || (italic ? 'Italic' : 'Regular');
    const local = this.localized.get(raw) ?? this.localized.get(famPart);
    if (local) return { family: local.family, style: this.localized.has(raw) ? local.style : style, shown: local.family };
    const core = famPart.replace(/(PSMT|PS|MT)$/, '').replace(/(Bold|Italic|Oblique|Black|Light|Medium|Semibold|Regular)+$/i, '') || 'Helvetica';
    const key = squash(core), alias = FONT_ALIAS[key];
    const found = this.known.get(alias ? squash(alias) : key) ?? this.known.get(key.replace(/^lm/, 'latinmodern').replace(/\d+$/, '')) ?? this.known.get(key.replace(/\d+$/, ''));
    if (found) return { family: found, style, shown: found };
    const fallback = MONO_FONT.test(core) ? 'Courier New' : SERIF_FONT.test(core) ? 'Times New Roman' : 'Helvetica', shown = core.replace(/([a-z])([A-Z][a-z])/g, '$1 $2').replace(/([A-Z])([A-Z][a-z])/g, '$1 $2').replace(/([A-Za-z])(\d)/, '$1 $2');
    this.substituted.set(shown, fallback);
    return { family: fallback, style, shown };
  }
}

export interface PdfImport { doc: Doc; assets: Map<string, Blob>; pages: number; skipped: string[]; fonts: Array<[string, string]>; outlined: string[] }

export type PdfBox = 'media' | 'crop' | 'bleed' | 'trim' | 'art';
export class PdfSession { pdf: PdfFile | null = null; }
export interface PdfReadOpts { pages?: number[]; box?: PdfBox; session?: PdfSession }
export interface PdfPageInfo { index: number; boxes: Record<PdfBox, [number, number, number, number]>; rotate: number }
interface PageRec { page: PDict; res: PDict | null; box: number[]; boxes: Record<PdfBox, [number, number, number, number]>; rotate: number }

async function openPdf(data: ArrayBuffer, password: string | undefined, session: PdfSession | undefined): Promise<PdfFile> {
  if (session?.pdf) return session.pdf;
  const pdf = new PdfFile(new Uint8Array(data));
  await pdf.init(password);
  if (session) session.pdf = pdf;
  return pdf;
}

function pageRecords(pdf: PdfFile): PageRec[] {
  const catalog = pdf.dict(pdf.trailer.get('Root')) ?? findCatalog(pdf);
  if (!catalog) throw new Error('no page tree was found in it');
  const pages: PageRec[] = [];
  const quad = (v: number[]): [number, number, number, number] | null => (v.length === 4 ? [Math.min(v[0], v[2]), Math.min(v[1], v[3]), Math.max(v[0], v[2]), Math.max(v[1], v[3])] : null);
  const walk = (node: PDict | null, res: PDict | null, media: number[] | null, crop: number[] | null, rot: number, depth: number): void => {
    if (!node || depth > 32) return;
    const r = pdf.dict(node.get('Resources')) ?? res, cb = pdf.nums(node.get('CropBox')), mb = pdf.nums(node.get('MediaBox'));
    const m = mb.length === 4 ? mb : media, c = cb.length === 4 ? cb : crop, rt = node.has('Rotate') ? pdf.n(node.get('Rotate')) : rot;
    if (nameOf(node.get('Type')) === 'Page' || (!node.has('Kids') && node.has('Contents'))) {
      const media0 = quad(m ?? [0, 0, 612, 792]) as [number, number, number, number];
      const within = (b: [number, number, number, number]): [number, number, number, number] => { const o: [number, number, number, number] = [Math.max(b[0], media0[0]), Math.max(b[1], media0[1]), Math.min(b[2], media0[2]), Math.min(b[3], media0[3])]; return o[2] > o[0] && o[3] > o[1] ? o : media0; };
      const crop0 = within(quad(c ?? media0) ?? media0);
      const pick = (key: string): [number, number, number, number] => { const b = quad(pdf.nums(node.get(key))); return b ? within(b) : crop0; };
      pages.push({ page: node, res: r, box: c && quad(c) ? crop0 : media0, boxes: { media: media0, crop: crop0, bleed: pick('BleedBox'), trim: pick('TrimBox'), art: pick('ArtBox') }, rotate: ((rt % 360) + 360) % 360 });
      return;
    }
    for (const k of pdf.arr(node.get('Kids'))) walk(pdf.dict(k), r, m, c, rt, depth + 1);
  };
  walk(pdf.dict(catalog.get('Pages')), null, null, null, 0, 0);
  if (!pages.length) throw new Error('it has no pages');
  return pages;
}

export async function probePdf(data: ArrayBuffer, password?: string, session?: PdfSession): Promise<PdfPageInfo[]> {
  const pdf = await openPdf(data, password, session);
  return pageRecords(pdf).map((p, index) => ({ index, boxes: p.boxes, rotate: p.rotate }));
}

export interface AiPrivateBlocks { bytes: Uint8Array; blocks: number; pages: PdfPageInfo[] }

/** The Illustrator private data of a PDF compatible .ai: the page's /PieceInfo /Illustrator /Private blocks AIPrivateData1..K joined in numeric order. Null when the file carries none. */
export async function readAiPrivateBlocks(data: ArrayBuffer, password?: string, session?: PdfSession): Promise<AiPrivateBlocks | null> {
  const pdf = await openPdf(data, password, session), recs = pageRecords(pdf);
  const catalog = pdf.dict(pdf.trailer.get('Root')) ?? findCatalog(pdf);
  const holders = [...recs.map((r) => r.page), catalog];
  let priv: PDict | null = null;
  for (const h of holders) {
    const piece = h ? pdf.dict(h.get('PieceInfo')) : null, ill = piece ? pdf.dict(piece.get('Illustrator')) : null, p = ill ? pdf.dict(ill.get('Private')) : null;
    if (p) { priv = p; break; }
  }
  if (!priv) return null;
  const keys = [...priv.keys()].map((k) => /^AIPrivateData(\d+)$/.exec(k)).filter((m): m is RegExpExecArray => !!m).map((m) => Number(m[1])).sort((a, b) => a - b);
  if (!keys.length) return null;
  const want = pdf.n(priv.get('NumBlock'), keys.length), parts: Uint8Array[] = [];
  let total = 0;
  for (let i = 1; i <= Math.max(want, keys[keys.length - 1]); i++) {
    if (!keys.includes(i)) continue;
    const s = pdf.get(priv.get(`AIPrivateData${i}`));
    if (!(s instanceof Stream)) throw new Error(`private data block ${i} is not a stream`);
    const b = await pdf.decode(s);
    parts.push(b);
    total += b.length;
  }
  const bytes = new Uint8Array(total);
  let o = 0;
  for (const p of parts) { bytes.set(p, o); o += p.length; }
  return { bytes, blocks: parts.length, pages: recs.map((p, index) => ({ index, boxes: p.boxes, rotate: p.rotate })) };
}

export async function readPdfVector(data: ArrayBuffer, title: string, password?: string, opts: PdfReadOpts = {}): Promise<PdfImport> {
  const pdf = await openPdf(data, password, opts.session);
  const catalog = pdf.dict(pdf.trailer.get('Root')) ?? findCatalog(pdf);
  if (!catalog) throw new Error('no page tree was found in it');
  const pages = pageRecords(pdf);
  const doc = newDoc(612, 792, { title });
  doc.artboards = [];
  const layer = makeLayer('Layer 1', 0), assets = new Map<string, Blob>(), images: Record<string, ImageAsset> = {}, skipped = new Set<string>(), patterns: PatternDef[] = [];
  const ocgs = readOcgs(pdf, catalog), ordered: LayerNode[] = [], oneLayer = new Map<PDict, LayerNode>();
  const layerOf = (key: PDict | null): LayerNode => {
    let l = key ? oneLayer.get(key) : layer;
    if (!l && key) {
      const o = ocgs.get(key) as OcgInfo;
      l = makeLayer(o.name, ordered.length);
      if (o.hidden) l.hidden = true;
      if (!o.printable) l.printable = false;
      oneLayer.set(key, l);
    }
    if (l && !ordered.includes(l)) ordered.push(l);
    return l as LayerNode;
  };
  const installed = await systemFonts().catch((): InstalledFont[] => []);
  const names = new FontNames(families(), installed);
  if (pages.length > 200 && !opts.pages) skipped.add(`pages 201 to ${pages.length}`);
  let x0 = 0;
  const chosen = opts.pages ? [...new Set(opts.pages)].filter((i) => i >= 0 && i < pages.length).sort((a, b) => a - b).slice(0, 200) : [...pages.keys()].slice(0, 200);
  for (const pi of chosen) {
    const pg = pages[pi];
    const [bx0, by0, bx1, by1] = opts.box ? pg.boxes[opts.box] : pg.box, w = Math.abs(bx1 - bx0), h = Math.abs(by1 - by0), left = Math.min(bx0, bx1), top = Math.max(by0, by1);
    const rot = pg.rotate, side = rot === 90 || rot === 270;
    const aw = side ? h : w, ah = side ? w : h;
    const flip: Mat = [1, 0, 0, -1, -left, top], R: Mat = rot === 90 ? [0, 1, -1, 0, h, 0] : rot === 180 ? [-1, 0, 0, -1, w, h] : rot === 270 ? [0, -1, 1, 0, 0, w] : IDENTITY;
    const P = mul([1, 0, 0, 1, x0, 0], mul(R, flip)), sheet: Rect = { x: x0, y: 0, w: aw, h: ah };
    doc.artboards.push({ id: newId('a'), name: `Page ${pi + 1}`, x: x0, y: 0, w: aw, h: ah, bg: null });
    const group: GroupNode = { id: newId('g'), kind: 'group', clip: false, children: [], opacity: 1, blend: 'normal', ap: { items: [], effects: [] }, name: `Page ${pi + 1}` };
    const painter = new Painter(pdf, assets, images, skipped, names);
    painter.ocgs = ocgs;
    try { await painter.run(await contentsOf(pdf, pg.page), pg.res, P, group.children, 0); } catch (err) { skipped.add(err instanceof Error ? err.message : String(err)); }
    painter.finish();
    patterns.push(...painter.patterns);
    if (painter.ocGroups.size) {
      const byLayer = new Map<LayerNode, VNode[]>();
      for (const part of splitLayers(group.children, painter.ocGroups)) {
        const l = layerOf(part.key);
        byLayer.set(l, [...(byLayer.get(l) ?? []), part.node]);
      }
      for (const [l, nodes] of byLayer) { const kids = prune(nodes, doc, sheet); if (kids.length) l.children.push({ ...group, id: newId('g'), children: kids }); }
    } else {
      group.children = prune(group.children, doc, sheet);
      if (group.children.length) { layerOf(null); layer.children.push(group); }
    }
    x0 += aw + 40;
  }
  doc.layers = ordered.length ? ordered : [layer];
  doc.images = images;
  doc.patterns = patterns;
  return { doc, assets, pages: pages.length, skipped: [...skipped], fonts: [...names.substituted], outlined: [...names.outlined] };
}

function prune(list: VNode[], doc: Doc, page: Rect): VNode[] {
  const out: VNode[] = [];
  for (const n of list) {
    if (n.kind !== 'group') { out.push(n); continue; }
    const kids = prune(n.children, doc, page);
    if (!kids.length || (n.clip && kids.length < 2)) continue;
    out.push(n.clip ? tidyClip({ ...n, children: kids }, doc, page) : { ...n, children: kids });
  }
  return out;
}

interface OcgInfo { name: string; hidden: boolean; printable: boolean }

const pdfText = (s: Uint8Array): string => {
  if (s.length >= 2 && s[0] === 0xfe && s[1] === 0xff) return new TextDecoder('utf-16be').decode(s.subarray(2));
  if (s.length >= 2 && s[0] === 0xff && s[1] === 0xfe) return new TextDecoder('utf-16le').decode(s.subarray(2));
  if (s.length >= 3 && s[0] === 0xef && s[1] === 0xbb && s[2] === 0xbf) return new TextDecoder().decode(s.subarray(3));
  return strict(s, 'utf-8') ?? new TextDecoder('latin1').decode(s);
};

/** The optional content groups of the catalog with their names, whether the default configuration turns them off (BaseState, ON and OFF lists) and whether their Print usage is off. */
function readOcgs(pdf: PdfFile, catalog: PDict): Map<PDict, OcgInfo> {
  const out = new Map<PDict, OcgInfo>(), props = pdf.dict(catalog.get('OCProperties'));
  if (!props) return out;
  const d = pdf.dict(props.get('D')), baseOff = nameOf(pdf.get(d?.get('BaseState'))) === 'OFF';
  const list = (v: Val | undefined): Set<PDict> => new Set(pdf.arr(v).map((x) => pdf.dict(x)).filter((x): x is PDict => !!x));
  const on = list(d?.get('ON')), off = list(d?.get('OFF'));
  for (const ref of pdf.arr(props.get('OCGs'))) {
    const g = pdf.dict(ref);
    if (!g) continue;
    const nm = pdf.get(g.get('Name')), usage = pdf.dict(g.get('Usage')), print = pdf.dict(usage?.get('Print'));
    const hidden = off.has(g) || (baseOff && !on.has(g));
    out.set(g, { name: nm instanceof Str ? pdfText(nm.b) || 'Layer' : 'Layer', hidden, printable: hidden || nameOf(pdf.get(print?.get('PrintState'))) !== 'OFF' });
  }
  return out;
}

const hasTag = (n: VNode, tags: Map<VNode, PDict>): boolean => n.kind === 'group' && (tags.has(n) || (n.clip && n.children.slice(0, -1).some((c) => hasTag(c, tags))));

/** Cuts the page's top-level content into runs by optional content group, in painting order. Content inside a clip group (the bleed clip of printer's marks) keeps its clip around each piece. */
function splitLayers(list: VNode[], tags: Map<VNode, PDict>, chain: GroupNode[] = []): Array<{ key: PDict | null; node: VNode }> {
  const wrap = (n: VNode): VNode => chain.reduceRight<VNode>((inner, a) => ({ ...a, id: newId('g'), children: [inner, freshIds(a.children[a.children.length - 1])] }), n);
  const out: Array<{ key: PDict | null; node: VNode }> = [];
  for (const n of list) {
    const key = tags.get(n) ?? null;
    if (key && n.kind === 'group') { for (const c of n.children) out.push({ key, node: wrap(c) }); continue; }
    if (n.kind === 'group' && n.clip && hasTag(n, tags)) { out.push(...splitLayers(n.children.slice(0, -1), tags, [...chain, n])); continue; }
    out.push({ key: null, node: wrap(n) });
  }
  return out;
}

function freshIds(n: VNode): VNode {
  const c = { ...n, id: newId(n.kind === 'group' ? 'g' : n.kind === 'image' ? 'im' : n.kind === 'mesh' ? 'm' : 'p') } as VNode;
  if ('children' in c && Array.isArray(c.children)) (c as GroupNode).children = c.children.map(freshIds);
  return c;
}

function whiten(n: VNode): void {
  const white = solid(rgb(255, 255, 255));
  n.ap = { ...n.ap, items: n.ap.items.map((it) => (it.paint.type === 'none' ? it : { ...it, paint: white })) };
  if (n.kind === 'text') n.spans = n.spans.map((s) => ({ ...s, style: { ...s.style, fill: s.style.fill.type === 'none' ? s.style.fill : white, stroke: s.style.stroke.type === 'none' ? s.style.stroke : white } }));
  if ('children' in n && Array.isArray(n.children)) n.children.forEach(whiten);
}

function findCatalog(pdf: PdfFile): PDict | null {
  const m = /(\d+)\s+\d+\s+obj\s*<<[^>]*\/Type\s*\/Catalog/.exec(pdf.text);
  return m ? pdf.dict(new Ref(Number(m[1]), 0)) : null;
}

async function contentsOf(pdf: PdfFile, page: PDict): Promise<Uint8Array> {
  const c = pdf.get(page.get('Contents')), list = Array.isArray(c) ? c.map((x) => pdf.get(x)) : [c];
  const parts: Uint8Array[] = [];
  for (const s of list) if (s instanceof Stream) { try { parts.push(await pdf.decode(s)); } catch { continue; } }
  const out = new Uint8Array(parts.reduce((a, p) => a + p.length + 1, 0));
  let o = 0;
  for (const p of parts) { out.set(p, o); o += p.length; out[o++] = 10; }
  return out;
}

class Painter {
  private readonly clips: Array<{ g: GroupNode; clip: PathNode }> = [];
  ocgs = new Map<PDict, OcgInfo>();
  readonly ocGroups = new Map<VNode, PDict>();
  private readonly fonts = new Map<PDict, FontInfo>();
  private actual: { t: string; used: boolean } | null = null;
  readonly patterns: PatternDef[] = [];
  private readonly meshOf = new WeakMap<Paint, VNode[]>();
  private readonly tiles = new Map<string, string>();
  private readonly meshCache = new Map<PDict, Map<string, VNode[]>>();
  private readonly building = new Set<PDict>();

  constructor(private readonly pdf: PdfFile, private readonly assets: Map<string, Blob>, private readonly images: Record<string, ImageAsset>, private readonly skipped: Set<string>, private readonly names: FontNames) {}

  finish(): void { for (const c of this.clips) c.g.children.push(c.clip); }

  private async softMask(sm: PDict, ctm: Mat, res: PDict | null, depth: number): Promise<GroupNode | null> {
    const pdf = this.pdf, xo = pdf.get(sm.get('G'));
    if (!(xo instanceof Stream)) return null;
    const alpha = nameOf(pdf.get(sm.get('S'))) === 'Alpha', m = mul(ctm, mat6(pdf.nums(xo.dict.get('Matrix'))) ?? IDENTITY), bb = pdf.nums(xo.dict.get('BBox')), kids: VNode[] = [];
    const rect = (pts: Array<{ x: number; y: number }>, color: Paint | null): PathNode => ({ id: newId('p'), kind: 'path', d: [{ closed: true, pts: pts.map(corner) }], rule: 'nonzero', opacity: 1, blend: 'normal', ap: { items: color ? [fill(color)] : [], effects: [] } });
    try { await this.run(await pdf.decode(xo), pdf.dict(xo.dict.get('Resources')) ?? res, m, kids, depth + 1); } catch (err) { this.skipped.add(err instanceof Error ? err.message : String(err)); }
    let body: VNode[] = kids;
    if (bb.length === 4) body = [{ id: newId('g'), kind: 'group', clip: true, children: [...kids, rect([apply(m, bb[0], bb[1]), apply(m, bb[2], bb[1]), apply(m, bb[2], bb[3]), apply(m, bb[0], bb[3])], null)], opacity: 1, blend: 'normal', ap: { items: [], effects: [] } }];
    if (alpha) body.forEach(whiten);
    else {
      const bc = pdf.nums(sm.get('BC')), csv = pdf.get(pdf.dict(xo.dict.get('Group'))?.get('CS'));
      const cs = Array.isArray(csv) ? csv.map((y) => pdf.get(y)) : csv instanceof Name ? this.space(csv, res) : [new Name(bc.length === 4 ? 'DeviceCMYK' : bc.length === 3 ? 'DeviceRGB' : 'DeviceGray')];
      const col = bc.length ? this.toColor(cs, bc) : null;
      if (col) { const [r, g, b] = toRgbLocal(col); if (0.3 * r + 0.59 * g + 0.11 * b > 1) body = [rect([{ x: -2e4, y: -2e4 }, { x: 2e4, y: -2e4 }, { x: 2e4, y: 2e4 }, { x: -2e4, y: 2e4 }], solid(col)), ...body]; }
    }
    let invert = false;
    const tr = pdf.get(sm.get('TR')), fd = tr instanceof Name ? null : pdf.dict(tr), lo = fd ? evalFn(pdf, fd, [0]) : null, hi = fd ? evalFn(pdf, fd, [1]) : null;
    if (lo && hi) {
      if (lo[0] > 0.5 && hi[0] < 0.5) invert = true;
      else if (Math.abs(lo[0]) > 0.05 || Math.abs(hi[0] - 1) > 0.05) this.skipped.add('soft mask transfer curves');
    }
    const art: GroupNode = { id: newId('g'), kind: 'group', clip: false, children: body, opacity: 1, blend: 'normal', ap: { items: [], effects: [] } };
    return { id: newId('g'), kind: 'group', clip: false, children: [], opacity: 1, blend: 'normal', ap: { items: [], effects: [] }, mask: { art, clip: false, invert, disabled: false, linked: true } };
  }

  async run(content: Uint8Array, res: PDict | null, base: Mat, target: VNode[], depth: number, inherit?: Partial<GS>): Promise<void> {
    if (depth > 12) return;
    const pdf = this.pdf, lx = new Lexer(content, 0, false);
    await this.prepareFonts(res);
    let gs: GS = { ctm: base, fill: solid(gray(100)), stroke: solid(gray(100)), fa: 1, sa: 1, lw: 1, cap: 'butt', join: 'miter', miter: 10, dash: [], phase: 0, blend: 'normal', fcs: [new Name('DeviceGray')], scs: [new Name('DeviceGray')], sm: null, font: null, size: 12, tc: 0, tw: 0, th: 1, tl: 0, rise: 0, tr: 0, ...inherit, target };
    const stack: GS[] = [], marks: Array<VNode[] | null> = [], said: Array<{ t: string; used: boolean } | null> = [];
    let path: SubPath[] = [], cur: Anchor[] | null = null, clip: 'nonzero' | 'evenodd' | null = null, tm: Mat = IDENTITY, tlm: Mat = IDENTITY;
    const ops: Val[] = [];
    const P = (x: number, y: number): { x: number; y: number } => apply(gs.ctm, x, y);
    const flush = (closed: boolean): void => { if (cur && cur.length) path.push({ closed, pts: cur }); cur = null; };
    const scale = (): number => Math.sqrt(Math.abs(gs.ctm[0] * gs.ctm[3] - gs.ctm[1] * gs.ctm[2])) || 1;
    const paint = (doFill: boolean, doStroke: boolean, rule: 'nonzero' | 'evenodd'): void => {
      flush(false);
      const d: PathData = path;
      if (d.length && (doFill || doStroke)) {
        const items = [], mesh = doFill ? this.meshOf.get(gs.fill) : undefined;
        if (mesh) gs.target.push({ id: newId('g'), kind: 'group', clip: true, children: [...mesh.map(freshIds), { id: newId('p'), kind: 'path', d, rule, opacity: 1, blend: 'normal', ap: { items: [], effects: [] } } as PathNode], opacity: gs.fa, blend: gs.blend, ap: { items: [], effects: [] } } as GroupNode);
        if (doFill && !mesh && gs.fill.type !== 'none') items.push({ ...fill(gs.fill), opacity: gs.fa });
        if (doStroke && gs.stroke.type !== 'none') { const k = scale(); items.push({ ...strokeItem(gs.stroke, Math.max(0.05, gs.lw * k), { cap: gs.cap, join: gs.join, miter: gs.miter, dash: gs.dash.map((v) => v * k), dashOffset: gs.phase * k }), opacity: gs.sa }); }
        if (items.length) gs.target.push({ id: newId('p'), kind: 'path', d, rule, opacity: 1, blend: gs.blend, ap: { items, effects: [] } } as PathNode);
      }
      if (clip && d.length) {
        const c: PathNode = { id: newId('p'), kind: 'path', d, rule: clip, opacity: 1, blend: 'normal', ap: { items: [], effects: [] } };
        const g: GroupNode = { id: newId('g'), kind: 'group', clip: true, children: [], opacity: 1, blend: 'normal', ap: { items: [], effects: [] } };
        gs.target.push(g);
        this.clips.push({ g, clip: c });
        gs = { ...gs, target: g.children };
      }
      clip = null;
      path = [];
    };
    for (;;) {
      const v = lx.value();
      if (v === undefined) break;
      if (!(v instanceof Op)) { ops.push(v); continue; }
      const op = v.v, a = ops.splice(0), n = (k: number): number => num(a[k]);
      switch (op) {
        case 'q': stack.push(gs); gs = { ...gs }; break;
        case 'Q': if (stack.length) gs = stack.pop() as GS; break;
        case 'cm': gs = { ...gs, ctm: mul(gs.ctm, [n(0), n(1), n(2), n(3), n(4), n(5)]) }; break;
        case 'w': gs.lw = n(0); break;
        case 'J': gs.cap = CAPS[n(0)] ?? 'butt'; break;
        case 'j': gs.join = JOINS[n(0)] ?? 'miter'; break;
        case 'M': gs.miter = n(0); break;
        case 'd': gs.dash = (Array.isArray(a[0]) ? a[0] : []).map((x) => num(x)); gs.phase = n(1); break;
        case 'gs': {
          const eg = pdf.dict(pdf.dict(res?.get('ExtGState'))?.get(nameOf(a[0])));
          if (!eg) break;
          if (eg.has('ca')) gs.fa = pdf.n(eg.get('ca'), 1);
          if (eg.has('CA')) gs.sa = pdf.n(eg.get('CA'), 1);
          if (eg.has('LW')) gs.lw = pdf.n(eg.get('LW'), 1);
          const bm = pdf.get(eg.get('BM')), bmn = Array.isArray(bm) ? nameOf(pdf.get(bm[0])) : nameOf(bm);
          if (bmn) gs.blend = BM[bmn] ?? 'normal';
          if (eg.has('SMask')) {
            const sm = pdf.get(eg.get('SMask'));
            if (gs.sm && gs.target === gs.sm.g.children) gs.target = gs.sm.outer;
            gs.sm = null;
            if (sm instanceof Map) {
              const g = await this.softMask(sm, gs.ctm, res, depth);
              if (g) { gs.target.push(g); gs.sm = { g, outer: gs.target }; gs.target = g.children; }
            }
          }
          break;
        }
        case 'm': flush(false); cur = [corner(P(n(0), n(1)))]; break;
        case 'l': if (cur) cur.push(corner(P(n(0), n(1)))); else cur = [corner(P(n(0), n(1)))]; break;
        case 'c': case 'v': case 'y': {
          if (!cur || !cur.length) break;
          const last = cur[cur.length - 1];
          const e = op === 'c' ? P(n(4), n(5)) : P(n(2), n(3));
          const c1 = op === 'v' ? { x: last.x, y: last.y } : P(n(0), n(1));
          const c2 = op === 'c' ? P(n(2), n(3)) : op === 'v' ? P(n(0), n(1)) : e;
          last.ox = c1.x; last.oy = c1.y;
          cur.push({ x: e.x, y: e.y, ix: c2.x, iy: c2.y, ox: e.x, oy: e.y });
          break;
        }
        case 'h': {
          if (cur && cur.length > 2) { const first = cur[0], last = cur[cur.length - 1]; if (Math.abs(last.x - first.x) < 1e-6 && Math.abs(last.y - first.y) < 1e-6) { first.ix = last.ix; first.iy = last.iy; cur.pop(); } }
          flush(true);
          break;
        }
        case 're': { flush(false); const x = n(0), y = n(1), w = n(2), h = n(3); path.push({ closed: true, pts: [P(x, y), P(x + w, y), P(x + w, y + h), P(x, y + h)].map(corner) }); break; }
        case 'f': case 'F': paint(true, false, 'nonzero'); break;
        case 'f*': paint(true, false, 'evenodd'); break;
        case 'S': paint(false, true, 'nonzero'); break;
        case 's': flush(true); paint(false, true, 'nonzero'); break;
        case 'B': paint(true, true, 'nonzero'); break;
        case 'B*': paint(true, true, 'evenodd'); break;
        case 'b': flush(true); paint(true, true, 'nonzero'); break;
        case 'b*': flush(true); paint(true, true, 'evenodd'); break;
        case 'n': paint(false, false, 'nonzero'); break;
        case 'W': clip = 'nonzero'; break;
        case 'W*': clip = 'evenodd'; break;
        case 'g': gs.fcs = [new Name('DeviceGray')]; gs.fill = this.color(gs.fcs, [n(0)]); break;
        case 'G': gs.scs = [new Name('DeviceGray')]; gs.stroke = this.color(gs.scs, [n(0)]); break;
        case 'rg': gs.fcs = [new Name('DeviceRGB')]; gs.fill = this.color(gs.fcs, [n(0), n(1), n(2)]); break;
        case 'RG': gs.scs = [new Name('DeviceRGB')]; gs.stroke = this.color(gs.scs, [n(0), n(1), n(2)]); break;
        case 'k': gs.fcs = [new Name('DeviceCMYK')]; gs.fill = this.color(gs.fcs, [n(0), n(1), n(2), n(3)]); break;
        case 'K': gs.scs = [new Name('DeviceCMYK')]; gs.stroke = this.color(gs.scs, [n(0), n(1), n(2), n(3)]); break;
        case 'cs': gs.fcs = await this.unpackLut(this.space(a[0], res)); gs.fill = this.color(gs.fcs, this.initial(gs.fcs)); break;
        case 'CS': gs.scs = await this.unpackLut(this.space(a[0], res)); gs.stroke = this.color(gs.scs, this.initial(gs.scs)); break;
        case 'sc': case 'scn': gs.fill = a[a.length - 1] instanceof Name ? await this.pattern(nameOf(a[a.length - 1]), res, base, gs.fcs, a.filter((x): x is number => typeof x === 'number'), depth) : this.color(gs.fcs, a.filter((x): x is number => typeof x === 'number')); break;
        case 'SC': case 'SCN': gs.stroke = a[a.length - 1] instanceof Name ? await this.pattern(nameOf(a[a.length - 1]), res, base, gs.scs, a.filter((x): x is number => typeof x === 'number'), depth) : this.color(gs.scs, a.filter((x): x is number => typeof x === 'number')); break;
        case 'sh': {
          const sh = await this.shading(pdf.get(pdf.dict(res?.get('Shading'))?.get(nameOf(a[0]))), gs.ctm);
          if (sh && 'nodes' in sh) for (const k of sh.nodes) gs.target.push({ ...freshIds(k), opacity: gs.fa, blend: gs.blend } as VNode);
          else if (sh) gs.target.push({ id: newId('p'), kind: 'path', d: sh.d, rule: 'nonzero', opacity: 1, blend: gs.blend, ap: { items: [{ ...fill(sh.paint), opacity: gs.fa }], effects: [] } } as PathNode);
          break;
        }
        case 'Do': {
          const xo = pdf.get(pdf.dict(res?.get('XObject'))?.get(nameOf(a[0])));
          if (!(xo instanceof Stream)) break;
          const st = nameOf(xo.dict.get('Subtype'));
          if (st === 'Form') {
            const fm = mat6(pdf.nums(xo.dict.get('Matrix'))) ?? IDENTITY;
            const g: GroupNode = { id: newId('g'), kind: 'group', clip: false, children: [], opacity: 1, blend: gs.blend, ap: { items: [], effects: [] } };
            try { await this.run(await pdf.decode(xo), pdf.dict(xo.dict.get('Resources')) ?? res, mul(gs.ctm, fm), g.children, depth + 1, { fill: gs.fill, stroke: gs.stroke, fa: gs.fa, sa: gs.sa, fcs: gs.fcs, scs: gs.scs, lw: gs.lw }); } catch (err) { this.skipped.add(err instanceof Error ? err.message : String(err)); }
            if (g.children.length === 1 && gs.blend === 'normal') gs.target.push(g.children[0]); else if (g.children.length) gs.target.push(g);
          } else if (st === 'Image') { const img = await this.image(xo, gs.ctm); if (img) { img.opacity = gs.fa; img.blend = gs.blend; gs.target.push(img); } }
          break;
        }
        case 'BI': { let k = lx.i; while (k < content.length - 1 && !(content[k] === 69 && content[k + 1] === 73 && WS.has(content[k - 1]) && (k + 2 >= content.length || WS.has(content[k + 2])))) k++; lx.i = k + 2; this.skipped.add('inline images'); break; }
        case 'BDC': case 'BMC': {
          const od = op === 'BDC' && nameOf(a[0]) === 'OC' && a[1] instanceof Name ? pdf.dict(pdf.dict(res?.get('Properties'))?.get(a[1].v)) : null;
          const real = op === 'BDC' ? pdf.get((a[1] instanceof Name ? pdf.dict(pdf.dict(res?.get('Properties'))?.get(a[1].v)) : pdf.dict(a[1]))?.get('ActualText')) : null, t = real instanceof Str ? pdfText(real.b) : '';
          said.push(this.actual);
          if (real instanceof Str) this.actual = BROKEN.test(t) ? null : { t, used: false };
          if (od && this.ocgs.has(od)) {
            const g: GroupNode = { id: newId('g'), kind: 'group', clip: false, children: [], opacity: 1, blend: 'normal', ap: { items: [], effects: [] }, name: this.ocgs.get(od)?.name };
            this.ocGroups.set(g, od);
            gs.target.push(g);
            marks.push(gs.target);
            gs.target = g.children;
          } else marks.push(null);
          break;
        }
        case 'EMC': { const back = marks.pop(); if (back) gs.target = back; this.actual = said.pop() ?? null; break; }
        case 'BT': tm = IDENTITY; tlm = IDENTITY; break;
        case 'Tf': gs.font = this.font(pdf.dict(res?.get('Font'))?.get(nameOf(a[0])), res); gs.size = n(1); break;
        case 'Tc': gs.tc = n(0); break;
        case 'Tw': gs.tw = n(0); break;
        case 'Tz': gs.th = n(0) / 100; break;
        case 'TL': gs.tl = n(0); break;
        case 'Ts': gs.rise = n(0); break;
        case 'Tr': gs.tr = n(0); break;
        case 'Td': tlm = mul(tlm, [1, 0, 0, 1, n(0), n(1)]); tm = tlm; break;
        case 'TD': gs.tl = -n(1); tlm = mul(tlm, [1, 0, 0, 1, n(0), n(1)]); tm = tlm; break;
        case 'Tm': tlm = [n(0), n(1), n(2), n(3), n(4), n(5)]; tm = tlm; break;
        case 'T*': tlm = mul(tlm, [1, 0, 0, 1, 0, -gs.tl]); tm = tlm; break;
        case 'Tj': case "'": case '"': case 'TJ': {
          if (op === "'" || op === '"') { if (op === '"') { gs.tw = n(0); gs.tc = n(1); } tlm = mul(tlm, [1, 0, 0, 1, 0, -gs.tl]); tm = tlm; }
          tm = await this.show(op === 'TJ' ? (Array.isArray(a[0]) ? a[0] : []) : [a[a.length - 1]], gs, tm, depth);
          break;
        }
        default: break;
      }
    }
    this.close();
  }

  private async show(items: Val[], gs: GS, tm: Mat, depth: number): Promise<Mat> {
    const f = gs.font, size = gs.size;
    if (!f) return tm;
    const t3 = f.type3;
    let text = '', adv = 0, ink = 0, lost = 0;
    const start = tm, glyphs: Array<{ code: number; at: number }> = [], gaps = new Map<number, number>();
    const css = !t3 && !f.two && !f.widths.size ? cssFont({ ...DEFAULT_CHAR, font: f.family, style: f.style }, 100) : '';
    const odd = (c: number): boolean => { const nm = f.named.get(c); return nm !== undefined && nm !== '.notdef' && !f.enc?.has(c); };
    const simple = f.program?.kind === 'code' ? f.program : null;
    if (simple && !simple.whole && !simple.dead && gs.tr !== 3 && gs.tr !== 7 && items.some((it) => it instanceof Str && it.b.some((c) => f.uni?.get(c) === undefined && !f.enc?.has(c) && (f.own || odd(c))))) await this.outlines(simple, [0]);
    const own = simple?.whole ? simple : null;
    for (const it of items) {
      if (typeof it === 'number') { adv += (-it / 1000) * size * (f.vertical ? 1 : gs.th); if (-it / 1000 > 0.18 && text && !text.endsWith(' ')) { gaps.set(text.length, -it / 1000); text += ' '; } continue; }
      if (!(it instanceof Str)) continue;
      const b = it.b, whole = f.bytes ? strict(f.high ? b.map((x) => x | 0x80) : b, f.bytes) : null;
      if (whole !== null && !BROKEN.test(whole)) {
        for (const ch of whole) { const cp = ch.codePointAt(0) as number; text += ch; adv += ((cp < 0x100 || (cp >= 0xff61 && cp <= 0xff9f) ? 0.5 : 1) * size + gs.tc + (cp === 32 ? gs.tw : 0)) * gs.th; if (ch.trim()) ink = adv; }
        continue;
      }
      for (let i = 0, n = 1; i < b.length; i += n) {
        n = f.cids ? codeBytes(f.cids.space, b, i) : f.two ? 2 : 1;
        const code = n === 2 ? (b[i] << 8) | (b[i + 1] ?? 0) : b[i], id = f.cids ? f.cids.map.get(n * 0x10000 + code) ?? (f.cids.identity ? code : 0) : code;
        const named = f.uni ? f.uni.get(code) : f.std?.get(id), guess = code >= 32 && code < 127 ? String.fromCharCode(code) : WIN[code] ?? (code >= 160 ? String.fromCharCode(code) : ''), told = !!own && (f.own || odd(code)), drawn = told && !!own?.glyphs.get(code)?.length;
        const ch = named || f.enc?.get(code) || (named === '' ? '' : f.two ? (f.direct ? String.fromCharCode(code) : '') : told ? own?.chars.get(code) ?? (drawn ? '' : guess) : guess);
        if (!ch && (f.two || named === '' || drawn)) lost++;
        text += ch.length > 1 && rtl(ch) ? Array.from(ch).reverse().join('') : ch;
        if (t3 || f.program) glyphs.push({ code: id, at: adv });
        const w = t3 ? (f.widths.get(code) ?? 0) * t3.matrix[0] : css ? emOf(css, ch || ' ') : (f.widths.get(id) ?? f.dw) / 1000;
        adv += f.vertical ? ((f.w2?.get(id)?.[0] ?? f.dw2[1]) / 1000) * size + gs.tc : (w * size + gs.tc + (code === 32 && n === 1 ? gs.tw : 0)) * gs.th;
        if (ch.trim()) ink = adv;
      }
    }
    const next = mul(tm, f.vertical ? [1, 0, 0, 1, 0, adv] : [1, 0, 0, 1, adv, 0]);
    if (gs.tr === 3 || gs.tr === 7) return next;
    if (t3) {
      for (const g of glyphs) {
        const name = t3.names.get(g.code), proc = name ? this.pdf.get(t3.procs.get(name)) : null;
        if (!(proc instanceof Stream)) continue;
        const gm = mul(gs.ctm, mul(start, mul([size * gs.th, 0, 0, size, g.at, gs.rise], t3.matrix)));
        try { await this.run(await this.pdf.decode(proc), t3.res, gm, gs.target, depth + 1, { fill: gs.fill, stroke: gs.stroke, fa: gs.fa, sa: gs.sa, fcs: gs.fcs, scs: gs.scs }); } catch { continue; }
      }
      return next;
    }
    const act = this.actual;
    const spoken = !!act && lost > 0 && !!act.t.trim();
    if (act && spoken) { if (act.used) return next; act.used = true; text = act.t; ink = adv; lost = 0; gaps.clear(); }
    if (lost && (await this.shapes(f, glyphs, gs, start, size))) return next;
    if (lost) this.skipped.add(`characters of type in ${f.shown} that the file gives no Unicode value for`);
    if (!text) return next;
    const xf = mul(gs.ctm, mul(start, [gs.th, 0, 0, -1, 0, gs.rise]));
    const filled = gs.tr === 1 || gs.tr === 5 ? NONE : gs.fill, stroked = gs.tr === 1 || gs.tr === 2 || gs.tr === 5 || gs.tr === 6 ? gs.stroke : NONE;
    const k = Math.hypot(xf[2], xf[3]), unit = k > 1e-6 && Math.abs(k - 1) > 1e-6, by = unit ? k : 1;
    const style: CharStyle = { ...DEFAULT_CHAR, font: f.family, style: f.style, size: size * by, fill: filled, stroke: stroked, strokeWidth: stroked.type === 'none' ? 0 : gs.lw, tracking: gs.tc ? Math.round((gs.tc / Math.max(0.01, size)) * 1000) : 0 };
    this.place(gs.target, { seen: text, gaps, spoken, style, xf: unit ? [xf[0] / k, xf[1] / k, xf[2] / k, xf[3] / k, xf[4], xf[5]] : xf, ink: (ink / gs.th) * by, end: (adv / gs.th) * by, opacity: gs.fa, blend: gs.blend, flat: !f.vertical });
    return next;
  }

  private typeset(p: Piece): TextNode {
    const seen = p.seen.replace(/\s+$/, ''), turned = hasRtl(seen) && !p.spoken ? readingOrder(seen, p.gaps) : null;
    const body = turned ? turned.text : seen, space = emOf(cssFont(p.style, 100), ' '), spans: Span[] = [];
    let from = 0;
    for (const [at, em] of turned ? turned.gaps : p.gaps) {
      if (at >= body.length) break;
      if (at > from) spans.push({ text: body.slice(from, at), style: p.style });
      spans.push({ text: ' ', style: { ...p.style, tracking: Math.round((em - space) * 1000) } });
      from = at + 1;
    }
    if (from < body.length) spans.push({ text: body.slice(from), style: p.style });
    return fitRun({ id: newId('t'), kind: 'text', mode: 'point', xf: p.xf, opacity: p.opacity, blend: p.blend, ap: { items: [], effects: [] }, para: { ...DEFAULT_PARA }, spans }, p.ink, body.length);
  }

  private async outlines(p: FontProgram, need: number[]): Promise<boolean> {
    try {
      let got = await api.fontOutlines(p.key ? { key: p.key } : { bytes: await this.pdf.decode(p.data) }, p.kind, need, p.enc);
      if (got === 'gone') got = await api.fontOutlines({ bytes: await this.pdf.decode(p.data) }, p.kind, need, p.enc);
      if (!got || got === 'gone') { p.dead = true; return false; }
      p.key = got.key; p.upm = got.upm || 1000; p.whole = got.whole;
      for (const [id, cmds] of Object.entries(got.glyphs)) p.glyphs.set(Number(id), outlineOf(cmds));
      for (const [id, s] of Object.entries(got.chars ?? {})) p.chars.set(Number(id), s);
      for (const id of need) if (!p.glyphs.has(id)) p.glyphs.set(id, []);
      return true;
    } catch { p.dead = true; return false; }
  }

  private async shapes(f: FontInfo, glyphs: Array<{ code: number; at: number }>, gs: GS, start: Mat, size: number): Promise<boolean> {
    const p = f.program;
    if (!p || p.dead || f.cmap) return false;
    try {
      if (p.map instanceof Stream && !p.table) p.table = await this.pdf.decode(p.map);
      const table = p.table, idOf = (code: number): number => (table ? ((table[code * 2] ?? 0) << 8) | (table[code * 2 + 1] ?? 0) : code);
      const need = [...new Set(glyphs.map((g) => idOf(g.code)))].filter((id) => !p.glyphs.has(id));
      if (need.length && !p.whole && !(await this.outlines(p, need))) return false;
      const d: PathData = [], k = 1 / p.upm;
      for (const g of glyphs) {
        const shape = p.glyphs.get(idOf(g.code));
        if (!shape?.length) continue;
        const w0 = (f.widths.get(g.code) ?? f.dw) / 1000, up = f.w2?.get(g.code);
        d.push(...transformPath(shape, mul(gs.ctm, mul(start, f.vertical ? [size * gs.th * k, 0, 0, size * k, -(up ? up[1] / 1000 : w0 / 2) * size * gs.th, g.at - ((up ? up[2] : f.dw2[0]) / 1000) * size + gs.rise] : [size * gs.th * k, 0, 0, size * k, g.at, gs.rise]))));
      }
      const filled = gs.tr === 1 || gs.tr === 5 ? NONE : gs.fill, stroked = gs.tr === 1 || gs.tr === 2 || gs.tr === 5 || gs.tr === 6 ? gs.stroke : NONE, s = Math.sqrt(Math.abs(gs.ctm[0] * gs.ctm[3] - gs.ctm[1] * gs.ctm[2])), items = [];
      if (filled.type !== 'none') items.push({ ...fill(filled), opacity: gs.fa });
      if (stroked.type !== 'none') items.push({ ...strokeItem(stroked, Math.max(0.05, gs.lw * s), { cap: gs.cap, join: gs.join, miter: gs.miter }), opacity: gs.sa });
      if (d.length && items.length) gs.target.push({ id: newId('p'), kind: 'path', d, rule: 'nonzero', opacity: 1, blend: gs.blend, ap: { items, effects: [] } } as PathNode);
      this.names.outlined.add(f.shown);
      return true;
    } catch { p.dead = true; return false; }
  }

  private readonly leads = new WeakMap<TextNode, { step: number; rows: number }>();

  /** Puts a run of type on the target; a run that starts where the line being gathered ends, on its baseline and in its style, extends that line, so a PDF written one glyph per Tj reopens as lines rather than a node per letter. */
  private place(target: VNode[], p: Piece): void {
    const o = this.open, q = o && o.target === target && target[target.length - 1] === o.node ? this.pieces.get(o.node) : undefined;
    const blank = !p.seen.trim();
    if (o && q && q.flat && p.flat && !q.spoken && !p.spoken && q.style.size === p.style.size && (blank || (q.opacity === p.opacity && q.blend === p.blend && q.style.font === p.style.font && q.style.style === p.style.style && q.style.tracking === p.style.tracking && q.style.strokeWidth === p.style.strokeWidth && JSON.stringify(q.style.fill) === JSON.stringify(p.style.fill) && JSON.stringify(q.style.stroke) === JSON.stringify(p.style.stroke)))) {
      const a = q.xf, b = p.xf, tol = 1e-4 * (Math.abs(a[0]) + Math.abs(a[1]) + Math.abs(a[2]) + Math.abs(a[3]) + 1), det = a[0] * a[3] - a[1] * a[2], dxp = b[4] - a[4], dyp = b[5] - a[5];
      if (Math.abs(det) > 1e-9 && Math.abs(a[0] - b[0]) < tol && Math.abs(a[1] - b[1]) < tol && Math.abs(a[2] - b[2]) < tol && Math.abs(a[3] - b[3]) < tol) {
        const x = (dxp * a[3] - dyp * a[2]) / det, y = (dyp * a[0] - dxp * a[1]) / det;
        if (Math.abs(y) <= q.style.size * 0.02 && Math.abs(x - q.end) <= q.style.size * 0.12) {
          const gaps = new Map(q.gaps);
          for (const [at, em] of p.gaps) gaps.set(q.seen.length + at, em);
          const joined: Piece = { ...q, seen: q.seen + p.seen, gaps, ink: p.seen.trim() ? x + p.ink : q.ink, end: x + p.end };
          const node = p.seen.trim() ? { ...this.typeset(joined), id: o.node.id } : o.node;
          this.pieces.set(node, joined);
          target[target.length - 1] = node;
          this.open = { target, node };
          return;
        }
      }
    }
    this.close();
    if (!p.seen.trim()) return;
    const node = this.typeset(p);
    this.pieces.set(node, p);
    target.push(node);
    this.open = { target, node };
  }

  private readonly pieces = new WeakMap<TextNode, Piece>();
  private open: { target: VNode[]; node: TextNode } | null = null;

  /** Ends the line being gathered; a line that sits directly under the text object before it (same matrix, same left edge, same style, an even step) joins it as one text object with several lines, so a PDF written one line per Tj reopens as paragraphs rather than a node per line. */
  private close(): void {
    const o = this.open;
    this.open = null;
    if (!o) return;
    const target = o.target, node = o.node, at = target.lastIndexOf(node), prev = at > 0 ? target[at - 1] : undefined;
    if (prev && prev.kind === 'text' && prev.mode === 'point' && prev.opacity === node.opacity && prev.blend === node.blend) {
      const a = prev.xf, b = node.xf, tol = 1e-4 * (Math.abs(a[0]) + Math.abs(a[1]) + Math.abs(a[2]) + Math.abs(a[3]) + 1);
      const s0 = prev.spans[0]?.style, s1 = node.spans[0]?.style;
      if (s0 && s1 && Math.abs(a[0] - b[0]) < tol && Math.abs(a[1] - b[1]) < tol && Math.abs(a[2] - b[2]) < tol && Math.abs(a[3] - b[3]) < tol && s0.font === s1.font && s0.style === s1.style && s0.size === s1.size && s0.strokeWidth === s1.strokeWidth && JSON.stringify(s0.fill) === JSON.stringify(s1.fill) && JSON.stringify(s0.stroke) === JSON.stringify(s1.stroke)) {
        const det = a[0] * a[3] - a[1] * a[2], dxp = b[4] - a[4], dyp = b[5] - a[5];
        if (Math.abs(det) > 1e-9) {
          const x = (dxp * a[3] - dyp * a[2]) / det, y = (dyp * a[0] - dxp * a[1]) / det, run = this.leads.get(prev), rows = run?.rows ?? 1, down = y - (run ? run.step * (rows - 1) : 0);
          if (Math.abs(x) <= Math.max(0.3, s0.size * 0.02) && down > s0.size * 0.5 && down < s0.size * 4 && (!run || Math.abs(down - run.step) <= run.step * 0.03)) {
            const step = run?.step ?? down, lined = (s: Span): Span => ({ ...s, style: { ...s.style, leading: step } });
            const merged: TextNode = { ...prev, spans: [...prev.spans.map(lined), lined({ text: '\n', style: prev.spans[prev.spans.length - 1].style }), ...node.spans.map(lined)] };
            this.leads.set(merged, { step, rows: rows + 1 });
            target.splice(at - 1, 2, merged);
          }
        }
      }
    }
  }

  private font(ref: Val | undefined, res: PDict | null): FontInfo | null {
    const pdf = this.pdf, d = pdf.dict(ref);
    if (!d) return null;
    const hit = this.fonts.get(d);
    if (hit) return hit;
    const sub = nameOf(d.get('Subtype')), two = sub === 'Type0', desc = two ? pdf.dict(pdf.arr(d.get('DescendantFonts'))[0]) : null;
    const ordering = pdf.get(pdf.dict(desc?.get('CIDSystemInfo'))?.get('Ordering'));
    const { family, style, shown } = this.names.resolve(nameOf(d.get('BaseFont')) || nameOf(desc?.get('BaseFont')) || 'Helvetica', ordering instanceof Str ? ORDERINGS[latin(ordering.b)] : undefined);
    const widths = new Map<number, number>();
    let dw = 500;
    if (two && desc) {
      dw = pdf.n(desc.get('DW'), 1000);
      const w = pdf.arr(desc.get('W'));
      for (let i = 0; i < w.length;) {
        const a = pdf.n(w[i]), b = pdf.get(w[i + 1]);
        if (Array.isArray(b)) { b.forEach((x, k) => widths.set(a + k, pdf.n(x))); i += 2; }
        else { const e = pdf.n(b), v = pdf.n(w[i + 2]); for (let c = a; c <= e && c - a < 65536; c++) widths.set(c, v); i += 3; }
      }
    } else {
      const fc = pdf.n(d.get('FirstChar')), ws = pdf.arr(d.get('Widths'));
      ws.forEach((x, k) => widths.set(fc + k, pdf.n(x)));
      dw = ws.length ? 500 : 600;
    }
    let enc: Map<number, string> | null = null;
    const names = new Map<number, string>(), e = pdf.get(d.get('Encoding'));
    if (e instanceof Map) {
      enc = new Map();
      let code = 0;
      for (const x of pdf.arr(e.get('Differences'))) { const v = pdf.get(x); if (typeof v === 'number') code = v; else if (v instanceof Name) { names.set(code, v.v); const ch = glyphChar(v.v); if (ch) enc.set(code, ch); code++; } }
    }
    const t3 = sub === 'Type3' ? { matrix: mat6(pdf.nums(d.get('FontMatrix'))) ?? ([0.001, 0, 0, 0.001, 0, 0] as Mat), procs: pdf.dict(d.get('CharProcs')) ?? new Map(), res: pdf.dict(d.get('Resources')) ?? res, names } : null;
    const cmap = two && e instanceof Name ? e.v : '', seven = SEVEN_BIT_CMAPS.find(([re]) => re.test(cmap))?.[1] ?? '';
    const fd = pdf.dict((two ? desc : t3 ? null : d)?.get('FontDescriptor')), f1 = two ? null : pdf.get(fd?.get('FontFile')), f2 = pdf.get(fd?.get('FontFile2')), f3 = pdf.get(fd?.get('FontFile3')), data = f1 instanceof Stream ? f1 : f2 instanceof Stream ? f2 : f3 instanceof Stream ? f3 : null, v = desc ? pdf.nums(desc.get('DW2')) : [];
    const base = e instanceof Name ? e.v : e instanceof Map ? nameOf(e.get('BaseEncoding')) : '', symbolic = (pdf.n(fd?.get('Flags')) & 4) !== 0, byCid = /^Identity-[HV]$/.test(cmap) || e instanceof Stream;
    const fresh = { map: undefined as Val | undefined, table: null, key: '', whole: false, dead: false, upm: 1000, glyphs: new Map<number, PathData>(), chars: new Map<number, string>() };
    const program: FontProgram | null = !data ? null : two ? (byCid ? { ...fresh, data, kind: nameOf(desc?.get('Subtype')) === 'CIDFontType2' ? 'gid' : 'cid', enc: '', map: pdf.get(desc?.get('CIDToGIDMap')) } : null) : { ...fresh, data, kind: 'code', enc: JSON.stringify({ base, symbolic, names: Object.fromEntries(names) }) };
    const raw2 = desc && byCid ? pdf.arr(desc.get('W2')) : [], w2 = raw2.length ? new Map<number, number[]>() : null;
    for (let i = 0; w2 && i < raw2.length;) {
      const a = pdf.n(raw2[i]), b = pdf.get(raw2[i + 1]);
      if (Array.isArray(b)) { for (let k = 0; k + 2 < b.length; k += 3) w2.set(a + k / 3, [pdf.n(b[k]), pdf.n(b[k + 1]), pdf.n(b[k + 2])]); i += 2; }
      else { const z = pdf.n(b), t = [pdf.n(raw2[i + 2]), pdf.n(raw2[i + 3]), pdf.n(raw2[i + 4])]; for (let c = a; c <= z && c - a < 65536; c++) w2.set(c, t); i += 5; }
    }
    const info: FontInfo = { family, style, shown, vertical: two && (/(^|-)V$/.test(cmap) || (e instanceof Stream && pdf.n(e.dict.get('WMode')) === 1)), dw2: [v[0] ?? 880, v[1] ?? -1000], w2, cmap: two && e instanceof Stream ? e : null, cids: null, collection: byCid && ordering instanceof Str ? latin(ordering.b) : '', std: null, own: !two && !t3 && !!data && !base, named: names, program, widths, dw, two, direct: /-(UCS2|UTF16)-/.test(cmap), bytes: seven || (BYTE_CMAPS.find(([re]) => re.test(cmap))?.[1] ?? ''), high: !!seven, uni: null, enc, type3: t3 };
    this.fonts.set(d, info);
    return info;
  }

  private async prepareFonts(res: PDict | null): Promise<void> {
    const fonts = this.pdf.dict(res?.get('Font'));
    if (!fonts) return;
    for (const v of fonts.values()) {
      const d = this.pdf.dict(v), f = this.font(v, res), tu = d ? this.pdf.get(d.get('ToUnicode')) : null;
      if (f && !f.uni && tu instanceof Stream) { try { f.uni = parseCMap(latin(await this.pdf.decode(tu))); } catch { f.uni = null; } }
      if (f?.cmap && !f.cids) {
        try { f.cids = parseCidMap(latin(await this.pdf.decode(f.cmap)), nameOf(f.cmap.dict.get('UseCMap'))); } catch { f.cids = null; }
        if (!f.cids && f.program) f.program.dead = true;
        f.cmap = null;
      }
      if (f && !f.std && !f.uni && !f.program && f.collection) f.std = await cidTable(f.collection);
    }
  }

  private space(v: Val | undefined, res: PDict | null): Val[] {
    const n = nameOf(v);
    if (['DeviceGray', 'DeviceRGB', 'DeviceCMYK', 'Pattern', 'G', 'RGB', 'CMYK'].includes(n)) return [new Name(n)];
    const cs = this.pdf.get(this.pdf.dict(res?.get('ColorSpace'))?.get(n));
    return Array.isArray(cs) ? cs.map((x) => this.pdf.get(x)) : cs instanceof Name ? [cs] : [new Name('DeviceGray')];
  }

  private async unpackLut(cs: Val[]): Promise<Val[]> {
    const lut = nameOf(cs[0]) === 'Indexed' ? this.pdf.get(cs[3]) : null;
    return lut instanceof Stream ? [...cs.slice(0, 3), new Str(await this.pdf.decode(lut))] : cs;
  }

  private initial(cs: Val[]): number[] { const k = nameOf(cs[0]); return k === 'DeviceCMYK' || k === 'CMYK' ? [0, 0, 0, 1] : k === 'DeviceRGB' || k === 'RGB' ? [0, 0, 0] : k === 'Separation' || k === 'DeviceN' ? [1] : [0]; }

  private color(cs: Val[], v: number[]): Paint { const c = this.toColor(cs, v); return solid(c ?? gray(100)); }

  private toColor(cs: Val[], v: number[]): Color | null {
    const k = nameOf(cs[0]), pdf = this.pdf, cl = (x: number): number => Math.max(0, Math.min(1, x));
    if (k === 'DeviceGray' || k === 'G' || k === 'CalGray') return gray(Math.round((1 - cl(v[0] ?? 0)) * 1000) / 10);
    if (k === 'DeviceRGB' || k === 'RGB' || k === 'CalRGB') return rgb(Math.round(cl(v[0] ?? 0) * 255), Math.round(cl(v[1] ?? 0) * 255), Math.round(cl(v[2] ?? 0) * 255));
    if (k === 'DeviceCMYK' || k === 'CMYK') return cmyk(Math.round(cl(v[0] ?? 0) * 1000) / 10, Math.round(cl(v[1] ?? 0) * 1000) / 10, Math.round(cl(v[2] ?? 0) * 1000) / 10, Math.round(cl(v[3] ?? 1) * 1000) / 10);
    if (k === 'Lab') { const L = v[0] ?? 50, a = v[1] ?? 0, b = v[2] ?? 0, fy = (L + 16) / 116, fx = fy + a / 500, fz = fy - b / 200, f = (t: number): number => (t > 6 / 29 ? t ** 3 : 3 * (6 / 29) ** 2 * (t - 4 / 29)), X = 0.9505 * f(fx), Y = f(fy), Z = 1.089 * f(fz), g = (c: number): number => Math.round(255 * cl(c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055)); return rgb(g(3.2406 * X - 1.5372 * Y - 0.4986 * Z), g(-0.9689 * X + 1.8758 * Y + 0.0415 * Z), g(0.0557 * X - 0.204 * Y + 1.057 * Z)); }
    if (k === 'ICCBased') {
      const s = pdf.get(cs[1]), nc = s instanceof Stream ? pdf.n(s.dict.get('N'), v.length) : v.length;
      const alt = s instanceof Stream ? pdf.get(s.dict.get('Alternate')) : null, altCs = Array.isArray(alt) ? alt.map((x) => pdf.get(x)) : alt ? [alt] : null, ak = altCs ? nameOf(altCs[0]) : '';
      if (altCs && (nc === 1 ? ['DeviceGray', 'CalGray'] : nc === 3 ? ['DeviceRGB', 'CalRGB', 'Lab'] : ['DeviceCMYK']).includes(ak ?? '')) return this.toColor(altCs, v);
      return this.toColor([new Name(nc === 1 ? 'DeviceGray' : nc === 4 ? 'DeviceCMYK' : 'DeviceRGB')], v);
    }
    if (k === 'Indexed') {
      const base = pdf.get(cs[1]), baseCs = Array.isArray(base) ? base.map((x) => pdf.get(x)) : [base], hival = pdf.n(cs[2]), lut = pdf.get(cs[3]);
      const bytes = lut instanceof Str ? lut.b : lut instanceof Stream ? lut.raw : new Uint8Array();
      const bk = nameOf(baseCs[0]), nc = bk === 'DeviceCMYK' ? 4 : bk === 'DeviceGray' ? 1 : bk === 'ICCBased' ? ((s) => (s instanceof Stream ? pdf.n(s.dict.get('N'), 3) : 3))(pdf.get(baseCs[1])) : 3, i = Math.max(0, Math.min(hival, Math.round(v[0] ?? 0)));
      return this.toColor(baseCs, Array.from(bytes.subarray(i * nc, i * nc + nc), (b) => b / 255));
    }
    if (k === 'Separation' || k === 'DeviceN') {
      const alt = pdf.get(cs[2]), altCs = Array.isArray(alt) ? alt.map((x) => pdf.get(x)) : [alt], fn = pdf.dict(cs[3]), out = fn ? evalFn(pdf, fn, v) : null;
      return out ? this.toColor(altCs, out) : gray(Math.round(cl(v[0] ?? 1) * 1000) / 10);
    }
    return null;
  }

  private async pattern(name: string, res: PDict | null, base: Mat, space: Val[], comps: number[], depth: number): Promise<Paint> {
    const pdf = this.pdf, p = pdf.get(pdf.dict(res?.get('Pattern'))?.get(name)), d = p instanceof Stream ? p.dict : p instanceof Map ? p : null;
    const grey = (): Paint => solid(gray(50));
    if (!d) return grey();
    const xf = mul(base, mat6(pdf.nums(d.get('Matrix'))) ?? IDENTITY), type = pdf.n(d.get('PatternType'));
    if (type === 2) {
      const sh = await this.shading(pdf.get(d.get('Shading')), xf);
      if (sh && 'paint' in sh) return sh.paint;
      const out = grey();
      if (sh) this.meshOf.set(out, sh.nodes);
      return out;
    }
    if (type === 1 && p instanceof Stream) return this.tiling(p, xf, space, comps, depth);
    this.skipped.add('patterns of an unknown type');
    return grey();
  }

  private async tiling(st: Stream, xf: Mat, space: Val[], comps: number[], depth: number): Promise<Paint> {
    const pdf = this.pdf, d = st.dict, bb = pdf.nums(d.get('BBox')), uncoloured = pdf.n(d.get('PaintType'), 1) === 2, grey = (): Paint => solid(gray(50));
    const bw = Math.abs((bb[2] ?? 0) - (bb[0] ?? 0)), bh = Math.abs((bb[3] ?? 0) - (bb[1] ?? 0)), bx = Math.min(bb[0] ?? 0, bb[2] ?? 0), by = Math.min(bb[1] ?? 0, bb[3] ?? 0);
    if (!(bw > 0 && bh > 0)) return grey();
    let ink: Paint | null = null;
    if (uncoloured) {
      const under = pdf.get(space[1]), cs = Array.isArray(under) ? under.map((y) => pdf.get(y)) : [under ?? new Name('DeviceGray')];
      ink = this.color(cs, comps);
    }
    const tag = `${st.num}:${ink ? JSON.stringify(ink) : ''}`, known = this.tiles.get(tag);
    if (known) return { type: 'pattern', pattern: known, xf };
    if (this.building.has(d)) { this.skipped.add('a pattern that paints itself'); return grey(); }
    this.building.add(d);
    const kids: VNode[] = [];
    try { await this.run(await pdf.decode(st), pdf.dict(d.get('Resources')), IDENTITY, kids, depth + 1, ink ? { fill: ink, stroke: ink } : undefined); } catch (err) { this.skipped.add(err instanceof Error ? err.message : String(err)); } finally { this.building.delete(d); }
    const xs = Math.abs(pdf.n(d.get('XStep'), bw)) || bw, ys = Math.abs(pdf.n(d.get('YStep'), bh)) || bh;
    const clip: PathNode = { id: newId('p'), kind: 'path', d: [{ closed: true, pts: [{ x: bx, y: by }, { x: bx + bw, y: by }, { x: bx + bw, y: by + bh }, { x: bx, y: by + bh }].map(corner) }], rule: 'nonzero', opacity: 1, blend: 'normal', ap: { items: [], effects: [] } };
    const art: GroupNode = { id: newId('g'), kind: 'group', clip: true, children: [...kids, clip], opacity: 1, blend: 'normal', ap: { items: [], effects: [] } };
    const id = newId('pat');
    this.patterns.push({ id, name: `Pattern ${this.patterns.length + 1}`, tile: { x: bx, y: by, w: bw, h: bh }, art, type: 'grid', hs: xs - bw, vs: ys - bh });
    this.tiles.set(tag, id);
    return { type: 'pattern', pattern: id, xf };
  }

  private compCount(cs: Val[]): number {
    const k = nameOf(cs[0]), pdf = this.pdf;
    if (k === 'DeviceCMYK' || k === 'CMYK') return 4;
    if (k === 'DeviceRGB' || k === 'RGB' || k === 'CalRGB' || k === 'Lab') return 3;
    if (k === 'ICCBased') { const s = pdf.get(cs[1]); return s instanceof Stream ? pdf.n(s.dict.get('N'), 3) : 3; }
    if (k === 'DeviceN') return pdf.arr(cs[1]).length || 1;
    return 1;
  }

  private async meshShading(st: Stream, cs: Val[], type: 4 | 5 | 6 | 7, m: Mat): Promise<VNode[] | null> {
    const pdf = this.pdf, d = st.dict, tag = m.join(','), hit = this.meshCache.get(d)?.get(tag);
    if (hit) return hit;
    const fnv = pdf.get(d.get('Function')), fns = (Array.isArray(fnv) ? fnv : fnv ? [fnv] : []).map((x) => pdf.dict(x)).filter((x): x is PDict => !!x), nc = fns.length ? 1 : this.compCount(cs);
    const spec: MeshSpec = { type, bpCoord: pdf.n(d.get('BitsPerCoordinate'), 8), bpComp: pdf.n(d.get('BitsPerComponent'), 8), bpFlag: pdf.n(d.get('BitsPerFlag'), 8), decode: pdf.nums(d.get('Decode')), ncomp: nc, perRow: pdf.n(d.get('VerticesPerRow'), 0) };
    if (spec.decode.length < 4 + nc * 2 || !spec.bpCoord || !spec.bpComp) return null;
    const data = await pdf.decode(st), xf = (x: number, y: number): Pt => apply(m, x, y), t0 = spec.decode[4], t1 = spec.decode[5];
    const colorOf = (c: number[]): Color => {
      if (!fns.length) return this.toColor(cs, c) ?? gray(50);
      const out = fns.length === 1 ? evalFn(pdf, fns[0], [c[0]]) : fns.map((f) => (evalFn(pdf, f, [c[0]]) ?? [0])[0]);
      return this.toColor(cs, out ?? [0]) ?? gray(50);
    };
    const rgbOf = (c: number[]): number[] => toRgbLocal(colorOf(c));
    const lut = fns.length ? Array.from({ length: 257 }, (_, i) => toRgbLocal(colorOf([t0 + ((t1 - t0) * i) / 256]))) : null;
    const finish = (c: number[]): [number, number, number] => { if (lut) return lut[Math.max(0, Math.min(256, Math.round(((c[0] - t0) / (t1 - t0 || 1)) * 256)))]; return [c[0], c[1], c[2]]; };
    const prep = (v: RV): RV => (lut ? v : { x: v.x, y: v.y, c: rgbOf(v.c) });
    let nodes: VNode[] | null = null, tris: Array<[RV, RV, RV]> = [];
    const mesh = (g: { rows: number; cols: number; points: MeshNode['points'] }): VNode[] => [{ id: newId('m'), kind: 'mesh', rows: g.rows, cols: g.cols, points: g.points, opacity: 1, blend: 'normal', ap: { items: [], effects: [] } } as MeshNode];
    if (type === 4) tris = readTriangles(data, spec, xf).map((t) => t.map(prep) as [RV, RV, RV]);
    else if (type === 5) {
      const rows = readLattice(data, spec, xf), g = lut ? null : latticeMesh(rows, colorOf);
      if (g) nodes = mesh(g);
      else for (let r = 0; r + 1 < rows.length; r++) for (let c = 0; c + 1 < spec.perRow; c++) { const a = prep(rows[r][c]), b = prep(rows[r][c + 1]), e = prep(rows[r + 1][c + 1]), f = prep(rows[r + 1][c]); tris.push([a, b, e], [a, e, f]); }
    } else {
      const patches: Patch[] = readPatches(data, spec, xf), g = lut ? null : gridMesh(patches, colorOf);
      if (g) nodes = mesh(g);
      else {
        const n = patches.length <= 16 ? 24 : patches.length <= 256 ? 12 : patches.length <= 2000 ? 6 : 4;
        for (const p of patches) tris.push(...patchTriangles(lut ? p : { ...p, c: p.c.map(rgbOf) }, n));
        this.skipped.add('mesh shadings that are not a patch grid (set as a picture of the region)');
      }
    }
    if (!nodes && type === 4) this.skipped.add('free-form triangle meshes (set as a picture of the region)');
    if (!nodes && type === 5) this.skipped.add('lattice meshes with function colours (set as a picture of the region)');
    if (!nodes) {
      const r = rasterTriangles(tris, 4, finish);
      if (!r) return null;
      const cv = new OffscreenCanvas(r.w, r.h), g = cv.getContext('2d');
      if (!g) return null;
      g.putImageData(new ImageData(new Uint8ClampedArray(r.data), r.w, r.h), 0, 0);
      const blob = await cv.convertToBlob({ type: 'image/png' }), key = `img-${newId('').replace(/[^a-z0-9]/gi, '')}.png`;
      this.assets.set(key, blob);
      this.images[key] = { mime: 'image/png', w: r.w, h: r.h };
      nodes = [{ id: newId('im'), kind: 'image', src: key, w: r.w, h: r.h, xf: [1 / r.scale, 0, 0, 1 / r.scale, r.x, r.y], opacity: 1, blend: 'normal', ap: { items: [], effects: [] } } as ImageNode];
    }
    const per = this.meshCache.get(d) ?? new Map<string, VNode[]>();
    per.set(tag, nodes);
    this.meshCache.set(d, per);
    return nodes;
  }

  private async shading(v: Val, m: Mat): Promise<{ paint: Paint; d: PathData } | { nodes: VNode[] } | null> {
    const pdf = this.pdf, d = v instanceof Stream ? v.dict : v instanceof Map ? v : null;
    if (!d) return null;
    const type = pdf.n(d.get('ShadingType')), csv = pdf.get(d.get('ColorSpace')), cs = Array.isArray(csv) ? csv.map((y) => pdf.get(y)) : [csv];
    if (type >= 4 && type <= 7) {
      if (!(v instanceof Stream)) return null;
      try { const nodes = await this.meshShading(v, cs, type as 4 | 5 | 6 | 7, m); return nodes ? { nodes } : null; } catch (err) { this.skipped.add(`a mesh shading (${err instanceof Error ? err.message : String(err)})`); return null; }
    }
    if (type !== 2 && type !== 3) { this.skipped.add('function-based shadings'); return null; }
    const c = pdf.nums(d.get('Coords')), dom = pdf.nums(d.get('Domain')), fnv = pdf.get(d.get('Function'));
    const fns = (Array.isArray(fnv) ? fnv : [fnv]).map((x) => pdf.dict(x)).filter((x): x is PDict => !!x);
    const t0 = dom[0] ?? 0, t1 = dom[1] ?? 1;
    const at = (t: number): Color => { const x = t0 + (t1 - t0) * t, out = fns.length === 1 ? evalFn(pdf, fns[0], [x]) : fns.map((f) => (evalFn(pdf, f, [x]) ?? [0])[0]); return this.toColor(cs, out ?? [0]) ?? gray(50); };
    const stops = Array.from({ length: 9 }, (_, i) => stop(i / 8, at(i / 8)));
    const sc = Math.sqrt(Math.abs(m[0] * m[3] - m[1] * m[2])) || 1;
    let g: Gradient;
    if (type === 2) { const a = apply(m, c[0], c[1]), b = apply(m, c[2], c[3]); g = { kind: 'linear', stops, angle: 0, aspect: 1, geom: { x1: a.x, y1: a.y, x2: b.x, y2: b.y } }; }
    else { const f0 = apply(m, c[0], c[1]), o = apply(m, c[3], c[4]), r1 = (c[5] ?? 1) * sc, r0 = (c[2] ?? 0) * sc; const s0 = r1 > 0 ? r0 / r1 : 0; g = { kind: 'radial', stops: s0 > 0 ? stops.map((s) => ({ ...s, offset: s0 + s.offset * (1 - s0) })) : stops, angle: 0, aspect: 1, geom: { x1: o.x, y1: o.y, x2: o.x + r1, y2: o.y, fx: f0.x, fy: f0.y } }; }
    const box = pdf.nums(d.get('BBox'));
    const r = box.length === 4 ? [apply(m, box[0], box[1]), apply(m, box[2], box[1]), apply(m, box[2], box[3]), apply(m, box[0], box[3])] : [{ x: -5e3, y: -5e3 }, { x: 5e3, y: -5e3 }, { x: 5e3, y: 5e3 }, { x: -5e3, y: 5e3 }];
    return { paint: { type: 'gradient', gradient: g }, d: [{ closed: true, pts: r.map(corner) }] };
  }

  private async image(xo: Stream, ctm: Mat): Promise<VNode | null> {
    const pdf = this.pdf, d = xo.dict, w = pdf.n(d.get('Width')), h = pdf.n(d.get('Height'));
    if (!(w > 0 && h > 0) || w * h > 64e6) return null;
    const dct = pdf.filters(xo).includes('DCTDecode') || pdf.filters(xo).includes('DCT');
    let blob: Blob | null = null, ow = w, oh = h;
    try {
      const plainJpeg = dct && !d.has('SMask') && !d.has('Mask') && !/CMYK|ICCBased|Indexed/.test(nameOf(pdf.get(d.get('ColorSpace'))) || 'x') && nameOf(pdf.get(d.get('ColorSpace'))) !== 'DeviceCMYK';
      blob = plainJpeg ? new Blob([(await pdf.decode(xo)) as unknown as BlobPart], { type: 'image/jpeg' }) : await this.raster(xo, w, h, dct);
      if (!plainJpeg) { ow = this.rw; oh = this.rh; }
    } catch (err) { this.skipped.add(`an image (${err instanceof Error ? err.message : String(err)})`); return null; }
    if (!blob) return null;
    const key = `img-${newId('').replace(/[^a-z0-9]/gi, '')}.${blob.type === 'image/jpeg' ? 'jpg' : 'png'}`;
    this.assets.set(key, blob);
    this.images[key] = { mime: blob.type, w: ow, h: oh };
    return { id: newId('im'), kind: 'image', src: key, w: ow, h: oh, xf: mul(ctm, [1 / ow, 0, 0, -1 / oh, 0, 1]), opacity: 1, blend: 'normal', ap: { items: [], effects: [] } };
  }

  private rw = 0;
  private rh = 0;

  private async raster(xo: Stream, w: number, h: number, dct: boolean): Promise<Blob | null> {
    const pdf = this.pdf, d = xo.dict, c = new OffscreenCanvas(w, h), g = c.getContext('2d');
    if (!g) return null;
    let img: ImageData;
    if (dct) {
      const bmp = await createImageBitmap(new Blob([(await pdf.decode(xo)) as unknown as BlobPart], { type: 'image/jpeg' }));
      g.drawImage(bmp, 0, 0, w, h); bmp.close();
      img = g.getImageData(0, 0, w, h);
    } else {
      const bpc = pdf.n(d.get('BitsPerComponent'), 8), mask = d.get('ImageMask') === true, csv = pdf.get(d.get('ColorSpace')), cs = await this.unpackLut(mask ? [new Name('DeviceGray')] : Array.isArray(csv) ? csv.map((y) => pdf.get(y)) : [csv]);
      const data = await pdf.decode(xo), kind = nameOf(cs[0]);
      const pal = kind === 'Indexed' ? Array.from({ length: pdf.n(cs[2]) + 1 }, (_, i) => ((col) => (col ? toRgbLocal(col) : [0, 0, 0]))(this.toColor(cs, [i]))) : [];
      img = g.createImageData(w, h);
      const px = img.data;
      const nc = kind === 'ICCBased' ? ((s) => (s instanceof Stream ? pdf.n(s.dict.get('N'), 3) : 3))(pdf.get(cs[1])) : kind === 'DeviceCMYK' ? 4 : ['DeviceGray', 'CalGray', 'Indexed', 'Separation'].includes(kind) || mask ? 1 : 3;
      const rowBytes = Math.ceil((w * nc * bpc) / 8), max = (1 << Math.min(bpc, 8)) - 1;
      const sample = (row: number, i: number): number => { if (bpc === 8) return data[row * rowBytes + i] ?? 0; if (bpc === 16) return data[row * rowBytes + i * 2] ?? 0; const bit = i * bpc, byte = data[row * rowBytes + (bit >> 3)] ?? 0; return (byte >> (8 - bpc - (bit & 7))) & max; };
      const fillC = mask ? ((x) => (x.type === 'color' ? toRgbLocal(x.color) : [0, 0, 0]))(solid(gray(100))) : [0, 0, 0];
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        const o = (y * w + x) * 4;
        let r = 0, gg = 0, b = 0;
        if (mask) { [r, gg, b] = fillC; px[o] = r; px[o + 1] = gg; px[o + 2] = b; px[o + 3] = sample(y, x) ? 0 : 255; continue; }
        if (kind === 'Indexed') [r, gg, b] = pal[sample(y, x)] ?? [0, 0, 0];
        else if (kind === 'Separation') { r = gg = b = 255 - (sample(y, x) * 255) / max; }
        else if (nc === 1) { r = gg = b = (sample(y, x) * 255) / max; }
        else if (nc === 4) { const C = sample(y, x * 4) / max, M = sample(y, x * 4 + 1) / max, Y = sample(y, x * 4 + 2) / max, K = sample(y, x * 4 + 3) / max; r = 255 * (1 - C) * (1 - K); gg = 255 * (1 - M) * (1 - K); b = 255 * (1 - Y) * (1 - K); }
        else { r = (sample(y, x * 3) * 255) / max; gg = (sample(y, x * 3 + 1) * 255) / max; b = (sample(y, x * 3 + 2) * 255) / max; }
        px[o] = r; px[o + 1] = gg; px[o + 2] = b; px[o + 3] = 255;
      }
    }
    const sm = pdf.get(d.get('SMask')), em = pdf.get(d.get('Mask')), ms = sm instanceof Stream ? sm : em instanceof Stream ? em : null;
    this.rw = w; this.rh = h;
    if (ms) {
      const mw = pdf.n(ms.dict.get('Width')), mh = pdf.n(ms.dict.get('Height')), stencil = ms !== sm, mb = pdf.n(ms.dict.get('BitsPerComponent'), stencil ? 1 : 8);
      if (mw > 0 && mh > 0 && mw * mh <= 64e6 && !pdf.filters(ms).some((f) => f === 'DCTDecode' || f === 'DCT')) {
        const md = await pdf.decode(ms), dec = pdf.nums(ms.dict.get('Decode')), flip = dec.length === 2 && dec[0] > dec[1], row = Math.ceil((mw * mb) / 8), mmax = (1 << Math.min(mb, 8)) - 1;
        const alphaAt = (x: number, y: number): number => {
          const bit = x * mb, byte = md[y * row + (bit >> 3)] ?? 0;
          const v = mb === 8 ? byte : mb === 16 ? byte : (byte >> (8 - mb - (bit & 7))) & mmax;
          const a = stencil ? (v ? 0 : 255) : (v * 255) / mmax;
          return flip ? 255 - a : a;
        };
        const W = Math.max(w, mw), H = Math.max(h, mh);
        let out = img;
        if (W !== w || H !== h) {
          const big = new OffscreenCanvas(W, H), bg = big.getContext('2d');
          if (bg) {
            g.putImageData(img, 0, 0);
            bg.imageSmoothingEnabled = true;
            bg.drawImage(c, 0, 0, w, h, 0, 0, W, H);
            out = bg.getImageData(0, 0, W, H);
          }
        }
        if (out.width === W && out.height === H) {
          for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) out.data[(y * W + x) * 4 + 3] = alphaAt(Math.min(mw - 1, Math.floor((x * mw) / W)), Math.min(mh - 1, Math.floor((y * mh) / H)));
          const oc = new OffscreenCanvas(W, H), og = oc.getContext('2d');
          if (og) { og.putImageData(out, 0, 0); this.rw = W; this.rh = H; return oc.convertToBlob({ type: 'image/png' }); }
        }
      }
    }
    g.putImageData(img, 0, 0);
    return c.convertToBlob({ type: 'image/png' });
  }
}

function toRgbLocal(c: Color): [number, number, number] {
  if (c.kind === 'rgb') return [c.r, c.g, c.b];
  if (c.kind === 'gray') { const v = 255 * (1 - c.k / 100); return [v, v, v]; }
  const C = c.c / 100, M = c.m / 100, Y = c.y / 100, K = c.k / 100;
  return [255 * (1 - C) * (1 - K), 255 * (1 - M) * (1 - K), 255 * (1 - Y) * (1 - K)];
}

function evalFn(pdf: PdfFile, f: PDict, x: number[]): number[] | null {
  const type = pdf.n(f.get('FunctionType'), -1), dom = pdf.nums(f.get('Domain')), t = Math.max(dom[0] ?? 0, Math.min(dom[1] ?? 1, x[0] ?? 0));
  if (type === 2) {
    const c0 = pdf.nums(f.get('C0')), c1 = pdf.nums(f.get('C1')), N = pdf.n(f.get('N'), 1), a = c0.length ? c0 : [0], b = c1.length ? c1 : [1];
    return a.map((v, i) => v + Math.pow(t, N) * ((b[i] ?? 1) - v));
  }
  if (type === 3) {
    const fns = pdf.arr(f.get('Functions')).map((v) => pdf.dict(v)), bounds = pdf.nums(f.get('Bounds')), enc = pdf.nums(f.get('Encode'));
    let k = 0;
    while (k < bounds.length && t >= bounds[k]) k++;
    const lo = k === 0 ? dom[0] ?? 0 : bounds[k - 1], hi = k === bounds.length ? dom[1] ?? 1 : bounds[k], e0 = enc[k * 2] ?? 0, e1 = enc[k * 2 + 1] ?? 1;
    const sub = fns[k];
    return sub ? evalFn(pdf, sub, [hi > lo ? e0 + ((t - lo) / (hi - lo)) * (e1 - e0) : e0]) : null;
  }
  if (type === 0 || type === 4) {
    const rng = pdf.nums(f.get('Range')), n = Math.floor(rng.length / 2);
    return Array.from({ length: n }, (_, i) => (rng[i * 2] ?? 0) + t * ((rng[i * 2 + 1] ?? 1) - (rng[i * 2] ?? 0)));
  }
  return null;
}

function outlineOf(cmds: Array<string | number>): PathData {
  const out: PathData = [], n = (i: number): number => Number(cmds[i]) || 0;
  let cur: Anchor[] | null = null;
  const flush = (): void => {
    if (cur && cur.length > 1) { const a = cur[0], z = cur[cur.length - 1]; if (cur.length > 2 && Math.abs(a.x - z.x) < 1e-6 && Math.abs(a.y - z.y) < 1e-6) { a.ix = z.ix; a.iy = z.iy; cur.pop(); } out.push({ closed: true, pts: cur }); }
    cur = null;
  };
  for (let i = 0; i < cmds.length;) {
    const c = cmds[i];
    if (c === 'M') { flush(); cur = [corner({ x: n(i + 1), y: n(i + 2) })]; i += 3; }
    else if (c === 'L') { cur?.push(corner({ x: n(i + 1), y: n(i + 2) })); i += 3; }
    else if (c === 'C') { const last = cur?.[cur.length - 1]; if (cur && last) { last.ox = n(i + 1); last.oy = n(i + 2); cur.push({ x: n(i + 5), y: n(i + 6), ix: n(i + 3), iy: n(i + 4), ox: n(i + 5), oy: n(i + 6) }); } i += 7; }
    else { if (c === 'Z') flush(); i += 1; }
  }
  flush();
  return out;
}

const MIRROR: Record<string, string> = { '(': ')', ')': '(', '[': ']', ']': '[', '{': '}', '}': '{', '<': '>', '>': '<' };
const rtl = (c: string): boolean => { const u = c.charCodeAt(0); return (u >= 0x590 && u <= 0x8ff) || (u >= 0xfb1d && u <= 0xfdff) || (u >= 0xfe70 && u <= 0xfefc); };
const hasRtl = (s: string): boolean => { for (let i = 0; i < s.length; i++) if (rtl(s[i])) return true; return false; };
const FORMS = new Map<string, number>();
for (let q = 0xfe80, base = '', k = 0; q <= 0xfefc; q++) { const c = String.fromCharCode(q), b = c.normalize('NFKC'); k = b === base ? k + 1 : 0; base = b; FORMS.set(c, k); }

function readingOrder(seen: string, gaps: Map<number, number>): { text: string; gaps: Map<number, number> } {
  const cps = Array.from(seen), n = cps.length, kind = cps.map((c) => (rtl(c) ? 2 : /\p{Nd}/u.test(c) ? 1 : /\p{L}/u.test(c) ? 3 : /\s/.test(c) ? 4 : 0)), order = cps.map((_, i) => i), turn = cps.map(() => false);
  const flip = (a: number, b: number): void => { for (; a < b; a++, b--) { const t = order[a]; order[a] = order[b]; order[b] = t; } };
  const spans = (lo: number, hi: number, is: (k: number) => boolean, mid: (k: number) => boolean, each: (a: number, b: number) => void): void => {
    for (let a = lo; a <= hi; a++) {
      if (!is(kind[order[a]])) continue;
      let b = a;
      for (let c = a + 1; c <= hi && (is(kind[order[c]]) || mid(kind[order[c]])); c++) if (is(kind[order[c]])) b = c;
      each(a, b);
      a = b;
    }
  };
  let strong = 0;
  for (let i = n - 1; i >= 0 && !strong; i--) if (kind[i] === 2 || kind[i] === 3) strong = kind[i];
  const back = (a: number, b: number): void => { flip(a, b); for (let i = a; i <= b; i++) turn[order[i]] = false; };
  if (strong === 2) {
    flip(0, n - 1);
    turn.fill(true);
    spans(0, n - 1, (k) => k === 1 || k === 3, (k) => k === 0 || k === 4, (a, b) => { if (order.slice(a, b + 1).some((i) => kind[i] === 3)) back(a, b); else spans(a, b, (k) => k === 1, (k) => k === 0, back); });
  } else {
    spans(0, n - 1, (k) => k === 2, (k) => k !== 3, (a, b) => { flip(a, b); for (let i = a; i <= b; i++) turn[order[i]] = true; spans(a, b, (k) => k === 1, (k) => k === 0, flip); });
  }
  const from: number[] = [], to: number[] = [], out = new Map<number, number>();
  let at = 0, text = '';
  for (const c of cps) { from.push(at); at += c.length; }
  const spelt = cps.map(() => false);
  for (let a = 0; a < n; a++) {
    if (kind[order[a]] !== 2) continue;
    let b = a;
    while (b + 1 < n && kind[order[b + 1]] === 2) b++;
    let sound = true;
    for (let p = a; p <= b && sound; p++) {
      const u = cps[order[p]].charCodeAt(0), form = FORMS.get(cps[order[p]]);
      if (u >= 0xfb50 && u <= 0xfdff) sound = p > a && p < b;
      else if (form !== undefined) sound = !((form === 1 || form === 3) && p === a) && !((form === 2 || form === 3) && p === b);
    }
    for (let p = a; p <= b; p++) spelt[order[p]] = sound;
    a = b;
  }
  for (const i of order) { to[i] = text.length; text += turn[i] && MIRROR[cps[i]] ? MIRROR[cps[i]] : spelt[i] && cps[i].charCodeAt(0) >= 0xfb1d ? cps[i].normalize('NFKC') : cps[i]; }
  for (const [old, em] of [...gaps].map(([g, em]) => [to[from.indexOf(g)], em]).filter(([g]) => g !== undefined).sort((x, y) => x[0] - y[0])) out.set(old, em);
  return { text, gaps: out };
}

const CID_FILES: Record<string, () => Promise<{ default: string }>> = {
  Japan1: () => import('./cmaps/Adobe-Japan1-UCS2.txt?raw'), GB1: () => import('./cmaps/Adobe-GB1-UCS2.txt?raw'), CNS1: () => import('./cmaps/Adobe-CNS1-UCS2.txt?raw'), Korea1: () => import('./cmaps/Adobe-Korea1-UCS2.txt?raw'), KR: () => import('./cmaps/Adobe-KR-UCS2.txt?raw'),
};
const cidTables = new Map<string, Promise<Map<number, string> | null>>();
function cidTable(collection: string): Promise<Map<number, string> | null> {
  let p = cidTables.get(collection);
  if (!p) { const load = CID_FILES[collection]; p = load ? load().then((m) => parseCMap(m.default)).catch(() => null) : Promise.resolve(null); cidTables.set(collection, p); }
  return p;
}

const codeBytes = (space: number[][], b: Uint8Array, i: number): number => (space.some((s) => s[0] === 1 && b[i] >= s[1] && b[i] <= s[2]) ? 1 : space.some((s) => s[0] === 2) && i + 1 < b.length ? 2 : 1);

function parseCidMap(src: string, use: string): CidMap | null {
  const hex = (h: string): number => parseInt(h, 16), space: number[][] = [], map = new Map<number, number>(), based = use || (/\/([\w-]+)\s+usecmap/.exec(src)?.[1] ?? '');
  if (based && !/^Identity-[HV]$/.test(based)) return null;
  for (const block of src.match(/begincodespacerange([\s\S]*?)endcodespacerange/g) ?? []) for (const m of block.matchAll(/<([0-9a-fA-F]+)>\s*<([0-9a-fA-F]+)>/g)) space.push([m[1].length >> 1, hex(m[1]), hex(m[2])]);
  for (const block of src.match(/begincidchar([\s\S]*?)endcidchar/g) ?? []) for (const m of block.matchAll(/<([0-9a-fA-F]+)>\s*(\d+)/g)) map.set((m[1].length >> 1) * 0x10000 + hex(m[1]), Number(m[2]));
  for (const block of src.match(/begincidrange([\s\S]*?)endcidrange/g) ?? []) {
    for (const m of block.matchAll(/<([0-9a-fA-F]+)>\s*<([0-9a-fA-F]+)>\s*(\d+)/g)) { const a = hex(m[1]), b = hex(m[2]), c = Number(m[3]), n = (m[1].length >> 1) * 0x10000; for (let k = a; k <= b && k - a < 65536; k++) map.set(n + k, c + k - a); }
  }
  return space.length && space.every((s) => s[0] === 1 || s[0] === 2) ? { space, map, identity: !!based } : null;
}

function parseCMap(src: string): Map<number, string> {
  const out = new Map<number, string>(), hex = (h: string): number => parseInt(h, 16);
  const uni = (raw: string): string => { const h = raw.replace(/\s/g, ''); let s = ''; for (let i = 0; i + 4 <= h.length; i += 4) s += String.fromCharCode(parseInt(h.slice(i, i + 4), 16)); if (h.length === 2) s = String.fromCharCode(parseInt(h, 16)); return s; };
  const put = (code: number, s: string): void => { out.set(code, BROKEN.test(s) ? '' : s); };
  for (const block of src.match(/beginbfchar([\s\S]*?)endbfchar/g) ?? []) for (const m of block.matchAll(/<([0-9a-fA-F]+)>\s*<([0-9a-fA-F\s]*)>/g)) put(hex(m[1]), uni(m[2]));
  for (const block of src.match(/beginbfrange([\s\S]*?)endbfrange/g) ?? []) {
    for (const m of block.matchAll(/<([0-9a-fA-F]+)>\s*<([0-9a-fA-F]+)>\s*(?:<([0-9a-fA-F\s]*)>|\[([^\]]*)\])/g)) {
      const a = hex(m[1]), b = hex(m[2]);
      if (m[3] !== undefined) { const points = Array.from(uni(m[3])), last = points.pop()?.codePointAt(0); if (last !== undefined) for (let c = a; c <= b && c - a < 65536 && last + c - a <= 0x10ffff; c++) put(c, points.join('') + String.fromCodePoint(last + c - a)); }
      else [...(m[4] ?? '').matchAll(/<([0-9a-fA-F\s]*)>/g)].forEach((x, k) => put(a + k, uni(x[1])));
    }
  }
  return out;
}
