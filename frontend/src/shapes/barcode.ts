import { anchor } from '@formai/vector/engine/geometry';
import type { PathData } from '@formai/vector/engine';

export type BarcodeKind = 'qr' | 'ean13' | 'ean8' | 'upca' | 'code128';
export type QrLevel = 'L' | 'M' | 'Q' | 'H';
export interface QrGrid { size: number; dark: Uint8Array }
export interface Bars { runs: number[]; modules: number; guards: ReadonlyArray<readonly [number, number]>; text: string; quiet: readonly [number, number] }

export class BarcodeError extends Error {}

const ALNUM = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ $%*+-./:';
const LEVELS: Record<QrLevel, { bits: number; ecc: number[]; blocks: number[] }> = {
  L: { bits: 1, ecc: [7, 10, 15, 20, 26, 18, 20, 24, 30, 18, 20, 24, 26, 30, 22, 24, 28, 30, 28, 28, 28, 28, 30, 30, 26, 28, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30], blocks: [1, 1, 1, 1, 1, 2, 2, 2, 2, 4, 4, 4, 4, 4, 6, 6, 6, 6, 7, 8, 8, 9, 9, 10, 12, 12, 12, 13, 14, 15, 16, 17, 18, 19, 19, 20, 21, 22, 24, 25] },
  M: { bits: 0, ecc: [10, 16, 26, 18, 24, 16, 18, 22, 22, 26, 30, 22, 22, 24, 24, 28, 28, 26, 26, 26, 26, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28], blocks: [1, 1, 1, 2, 2, 4, 4, 4, 5, 5, 5, 8, 9, 9, 10, 10, 11, 13, 14, 16, 17, 17, 18, 20, 21, 23, 25, 26, 28, 29, 31, 33, 35, 37, 38, 40, 43, 45, 47, 49] },
  Q: { bits: 3, ecc: [13, 22, 18, 26, 18, 24, 18, 22, 20, 24, 28, 26, 24, 20, 30, 24, 28, 28, 26, 30, 28, 30, 30, 30, 30, 28, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30], blocks: [1, 1, 2, 2, 4, 4, 6, 6, 8, 8, 8, 10, 12, 16, 12, 17, 16, 18, 21, 20, 23, 23, 25, 27, 29, 34, 34, 35, 38, 40, 43, 45, 48, 51, 53, 56, 59, 62, 65, 68] },
  H: { bits: 2, ecc: [17, 28, 22, 16, 22, 28, 26, 26, 24, 28, 24, 28, 22, 24, 24, 30, 28, 28, 26, 28, 30, 24, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30], blocks: [1, 1, 2, 4, 4, 4, 5, 6, 8, 8, 11, 11, 16, 16, 18, 16, 19, 21, 25, 25, 25, 34, 30, 32, 35, 37, 40, 42, 45, 48, 51, 54, 57, 60, 63, 66, 70, 74, 77, 81] },
};

const alignCount = (v: number): number => (v === 1 ? 0 : Math.floor(v / 7) + 2);

function rawCodewords(v: number): number {
  const size = v * 4 + 17, n = alignCount(v);
  let bits = size * size - 3 * 64 - 31 - 2 * (size - 16);
  if (n) bits -= (n * n - 3) * 25 - 2 * (n - 2) * 5;
  if (v >= 7) bits -= 36;
  return Math.floor(bits / 8);
}

function alignCentres(v: number): number[] {
  const n = alignCount(v);
  if (!n) return [];
  const last = v * 4 + 10, step = v === 32 ? 26 : Math.ceil((last - 6) / (2 * n - 2)) * 2;
  const out = [6];
  for (let i = n - 2; i >= 0; i--) out.push(last - i * step);
  return out;
}

const EXP = new Uint8Array(512), LOG = new Uint8Array(256);
for (let i = 0, x = 1; i < 255; i++) { EXP[i] = x; EXP[i + 255] = x; LOG[x] = i; x <<= 1; if (x & 0x100) x ^= 0x11d; }
const gf = (a: number, b: number): number => (a && b ? EXP[LOG[a] + LOG[b]] : 0);

