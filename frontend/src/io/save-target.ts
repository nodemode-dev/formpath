import { api } from './api';

interface Writable { write(b: Blob): Promise<void>; close(): Promise<void> }
interface SaveHandle { name: string; createWritable(): Promise<Writable> }
type Picker = { showSaveFilePicker?(o: unknown): Promise<SaveHandle> };

export type SaveTarget = { kind: 'path'; path: string; name: string } | { kind: 'handle'; handle: SaveHandle; name: string };

const MIME: Record<string, string> = {
  fpth: 'application/zip', zip: 'application/zip', svg: 'image/svg+xml', pdf: 'application/pdf', ai: 'application/pdf', eps: 'application/postscript', dxf: 'image/vnd.dxf', dwg: 'image/vnd.dwg',
  png: 'image/png', gif: 'image/gif', jpg: 'image/jpeg', jpeg: 'image/jpeg', webp: 'image/webp', bmp: 'image/bmp', psd: 'image/vnd.adobe.photoshop', tif: 'image/tiff', tiff: 'image/tiff', ase: 'application/octet-stream',
};
const DESC: Record<string, string> = { fpth: 'formpath project', zip: 'ZIP archive', svg: 'SVG image', pdf: 'PDF document', ai: 'PDF-compatible Illustrator file', eps: 'EPS file', dxf: 'DXF drawing', dwg: 'DWG drawing', png: 'PNG image', gif: 'GIF image', jpg: 'JPEG image', jpeg: 'JPEG image', webp: 'WebP image', bmp: 'BMP image', psd: 'PSD image', tif: 'TIFF image', tiff: 'TIFF image', ase: 'Swatch exchange file' };

const extOf = (name: string): string => (/\.([a-z0-9]+)$/i.exec(name)?.[1] ?? '').toLowerCase();
const baseOf = (path: string): string => path.split(/[\\/]/).pop() ?? path;
const desktop = (): boolean => '__TAURI_INTERNALS__' in window;

export function canChooseSave(): boolean { return desktop() || typeof (window as unknown as Picker).showSaveFilePicker === 'function'; }

export async function chooseSave(name: string): Promise<SaveTarget | null | undefined> {
  const ext = extOf(name), desc = DESC[ext] ?? `${ext.toUpperCase()} file`;
  if (desktop()) {
    try {
      const { invoke } = await import('@tauri-apps/api/core');
      const path = await invoke<string | null>('plugin:dialog|save', { options: { defaultPath: name, filters: ext ? [{ name: desc, extensions: [ext] }] : [] } });
      if (!path) return null;
      const fixed = ext && extOf(path) !== ext ? `${path}.${ext}` : path;
      return { kind: 'path', path: fixed, name: baseOf(fixed) };
    } catch { return undefined; }
  }
  const p = window as unknown as Picker;
  if (typeof p.showSaveFilePicker !== 'function') return undefined;
  try {
    const handle = await p.showSaveFilePicker({ suggestedName: name, types: ext ? [{ description: desc, accept: { [MIME[ext] ?? 'application/octet-stream']: [`.${ext}`] } }] : undefined });
    return { kind: 'handle', handle, name: handle.name };
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') return null;
    return undefined;
  }
}

export async function writeTo(t: SaveTarget, blob: Blob): Promise<string> {
  if (t.kind === 'path') {
    const cut = Math.max(t.path.lastIndexOf('/'), t.path.lastIndexOf('\\'));
    return api.writeFile(t.path.slice(0, cut), t.path.slice(cut + 1), blob);
  }
  const w = await t.handle.createWritable();
  await w.write(blob);
  await w.close();
  return t.handle.name;
}
