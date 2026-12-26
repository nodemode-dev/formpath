import { signedUrl } from './signed-url';
import { keyHeaders, streamTicket } from './window-key';

export interface Capabilities { name: string; version: string; desktop: boolean; dataDir: string; libraryDir: string; fonts: boolean }
export interface LibraryItem { name: string; modified: number; size: number }
export interface OpenedProject { session: string; name: string; manifest: Record<string, unknown>; images: Record<string, string>; version?: string }
export interface LibraryFolder { folder: string; default: string; custom: boolean; fixed: boolean; synced: Array<{ label: string; base: string; suggested: string }> }
export interface FilePart { name: string; blob: Blob }
export interface FontInfo { id: string; family: string; style: string; full: string; postscript: string; variable?: boolean; aliases?: string[] }
export interface ColorProfileInfo { id: string; name: string; space: string; class: string; size: number; source: 'builtin' | 'user' | 'system' }
export interface SpellHit { word: string; suggestions: string[] }
export interface SimilarFont { id: string; family: string; style: string; score: number }
export interface FontOutlines { key: string; upm: number; whole: boolean; glyphs: Record<string, Array<string | number>>; chars?: Record<string, string> }
export interface LlmProvider { id: string; kind: 'preset' | 'custom'; name: string; base_url: string; model: string; hasKey: boolean; last4?: string; editable: boolean }
export interface LlmStatus { configured: boolean; active: string; baseUrl: string; model: string; hasKey: boolean; keyError: string; store: 'system' | 'file'; vision?: boolean; assistant: boolean; providers: LlmProvider[] }
export interface LlmChange { provider: string; baseUrl?: string; model: string; key?: string | null; forgetKey?: boolean; vision?: boolean; name?: string; assistant?: boolean }
export interface BridgeItem { id: string; name: string; arguments: Record<string, unknown>; inapp?: boolean; once?: boolean }
export const asksEachTime = (item: BridgeItem): boolean => item.name === '__consent__' && item.arguments?.each === true;
export function consentOffers(item: BridgeItem): Array<'deny' | 'once' | 'always'> {
  const listed = Array.isArray(item.arguments?.answers) ? (item.arguments.answers as unknown[]) : ['deny', 'always'];
  const each = asksEachTime(item);
  return listed.filter((x): x is 'deny' | 'once' | 'always' => x === 'deny' || x === 'once' || (x === 'always' && !each));
}
export type LinkKind = 'vector' | 'picture' | 'layout';
export interface LinkAddress { app: string; document: string; object: string }
export interface LinkPlaced { back: LinkAddress; board?: { x: number; y: number; w: number; h: number }; marks?: Array<[string, number, number]> }
export interface LinkKept { document?: LinkAddress; objects?: Array<[string, LinkPlaced]> }
export interface LinkApp { app: string; name: string; running: boolean; accepts: Array<{ kind: string; formats: string[] }> }
export interface LinkParcel { id: string; from: string; kind: string; title: string; files: Array<{ name: string; format: string }>; back: LinkAddress | null; returned: boolean }
export interface DrawingPages { pages: Array<{ svg: string; width: number; height: number; unit: string }>; warnings: string[] }
const BRIDGE_HEADER = 'X-Formpath-Bridge';

export class ApiError extends Error {
  constructor(message: string, readonly status: number) { super(message); }
}

async function request(path: string, init?: RequestInit): Promise<Response> {
  let res: Response;
  try { res = await fetch(`/api${path}`, { ...init, headers: { ...keyHeaders(), ...((init?.headers as Record<string, string> | undefined) ?? {}) } }); } catch {
    throw new ApiError('The formpath engine is not reachable. Start it with ./formpath boot.', 0);
  }
  if (!res.ok) {
    let detail = res.statusText || `Request failed (${res.status})`;
    try { const j = (await res.json()) as { detail?: unknown }; if (typeof j.detail === 'string') detail = j.detail; } catch { detail = res.statusText || detail; }
    throw new ApiError(detail, res.status);
  }
  return res;
}