function remainder(data: number[], degree: number): number[] {
  let gen = [1];
  for (let i = 0; i < degree; i++) { const next = new Array<number>(gen.length + 1).fill(0); gen.forEach((g, k) => { next[k] ^= g; next[k + 1] ^= gf(g, EXP[i]); }); gen = next; }
  const rem = new Array<number>(degree).fill(0);
  for (const b of data) { const f = b ^ rem[0]; rem.shift(); rem.push(0); for (let i = 0; i < degree; i++) rem[i] ^= gf(gen[i + 1], f); }
  return rem;
}

function segment(text: string): { mode: number; count: number; bits: number[]; widths: [number, number, number] } {
  const bits: number[] = [], put = (v: number, n: number): void => { for (let i = n - 1; i >= 0; i--) bits.push((v >>> i) & 1); };
  if (/^\d+$/.test(text)) {
    for (let i = 0; i < text.length; i += 3) { const s = text.slice(i, i + 3); put(Number(s), s.length * 3 + 1); }
    return { mode: 1, count: text.length, bits, widths: [10, 12, 14] };
  }
  if ([...text].every((c) => ALNUM.includes(c))) {
    for (let i = 0; i < text.length; i += 2) { if (i + 1 < text.length) put(ALNUM.indexOf(text[i]) * 45 + ALNUM.indexOf(text[i + 1]), 11); else put(ALNUM.indexOf(text[i]), 6); }
    return { mode: 2, count: text.length, bits, widths: [9, 11, 13] };
  }
  const bytes = new TextEncoder().encode(text);
  for (const b of bytes) put(b, 8);
  return { mode: 4, count: bytes.length, bits, widths: [8, 16, 16] };
}

