const HEADER = 'X-Formpath-Window-Key';
const STORE = 'formpath-window-key';
const CLAIM_STORE = 'formpath-window-claim';

let key = '';
let signing: Uint8Array | null = null;

function remembered(): string {
  try { return sessionStorage.getItem(STORE) ?? ''; } catch { return ''; }
}

function remember(value: string): void {
  try { sessionStorage.setItem(STORE, value); } catch { return; }
}

function forget(): void {
  try { sessionStorage.removeItem(STORE); } catch { return; }
}

function takeClaimCode(): string {
  try { sessionStorage.removeItem(CLAIM_STORE); } catch { void 0; }
  const found = /(?:^#|&)claim=([A-Za-z0-9_-]*)/.exec(location.hash);
  if (!found) return '';
  const rest = location.hash.replace(/(?:^#|&)claim=[A-Za-z0-9_-]*/, '').replace(/^#?&/, '#').replace(/^#$/, '');
  history.replaceState(history.state, '', location.pathname + location.search + rest);
  return found[1].length >= 16 ? found[1] : '';
}

async function claimKey(code: string): Promise<void> {
  if (!code) return;
  try {
    const res = await fetch('/api/window/key', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ code }) });
    const body = res.ok ? await res.json() as { key?: unknown } : {};
    if (typeof body.key === 'string' && body.key) { key = body.key; remember(key); }
  } catch { key = ''; }
}

async function loadSigningKey(): Promise<void> {
  try {
    const res = await fetch('/api/window/signing-key', { method: 'POST', headers: keyHeaders() });
    const body = res.ok ? await res.json() as { key?: unknown } : {};
    if (typeof body.key !== 'string' || !body.key) return;
    const raw = atob(body.key.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - (body.key.length % 4)) % 4));
    signing = Uint8Array.from(raw, (c) => c.charCodeAt(0));
  } catch { signing = null; }
}

export async function loadWindowKey(): Promise<void> {
  const holder = window as unknown as { __FORMPATH_WINDOW_KEY?: unknown };
  const given = holder.__FORMPATH_WINDOW_KEY;
  delete holder.__FORMPATH_WINDOW_KEY;
  const code = takeClaimCode();
  if (typeof given === 'string' && given) key = given;
  else {
    key = remembered();
    if (!key || !await streamTicket().catch(() => '')) { key = ''; forget(); await claimKey(code); }
  }
  if (key) await loadSigningKey();
}

export const windowKey = (): string => key;

export const signingKey = (): Uint8Array | null => signing;

export const keyHeaders = (): Record<string, string> => (key ? { [HEADER]: key } : {});

export async function streamTicket(): Promise<string> {
  const res = await fetch('/api/window/ticket', { method: 'POST', headers: keyHeaders() });
  if (!res.ok) return '';
  const body = await res.json() as { ticket?: unknown };
  return typeof body.ticket === 'string' ? body.ticket : '';
}