function form(fields: Record<string, string>, files: FilePart[] = [], key = 'files'): FormData {
  const f = new FormData();
  for (const [k, v] of Object.entries(fields)) f.append(k, v);
  for (const part of files) f.append(key, part.blob, part.name);
  return f;
}
const json = async <T>(r: Response): Promise<T> => (await r.json()) as T;

const engineWatch: { up: boolean | null; subs: Set<(up: boolean) => void>; timer: number } = { up: null, subs: new Set(), timer: 0 };
function noteEngine(up: boolean): void {
  if (engineWatch.up === up) return;
  engineWatch.up = up;
  for (const f of [...engineWatch.subs]) f(up);
}
export const engineStatus = {
  get up(): boolean | null { return engineWatch.up; },
  subscribe(f: (up: boolean) => void): () => void {
    engineWatch.subs.add(f);
    if (!engineWatch.timer && typeof window !== 'undefined') engineWatch.timer = window.setInterval(() => { if (!document.hidden) void api.capabilities(); }, 5000);
    return () => { engineWatch.subs.delete(f); };
  },
};

export const api = {
  async capabilities(): Promise<Capabilities | null> { try { const c = await json<Capabilities>(await request('/capabilities')); noteEngine(true); return c; } catch { noteEngine(false); return null; } },
  async notices(): Promise<string> { return (await request('/notices')).text(); },
  async library(): Promise<LibraryItem[]> { return json<LibraryItem[]>(await request('/projects')); },
  async save(name: string, manifest: object, files: FilePart[], base = ''): Promise<{ name: string; path: string; version?: string; conflict?: boolean; kept?: string }> {
    return json(await request('/projects/save', { method: 'POST', body: form({ name, manifest: JSON.stringify(manifest), base }, files) }));
  },
  async libraryFolder(): Promise<LibraryFolder | null> { try { return await json<LibraryFolder>(await request('/projects/folder')); } catch { return null; } },
  async setLibraryFolder(folder: string, move: boolean): Promise<LibraryFolder & { moved: number }> {
    return json(await request('/projects/folder', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ folder, move }) }));
  },
  async package(manifest: object, files: FilePart[], root = ''): Promise<Blob> { return (await request('/projects/package', { method: 'POST', body: form({ manifest: JSON.stringify(manifest), ...(root ? { root } : {}) }, files) })).blob(); },
  async packageFull(fields: Record<string, string>, files: FilePart[], fontFiles: FilePart[] = []): Promise<Response> {
    const body = form(fields, files);
    for (const part of fontFiles) body.append('font_files', part.blob, part.name);
    return request('/projects/package-full', { method: 'POST', body });
  },
  async openLibrary(name: string): Promise<OpenedProject> { return json(await request(`/projects/library/${encodeURIComponent(name)}`)); },
  async deleteLibrary(name: string): Promise<void> { await request(`/projects/library/${encodeURIComponent(name)}`, { method: 'DELETE' }); },
  async importProject(files: File[], paths: string[] = []): Promise<OpenedProject> {
    const f = new FormData();
    files.forEach((file, i) => { f.append('files', file, file.name); if (paths.length) f.append('paths', paths[i] ?? file.name); });
    return json(await request('/projects/import', { method: 'POST', body: f }));
  },
  async fetchAsset(url: string): Promise<Blob> { return (await request(url.replace(/^\/api/, ''))).blob(); },
  async exportFile(blob: Blob, name: string): Promise<string> { return (await json<{ path: string }>(await request('/io/export', { method: 'POST', body: form({ name }, [{ name, blob }], 'file') }))).path; },

  async actionSets(): Promise<{ folder: string; sets: Array<{ file: string; set: unknown }> }> { return json(await request('/actions/list', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' })); },
  async saveActionSet(name: string, set: unknown): Promise<{ path: string }> { return json(await request('/actions/save', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name, set }) })); },
  async deleteActionSet(name: string): Promise<void> { await request('/actions/delete', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name }) }); },
  async listFolder(folder: string, kinds: string[], dirs = false): Promise<{ folder: string; parent?: string; dirs?: string[]; files: Array<{ name: string; path: string; size: number; mtime?: number }> }> { return json(await request('/files/list', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ folder, kinds, dirs }) })); },
  async readFile(path: string): Promise<Blob> { return (await request('/files/read', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ path }) })).blob(); },
  async readFileInfo(path: string): Promise<{ blob: Blob; name: string; path: string; size: number; mtime: number }> {
    const r = await request('/files/read', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ path }) });
    const h = (k: string): string => decodeURIComponent(r.headers.get(k) ?? '');
    return { blob: await r.blob(), name: h('X-Formpath-Name') || path.split(/[\\/]/).pop() || path, path: h('X-Formpath-Path') || path, size: Number(r.headers.get('X-Formpath-Size') ?? 0), mtime: Number(r.headers.get('X-Formpath-Mtime') ?? 0) };
  },
  async statFiles(paths: string[]): Promise<Array<{ path: string; exists: boolean; size: number; mtime: number }>> { return (await json<{ files: Array<{ path: string; exists: boolean; size: number; mtime: number }> }>(await request('/files/stat', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ paths }) }))).files; },
  async writeFile(folder: string, name: string, blob: Blob, unique = false): Promise<string> { return (await json<{ path: string }>(await request('/files/write', { method: 'POST', body: form({ folder, name, ...(unique ? { unique: 'true' } : {}) }, [{ name, blob }], 'file') }))).path; },

  async colorProfiles(): Promise<ColorProfileInfo[]> { return (await json<{ profiles: ColorProfileInfo[] }>(await request('/color/profiles'))).profiles; },
  async colorUpload(file: File): Promise<ColorProfileInfo> { const f = new FormData(); f.append('file', file, file.name); return json(await request('/color/profiles', { method: 'POST', body: f })); },
  async colorProfileBytes(id: string): Promise<Uint8Array> { return new Uint8Array(await (await request(`/color/profiles/${encodeURIComponent(id)}/bytes`)).arrayBuffer()); },
  async colorDisplayProfile(): Promise<(ColorProfileInfo & { via: string }) | null> { return (await json<{ profile: (ColorProfileInfo & { via: string }) | null }>(await request('/color/display-profile'))).profile; },
  async colorLut(kind: 'rgb-to-cmyk' | 'cmyk-to-rgb' | 'proof' | 'preserve', body: Record<string, unknown>): Promise<Uint8Array> {
    return new Uint8Array(await (await request(`/color/lut/${kind}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })).arrayBuffer());
  },
  async spellCheck(words: string[], lang: string): Promise<SpellHit[]> { return (await json<{ unknown: SpellHit[] }>(await request('/spell/check', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ words, lang }) }))).unknown; },
  async spellDictionary(): Promise<string[]> { return (await json<{ words: string[] }>(await request('/spell/dictionary'))).words; },
  async spellDictionaryEdit(add: string[], remove: string[] = []): Promise<string[]> { return (await json<{ words: string[] }>(await request('/spell/dictionary', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ add, remove }) }))).words; },
  async similarFonts(id: string, limit = 10): Promise<SimilarFont[]> { try { return (await json<{ fonts: SimilarFont[] }>(await request(`/fonts/similar?id=${encodeURIComponent(id)}&limit=${limit}`))).fonts; } catch { return []; } },
  async fonts(): Promise<FontInfo[]> { try { return await json<FontInfo[]>(await request('/fonts')); } catch { return []; } },
  async coverFont(cp: number, prefer: string[] = []): Promise<{ family: string; style: string } | null> { try { return await json<{ family: string; style: string }>(await request(`/fonts/cover?cp=${cp}&prefer=${encodeURIComponent(prefer.filter((p) => !p.includes(',')).join(','))}`)); } catch { return null; } },
  async findFont(family: string, style: string): Promise<FontInfo | null> { try { return await json<FontInfo>(await request(`/fonts/find?family=${encodeURIComponent(family)}&style=${encodeURIComponent(style)}`)); } catch (e) { if (e instanceof ApiError && e.status === 404) return null; throw e; } },
  async fontFile(id: string): Promise<ArrayBuffer> { return (await request(`/fonts/file/${encodeURIComponent(id)}`)).arrayBuffer(); },
  async subsetFont(src: { id: string } | { bytes: ArrayBuffer }, gids: number[], axes: Record<string, number>): Promise<{ data: Uint8Array; cff: boolean } | null> {
    const body = new FormData();
    body.append('gids', JSON.stringify(gids));
    body.append('axes', JSON.stringify(axes));
    if ('id' in src) body.append('font_id', src.id); else body.append('file', new Blob([src.bytes]), 'font.bin');
    try {
      const res = await request('/fonts/subset', { method: 'POST', body });
      return { data: new Uint8Array(await res.arrayBuffer()), cff: res.headers.get('X-Font-Outlines') === 'cff' };
    } catch { return null; }
  },
  async fontOutlines(src: { key: string } | { bytes: Uint8Array }, kind: 'gid' | 'cid' | 'code', ids: number[], enc = ''): Promise<FontOutlines | 'gone' | null> {
    const body = new FormData();
    body.append('ids', JSON.stringify(ids));
    body.append('kind', kind);
    if (enc) body.append('enc', enc);
    if ('key' in src) body.append('key', src.key); else body.append('file', new Blob([src.bytes as BlobPart]), 'font.bin');
    try { return await json<FontOutlines>(await request('/fonts/outlines', { method: 'POST', body })); } catch (e) { return e instanceof ApiError && e.status === 409 ? 'gone' : null; }
  },

  async dwgToDxf(file: Blob): Promise<{ bytes: Uint8Array; converter: string }> {
    const body = new FormData();
    body.append('file', file, 'drawing.dwg');
    const res = await request('/io/dwg/to-dxf', { method: 'POST', body });
    return { bytes: new Uint8Array(await res.arrayBuffer()), converter: res.headers.get('X-Converter') ?? 'a DWG converter' };
  },
  async drawingPages(file: File): Promise<DrawingPages> { return json(await request('/io/vector-import', { method: 'POST', body: form({ name: file.name }, [{ name: file.name, blob: file }], 'file') })); },
  async installDrawingReader(): Promise<void> { await request('/io/vector-import/install', { method: 'POST' }); },

  async linkApps(): Promise<LinkApp[]> { return (await json<{ apps: LinkApp[] }>(await request('/link/apps'))).apps; },
  async linkInbox(): Promise<LinkParcel[]> { return (await json<{ parcels: LinkParcel[] }>(await request('/link/inbox'))).parcels; },
  async linkStart(app: string): Promise<void> { await request('/link/start', post({ app })); },
  async linkSend(to: string, kind: LinkKind, title: string, back: LinkAddress, files: FilePart[]): Promise<{ id: string }> {
    const parcel = { to, kind, title, back, files: files.map((f) => ({ name: f.name, format: f.name.split('.').pop() ?? '' })) };
    return json(await request(back.app === to ? '/link/back' : '/link/send', { method: 'POST', body: form({ parcel: JSON.stringify(parcel) }, files) }));
  },
  async linkTake(id: string): Promise<void> { await request(`/link/inbox/${encodeURIComponent(id)}/take`, { method: 'POST' }); },
  async linkFile(id: string, index: number): Promise<Blob> { return (await request(`/link/inbox/${encodeURIComponent(id)}/files/${index}`)).blob(); },
  async linkRelease(id: string): Promise<void> { await request(`/link/inbox/${encodeURIComponent(id)}/release`, { method: 'POST' }); },
  async linkDrop(id: string): Promise<void> { await request(`/link/inbox/${encodeURIComponent(id)}`, { method: 'DELETE' }); },

  async plugins(): Promise<Array<{ name: string; size: number }>> { try { return await json<Array<{ name: string; size: number }>>(await request('/plugins')); } catch { return []; } },
  async pluginCode(name: string): Promise<string> { return (await request(`/plugins/${encodeURIComponent(name)}`)).text(); },
  async addPlugin(name: string, code: string): Promise<void> { await request(`/plugins/${encodeURIComponent(name)}`, { method: 'PUT', headers: { 'Content-Type': 'text/javascript' }, body: code }); },
  async removePlugin(name: string): Promise<void> { await request(`/plugins/${encodeURIComponent(name)}`, { method: 'DELETE' }); },

  async assistantStep(messages: unknown[], tools = true): Promise<{ content: string; tool_calls: Array<{ id: string; name: string; arguments: string }> }> {
    return json(await request('/llm/chat', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ messages, tools }) }));
  },
  async llmStatus(): Promise<LlmStatus | null> { try { return await json<LlmStatus>(await request('/llm/status')); } catch { return null; } },
  async llmSave(c: LlmChange): Promise<LlmStatus> {
    return json(await request('/llm/settings', { method: 'POST', body: form({ provider: c.provider, model: c.model, ...(c.baseUrl ? { base_url: c.baseUrl } : {}), ...(c.key ? { key: c.key } : {}), ...(c.forgetKey ? { forget_key: 'true' } : {}),
      ...(c.vision !== undefined ? { vision: String(c.vision) } : {}), ...(c.name ? { name: c.name } : {}), ...(c.assistant !== undefined ? { assistant: String(c.assistant) } : {}) }) }));
  },
  async llmAddProvider(name: string, baseUrl: string, model: string, key: string | null): Promise<LlmStatus> {
    return json(await request('/llm/providers', { method: 'POST', body: form({ name, base_url: baseUrl, model, ...(key ? { key } : {}) }) }));
  },
  async llmRemoveProvider(id: string): Promise<LlmStatus> { return json(await request(`/llm/providers/${encodeURIComponent(id)}`, { method: 'DELETE' })); },
  async llmGenerate(system: string, prompt: string, o: { image?: string; temperature?: number; maxTokens?: number } = {}): Promise<{ text: string; model: string }> {
    return json(await request('/llm/generate', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ system, prompt, image: o.image ?? null, temperature: o.temperature ?? 0.8, max_tokens: o.maxTokens ?? 6000 }) }));
  },
  async llmModels(provider?: string): Promise<string[]> { return (await json<{ models: string[] }>(await request(`/llm/models${provider ? `?provider=${encodeURIComponent(provider)}` : ''}`))).models; },

  async nodemodeStatus(target: string): Promise<{ running: boolean; receiver: boolean; detail?: string } | null> {
    try { return await json(await request(`/nodemode/status?target=${encodeURIComponent(target)}`)); } catch { return null; }
  },
  async sendToNodeMode(target: string, title: string, items: unknown[], parts: FilePart[]): Promise<{ placed: boolean; detail?: string; files: Array<{ url: string }> }> {
    return json(await request('/nodemode/send', { method: 'POST', body: form({ target, title, items: JSON.stringify(items) }, parts) }));
  },

  async mcpSession(): Promise<string | null> {
    try { const res = await fetch('/api/mcp/bridge/session', { method: 'POST', cache: 'no-store', headers: keyHeaders() }); return res.ok ? ((await res.json()) as { secret?: string }).secret ?? null : null; } catch { return null; }
  },
  async mcpNext(secret: string, allowed: boolean): Promise<{ status: number; item: BridgeItem | null }> {
    const res = await fetch('/api/mcp/bridge/next', { method: 'POST', cache: 'no-store', headers: { 'Content-Type': 'application/json', ...keyHeaders(), [BRIDGE_HEADER]: secret }, body: JSON.stringify({ allowed, blocked: !allowed, withdrawals: true }) });
    return { status: res.status, item: res.status === 200 ? ((await res.json()) as BridgeItem) : null };
  },
  async mcpResult(secret: string, id: string, result: unknown): Promise<void> { await fetch('/api/mcp/bridge/result', { method: 'POST', headers: { 'Content-Type': 'application/json', ...keyHeaders(), [BRIDGE_HEADER]: secret }, body: JSON.stringify({ id, result }) }); },
  async mcpStop(secret: string): Promise<void> { try { await fetch('/api/mcp/bridge/stop', { method: 'POST', headers: { ...keyHeaders(), [BRIDGE_HEADER]: secret } }); } catch { } },
  async mcpStatus(): Promise<{ live: boolean; allowed: boolean; endpoint: string; tools: number } | null> { try { return await json(await request('/mcp/status')); } catch { return null; } },
  async terminals(): Promise<TerminalInfo[]> { return (await json<{ terminals: TerminalInfo[] }>(await request('/terminal'))).terminals; },
  async openTerminal(cols: number, rows: number, cwd?: string): Promise<TerminalInfo> { return json(await request('/terminal', post({ cols, rows, ...(cwd ? { cwd } : {}) }))); },
  async writeTerminal(id: string, data: string): Promise<void> { await request(`/terminal/${encodeURIComponent(id)}/write`, post({ data })); },
  async readTerminal(id: string, chars = 4000): Promise<{ id: string; alive: boolean; text: string }> { return json(await request(`/terminal/${encodeURIComponent(id)}/read?chars=${chars}`)); },
  async restartTerminal(id: string): Promise<TerminalInfo> { return json(await request(`/terminal/${encodeURIComponent(id)}/restart`, { method: 'POST' })); },
  async closeTerminal(id: string): Promise<void> { await request(`/terminal/${encodeURIComponent(id)}`, { method: 'DELETE' }); },
  async openAgent(kind: AgentProgram, cols: number, rows: number): Promise<TerminalInfo> { return json(await request('/terminal/agent', post({ kind, cols, rows }))); },
  async installAgent(kind: string, cols: number, rows: number): Promise<TerminalInfo> { return json(await request('/terminal/install', post({ kind, cols, rows }))); },
  async agentPrograms(): Promise<Partial<Record<'claude' | AgentProgram, { installed: boolean; version: string | null; install: string; signedIn: boolean | null; finding?: string; said?: string; label?: string; note?: string }>> | null> { try { return await json(await request('/terminal/agents')); } catch { return null; } },
  async claudeStatus(): Promise<ClaudeStatus> { return json(await request('/claude/status')); },
  async claudePrefs(values: Partial<Record<'claudeFolder' | 'claudeFirstMessage' | ProgramPlace, string>>): Promise<Record<string, string>> { return json(await request('/claude/prefs', post(values))); },
  async programPlaces(): Promise<Record<ProgramPlace, string> & { sealBroken: boolean } | null> { try { return await json(await request('/claude/prefs')); } catch { return null; } },
  async dockTourSeen(): Promise<boolean> { return (await json<{ seen?: unknown }>(await request('/claude/tour'))).seen === true; },
  async setDockTourSeen(seen: boolean): Promise<void> { await request('/claude/tour', post({ seen })); },
  async claudeOpen(body: { prompt?: string; cols?: number; rows?: number; fresh?: boolean; resume?: string }): Promise<TerminalInfo> { return json(await request('/claude/open', post(body))); },
  async chatState<T>(): Promise<T> { return json(await request('/claude/chat')); },
  async chatSend(text: string, context = '', note = ''): Promise<void> { await request('/claude/chat/send', post({ text, context, note })); },
  async chatCancel(): Promise<void> { await request('/claude/chat/cancel', { method: 'POST' }); },
  async chatReset(): Promise<void> { await request('/claude/chat/reset', { method: 'POST' }); },
  async chatSessions(): Promise<{ sessions: Array<{ id: string; title: string; modified: number; current: boolean }>; folder: string }> { return json(await request('/claude/chat/sessions')); },
  async chatAdopt(session: string): Promise<void> { await request('/claude/chat/adopt', post({ session })); },
  chatImage(name: string): string { return signedUrl(`/api/claude/chat/image/${encodeURIComponent(name)}`); },
};

export type AgentProgram = 'codex' | 'cursor' | 'antigravity' | 'grok' | 'opencode' | 'ollama';
export type ProgramPlace = 'claudeBin' | 'codexBin' | 'cursorBin' | 'antigravityBin' | 'grokBin' | 'opencodeBin' | 'ollamaBin';
export interface TerminalInfo { id: string; title: string; cwd: string; alive: boolean; kind: 'shell' | 'claude' | AgentProgram }
export interface ClaudeStatus { installed: boolean; path: string | null; version: string | null; install: string; folder: string; terminal: TerminalInfo | null; binNote: string; firstMessage: string }

function post(body: unknown): RequestInit {
  return { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) };
}

export async function socketTo(path: string): Promise<WebSocket> {
  const ticket = await streamTicket().catch(() => '');
  return new WebSocket(`${location.protocol === 'https:' ? 'wss:' : 'ws:'}//${location.host}/api${path}?ticket=${encodeURIComponent(ticket)}`);
}