export function qrGrid(text: string, level: QrLevel): QrGrid {
  if (!text) throw new BarcodeError('Type what the code should say.');
  const L = LEVELS[level], seg = segment(text);
  let v = 0, capacity = 0, width = 0;
  for (let k = 1; k <= 40; k++) {
    width = seg.widths[k < 10 ? 0 : k < 27 ? 1 : 2];
    capacity = rawCodewords(k) - L.ecc[k - 1] * L.blocks[k - 1];
    if (4 + width + seg.bits.length <= capacity * 8) { v = k; break; }
  }
  if (!v) throw new BarcodeError('This is too long for one QR code. Shorten it or lower the error correction.');
  const bits: number[] = [], put = (x: number, n: number): void => { for (let i = n - 1; i >= 0; i--) bits.push((x >>> i) & 1); };
  put(seg.mode, 4); put(seg.count, width);
  for (const b of seg.bits) bits.push(b);
  put(0, Math.min(4, capacity * 8 - bits.length));
  put(0, (8 - (bits.length % 8)) % 8);
  const data: number[] = [];
  for (let i = 0; i < bits.length; i += 8) data.push(bits.slice(i, i + 8).reduce((a, b) => a * 2 + b, 0));
  for (let pad = 0xec; data.length < capacity; pad ^= 0xec ^ 0x11) data.push(pad);

  const blocks = L.blocks[v - 1], ecc = L.ecc[v - 1], raw = rawCodewords(v), short = Math.floor(raw / blocks), shorts = blocks - (raw % blocks);
  const parts: Array<{ d: number[]; e: number[] }> = [];
  for (let i = 0, at = 0; i < blocks; i++) { const n = short - ecc + (i < shorts ? 0 : 1), d = data.slice(at, at + n); at += n; parts.push({ d, e: remainder(d, ecc) }); }
  const stream: number[] = [];
  for (let i = 0; i <= short - ecc; i++) for (const p of parts) if (i < p.d.length) stream.push(p.d[i]);
  for (let i = 0; i < ecc; i++) for (const p of parts) stream.push(p.e[i]);

  const size = v * 4 + 17, dark = new Uint8Array(size * size), fixed = new Uint8Array(size * size);
  const set = (x: number, y: number, on: boolean | number): void => { dark[y * size + x] = on ? 1 : 0; fixed[y * size + x] = 1; };
  for (let i = 0; i < size; i++) { set(6, i, i % 2 === 0); set(i, 6, i % 2 === 0); }
  for (const [cx, cy] of [[3, 3], [size - 4, 3], [3, size - 4]]) for (let dy = -4; dy <= 4; dy++) for (let dx = -4; dx <= 4; dx++) {
    const x = cx + dx, y = cy + dy, r = Math.max(Math.abs(dx), Math.abs(dy));
    if (x >= 0 && y >= 0 && x < size && y < size) set(x, y, r !== 2 && r !== 4);
  }
  const at = alignCentres(v), end = at.length - 1;
  at.forEach((cx, i) => at.forEach((cy, j) => {
    if ((i === 0 && j === 0) || (i === 0 && j === end) || (i === end && j === 0)) return;
    for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) set(cx + dx, cy + dy, Math.max(Math.abs(dx), Math.abs(dy)) !== 1);
  }));
  const format = (mask: number): void => {
    const word = (L.bits << 3) | mask;
    let rem = word;
    for (let i = 0; i < 10; i++) rem = (rem << 1) ^ ((rem >>> 9) * 0x537);
    const f = ((word << 10) | rem) ^ 0x5412, bit = (i: number): number => (f >>> i) & 1;
    for (let i = 0; i <= 5; i++) set(8, i, bit(i));
    set(8, 7, bit(6)); set(8, 8, bit(7)); set(7, 8, bit(8));
    for (let i = 9; i < 15; i++) set(14 - i, 8, bit(i));
    for (let i = 0; i < 8; i++) set(size - 1 - i, 8, bit(i));
    for (let i = 8; i < 15; i++) set(8, size - 15 + i, bit(i));
    set(8, size - 8, 1);
  };
  format(0);
  if (v >= 7) {
    let rem = v;
    for (let i = 0; i < 12; i++) rem = (rem << 1) ^ ((rem >>> 11) * 0x1f25);
    const w = (v << 12) | rem;
    for (let i = 0; i < 18; i++) { const b = (w >>> i) & 1, a = size - 11 + (i % 3), c = Math.floor(i / 3); set(a, c, b); set(c, a, b); }
  }
  let k = 0;
  for (let right = size - 1; right >= 1; right -= 2) {
    if (right === 6) right = 5;
    for (let n = 0; n < size; n++) for (let j = 0; j < 2; j++) {
      const x = right - j, y = ((right + 1) & 2) === 0 ? size - 1 - n : n;
      if (!fixed[y * size + x] && k < stream.length * 8) { dark[y * size + x] = (stream[k >> 3] >>> (7 - (k & 7))) & 1; k++; }
    }
  }
  const MASKS: ReadonlyArray<(x: number, y: number) => boolean> = [
    (x, y) => (x + y) % 2 === 0, (_, y) => y % 2 === 0, (x) => x % 3 === 0, (x, y) => (x + y) % 3 === 0,
    (x, y) => (Math.floor(x / 3) + Math.floor(y / 2)) % 2 === 0, (x, y) => ((x * y) % 2) + ((x * y) % 3) === 0,
    (x, y) => (((x * y) % 2) + ((x * y) % 3)) % 2 === 0, (x, y) => (((x + y) % 2) + ((x * y) % 3)) % 2 === 0,
  ];
  const apply = (m: number): void => { for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) if (!fixed[y * size + x] && MASKS[m](x, y)) dark[y * size + x] ^= 1; };
  let best = 0, low = Infinity;
  for (let m = 0; m < 8; m++) { apply(m); format(m); const p = penalty(dark, size); if (p < low) { low = p; best = m; } apply(m); }
  apply(best); format(best);
  return { size, dark };
}

