import { toast } from './toast';

export interface DesktopEntryStatus { outcome: 'none' | 'added' | 'updated' | 'kept' | 'off' | 'failed'; appimage: boolean; enabled: boolean; path: string }

let known: DesktopEntryStatus | null = null;

async function call<T>(cmd: string, args?: Record<string, unknown>): Promise<T | null> {
  if (!('__TAURI_INTERNALS__' in window)) return null;
  try {
    const { invoke } = await import('@tauri-apps/api/core');
    return await invoke<T>(cmd, args);
  } catch {
    return null;
  }
}

function told(): boolean {
  try {
    if (sessionStorage.getItem('formpath.desktopEntryTold') === '1') return true;
    sessionStorage.setItem('formpath.desktopEntryTold', '1');
  } catch {
    return false;
  }
  return false;
}

export function desktopEntry(): DesktopEntryStatus | null { return known; }

export async function setDesktopEntry(on: boolean): Promise<DesktopEntryStatus | null> {
  await call('desktop_entry_set', { on });
  known = await call<DesktopEntryStatus>('desktop_entry_status') ?? known;
  return known;
}

export async function announceDesktopEntry(): Promise<DesktopEntryStatus | null> {
  known = await call<DesktopEntryStatus>('desktop_entry_status');
  if (known?.outcome === 'added' && !told()) {
    toast('FormPath was added to your applications menu. You can remove it now or turn this off at any time in Preferences.', 'info', { label: 'Remove', run: () => void setDesktopEntry(false) });
  }
  return known;
}
