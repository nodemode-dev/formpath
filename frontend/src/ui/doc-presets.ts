import type { Units } from '@formai/vector/engine';

export type PresetTab = 'mobile' | 'web' | 'print' | 'film' | 'art' | 'branding' | 'social';
export interface DocPreset { id: string; tab: PresetTab; label: string; w: number; h: number; units: Units }

export const PRESET_TABS: ReadonlyArray<readonly [PresetTab, string]> = [
  ['mobile', 'Mobile'], ['web', 'Web'], ['print', 'Print'], ['film', 'Film & Video'], ['art', 'Art & Illustration'], ['branding', 'Branding'], ['social', 'Social'],
];

const p = (tab: PresetTab, units: Units, id: string, label: string, w: number, h: number): DocPreset => ({ id, tab, label, w, h, units });

export const DOC_PRESETS: readonly DocPreset[] = [
  p('mobile', 'px', 'mobile', 'Phone', 390, 844), p('mobile', 'px', 'mobile-l', 'Phone', 430, 932), p('mobile', 'px', 'mobile-s', 'Phone', 360, 800),
  p('mobile', 'px', 'tablet', 'Tablet', 820, 1180), p('mobile', 'px', 'tablet-l', 'Tablet', 1024, 1366), p('mobile', 'px', 'watch', 'Watch', 198, 242),
  p('web', 'px', 'web', 'Web', 1920, 1080), p('web', 'px', 'web-l', 'Web', 1440, 900), p('web', 'px', 'web-m', 'Web', 1366, 768), p('web', 'px', 'web-s', 'Web', 1280, 800),
  p('print', 'pt', 'letter', 'Letter', 612, 792), p('print', 'pt', 'legal', 'Legal', 612, 1008), p('print', 'pt', 'tabloid', 'Tabloid', 792, 1224),
  p('print', 'mm', 'a5', 'A5', 148, 210), p('print', 'mm', 'a4', 'A4', 210, 297), p('print', 'mm', 'a3', 'A3', 297, 420),
  p('film', 'px', 'hd', 'HD', 1280, 720), p('film', 'px', 'fhd', 'Full HD', 1920, 1080), p('film', 'px', 'uhd', '4K', 3840, 2160), p('film', 'px', 'vertical', 'Vertical Video', 1080, 1920),
  p('art', 'in', 'poster', 'Poster', 18, 24), p('art', 'in', 'poster-l', 'Poster', 24, 36), p('art', 'in', 'postcard', 'Postcard', 6, 4), p('art', 'px', 'art-square', 'Square', 2000, 2000),
  p('branding', 'in', 'card', 'Business Card', 3.5, 2), p('branding', 'mm', 'card-eu', 'Business Card', 85, 55), p('branding', 'pt', 'letterhead', 'Letterhead', 612, 792),
  p('branding', 'in', 'envelope', 'Mailing Envelope', 9.5, 4.125), p('branding', 'px', 'logo', 'Logo', 1000, 1000), p('branding', 'px', 'icon', 'Icon', 512, 512),
  p('social', 'px', 'square', 'Square Post', 1080, 1080), p('social', 'px', 'portrait-post', 'Portrait Post', 1080, 1350), p('social', 'px', 'story', 'Story', 1080, 1920),
  p('social', 'px', 'wide-post', 'Wide Post', 1200, 628), p('social', 'px', 'channel', 'Channel Banner', 2560, 1440), p('social', 'px', 'profile', 'Profile Picture', 800, 800),
];

export type Background = 'transparent' | 'white' | 'black' | `#${string}`;
/** The settings of a new document. Lengths are in `units`. */
export interface DocSettings { label: string; own?: boolean; w: number; h: number; units: Units; artboards: number; bleed: [number, number, number, number]; bg: Background; mode: 'rgb' | 'cmyk'; ppi: number }
export interface KeptSettings extends DocSettings { id: string }

const RECENT = 'formpath.newDocRecent', SAVED = 'formpath.newDocSaved', KEEP_RECENT = 12;
const UNITS: readonly Units[] = ['pt', 'px', 'mm', 'cm', 'in', 'pc'];

const finite = (v: unknown, lo: number, hi: number, or: number): number => (typeof v === 'number' && Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : or);

function settingsFrom(v: unknown): KeptSettings | null {
  if (!v || typeof v !== 'object') return null;
  const o = v as Record<string, unknown>, units = UNITS.find((u) => u === o.units);
  if (!units || typeof o.id !== 'string' || typeof o.label !== 'string') return null;
  const b = Array.isArray(o.bleed) ? o.bleed : [], bg = String(o.bg);
  return {
    id: o.id, label: o.label.slice(0, 80), own: o.own === true, units, w: finite(o.w, 0.001, 163440, 612), h: finite(o.h, 0.001, 163440, 792), artboards: Math.round(finite(o.artboards, 1, 100, 1)),
    bleed: [0, 1, 2, 3].map((i) => finite(b[i], 0, 1000, 0)) as DocSettings['bleed'],
    bg: bg === 'white' || bg === 'black' || /^#[0-9a-f]{6}$/i.test(bg) ? (bg as Background) : 'transparent', mode: o.mode === 'cmyk' ? 'cmyk' : 'rgb', ppi: finite(o.ppi, 36, 1200, 300),
  };
}

function read(key: string): KeptSettings[] {
  try {
    const list: unknown = JSON.parse(localStorage.getItem(key) ?? '[]');
    return Array.isArray(list) ? list.map(settingsFrom).filter((x): x is KeptSettings => !!x) : [];
  } catch { return []; }
}
function write(key: string, list: KeptSettings[]): boolean {
  try { localStorage.setItem(key, JSON.stringify(list)); return true; } catch { return false; }
}

export const recentSettings = (): KeptSettings[] => read(RECENT);
export const savedSettings = (): KeptSettings[] => read(SAVED);

export function keepRecent(s: DocSettings): void {
  const id = JSON.stringify([s.w, s.h, s.units, s.artboards, s.bleed, s.bg, s.mode, s.ppi]);
  write(RECENT, [{ ...s, id }, ...recentSettings().filter((x) => x.id !== id)].slice(0, KEEP_RECENT));
}
export function keepSaved(s: DocSettings): string | null {
  const id = `s${Date.now().toString(36)}`;
  return write(SAVED, [...savedSettings(), { ...s, own: true, id }]) ? id : null;
}
export function dropSaved(id: string): void { write(SAVED, savedSettings().filter((x) => x.id !== id)); }