function penalty(dark: Uint8Array, size: number): number {
  let score = 0, on = 0;
  for (const turn of [false, true]) for (let a = 0; a < size; a++) {
    const cell = (b: number): number => (b < 0 || b >= size ? 0 : turn ? dark[b * size + a] : dark[a * size + b]);
    for (let b = 0; b < size;) { let n = 1; while (b + n < size && cell(b + n) === cell(b)) n++; if (n >= 5) score += n - 2; b += n; }
    for (let b = -4; b + 7 <= size + 4; b++) {
      if (!(cell(b) && !cell(b + 1) && cell(b + 2) && cell(b + 3) && cell(b + 4) && !cell(b + 5) && cell(b + 6))) continue;
      const clear = (from: number): boolean => [0, 1, 2, 3].every((i) => !cell(from + i));
      if (clear(b - 4) || clear(b + 7)) score += 40;
    }
  }
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const c = dark[y * size + x];
    on += c;
    if (x + 1 < size && y + 1 < size && dark[y * size + x + 1] === c && dark[(y + 1) * size + x] === c && dark[(y + 1) * size + x + 1] === c) score += 3;
  }
  return score + Math.floor(Math.abs((on * 100) / (size * size) - 50) / 5) * 10;
}

/** The outline of the dark modules, one subpath per edge loop, so neighbouring modules share no seam. */
export function gridPath(g: QrGrid): PathData {
  const n = g.size, on = (x: number, y: number): boolean => x >= 0 && y >= 0 && x < n && y < n && g.dark[y * n + x] === 1;
  const next = new Map<number, number[]>(), key = (x: number, y: number): number => y * (n + 1) + x;
  const edge = (a: number, b: number): void => { const l = next.get(a); if (l) l.push(b); else next.set(a, [b]); };
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (on(x, y)) {
    if (!on(x, y - 1)) edge(key(x, y), key(x + 1, y));
    if (!on(x + 1, y)) edge(key(x + 1, y), key(x + 1, y + 1));
    if (!on(x, y + 1)) edge(key(x + 1, y + 1), key(x, y + 1));
    if (!on(x - 1, y)) edge(key(x, y + 1), key(x, y));
  }
  const at = (k: number): [number, number] => [k % (n + 1), Math.floor(k / (n + 1))], out: PathData = [];
  for (const [start, list] of next) while (list.length) {
    const loop: Array<[number, number]> = [];
    let from = start, to = list.pop() as number;
    for (;;) {
      const [ax, ay] = at(from), [bx, by] = at(to), dx = bx - ax, dy = by - ay;
      const p = loop[loop.length - 1], q = loop[loop.length - 2];
      if (p && q && Math.sign(p[0] - q[0]) === dx && Math.sign(p[1] - q[1]) === dy) loop[loop.length - 1] = [bx, by]; else { if (!p) loop.push([ax, ay]); loop.push([bx, by]); }
      if (to === start) break;
      const c = next.get(to) as number[], right = c.findIndex((k) => { const [cx, cy] = at(k); return dx * (cy - by) - dy * (cx - bx) > 0; });
      from = to;
      to = c.splice(right < 0 ? 0 : right, 1)[0];
    }
    loop.pop();
    const [a, b, z] = [loop[0], loop[1], loop[loop.length - 1]];
    if ((a[0] === b[0] && a[0] === z[0]) || (a[1] === b[1] && a[1] === z[1])) loop.shift();
    out.push({ closed: true, pts: loop.map(([x, y]) => anchor(x, y)) });
  }
  return out;
}

const EAN = [[3, 2, 1, 1], [2, 2, 2, 1], [2, 1, 2, 2], [1, 4, 1, 1], [1, 1, 3, 2], [1, 2, 3, 1], [1, 1, 1, 4], [1, 3, 1, 2], [1, 2, 1, 3], [3, 1, 1, 2]];
const FIRST = ['LLLLLL', 'LLGLGG', 'LLGGLG', 'LLGGGL', 'LGLLGG', 'LGGLLG', 'LGGGLL', 'LGLGLG', 'LGLGGL', 'LGGLGL'];

export const checkDigit = (digits: string): number => (10 - ([...digits].reverse().reduce((s, d, i) => s + Number(d) * (i % 2 ? 1 : 3), 0) % 10)) % 10;

function digitsOf(text: string, full: number): string {
  const d = text.replace(/[\s-]/g, '');
  if (!/^\d*$/.test(d) || (d.length !== full && d.length !== full - 1)) throw new BarcodeError(`This code needs ${full - 1} digits, or ${full} with the check digit.`);
  const body = d.slice(0, full - 1), check = String(checkDigit(body));
  if (d.length === full && d[full - 1] !== check) throw new BarcodeError(`The check digit should be ${check}.`);
  return body + check;
}

function ean(digits: string, sets: string, quiet: readonly [number, number], tall: number): Bars {
  const half = sets.length, body = digits.slice(digits.length - half * 2), runs: number[] = [1, 1, 1];
  [...body.slice(0, half)].forEach((d, i) => { const w = EAN[Number(d)]; runs.push(...(sets[i] === 'G' ? [...w].reverse() : w)); });
  runs.push(1, 1, 1, 1, 1);
  for (const d of body.slice(half)) runs.push(...EAN[Number(d)]);
  runs.push(1, 1, 1);
  const modules = half * 14 + 11, middle = 3 + half * 7;
  return { runs, modules, guards: [[0, 3 + tall], [middle, middle + 5], [modules - 3 - tall, modules]], text: digits, quiet };
}

const C128 = ('212222222122222221121223121322131222122213122312132212221213221312231212112232122132122231113222123122123221223211221132221231213212223112312131311222321122321221312212322112322211212123212321232121111323131123131321112313132113132311211313231113231311112133112331132131113123113321133121313121211331231131213113213311213131311123311321331121312113312311332111314111221411431111111224111422121124121421141122141221112214112412122114122411142112142211241211221114413111241112134111111242121142121241114212124112124211411212421112421211212141214121412121111143111341131141114113114311411113411311113141114131311141411131211412211214211232').match(/.{6}/g) as string[];
const C128_STOP = [2, 3, 3, 1, 1, 1, 2];

function code128(text: string): Bars {
  if (!text) throw new BarcodeError('Type what the code should say.');
  if (!/^[\x20-\x7e]+$/.test(text)) throw new BarcodeError('Code 128 takes plain letters, digits and signs, without accents.');
  if (text.length > 80) throw new BarcodeError('Code 128 takes 80 characters at most.');
  const codes: number[] = [];
  let set: 'B' | 'C' | '' = '';
  for (let i = 0; i < text.length;) {
    const run = (/^\d*/.exec(text.slice(i)) as RegExpExecArray)[0].length, edge = i === 0 || i + run === text.length;
    const useC = set === 'C' ? run >= 2 : run % 2 === 0 && (run >= 6 || (edge && run >= 4) || (run === 2 && text.length === 2));
    if (useC) {
      if (set !== 'C') { codes.push(set ? 99 : 105); set = 'C'; }
      codes.push(Number(text.slice(i, i + 2))); i += 2;
    } else {
      if (set !== 'B') { codes.push(set ? 100 : 104); set = 'B'; }
      codes.push(text.charCodeAt(i) - 32); i++;
    }
  }
  codes.push(codes.reduce((s, c, i) => s + c * Math.max(1, i), 0) % 103);
  const runs = [...codes.flatMap((c) => [...C128[c]].map(Number)), ...C128_STOP];
  return { runs, modules: runs.reduce((a, b) => a + b, 0), guards: [], text, quiet: [10, 10] };
}

export function barsOf(kind: Exclude<BarcodeKind, 'qr'>, text: string): Bars {
  if (kind === 'code128') return code128(text);
  if (kind === 'ean8') return ean(digitsOf(text, 8), 'LLLL', [7, 7], 0);
  if (kind === 'upca') { const d = digitsOf(text, 12); return { ...ean(`0${d}`, 'LLLLLL', [9, 9], 7), text: d }; }
  const d = digitsOf(text, 13);
  return ean(d, FIRST[Number(d[0])], [11, 7], 0);
}
