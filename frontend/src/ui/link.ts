import { findNode, nodeLabel } from '@formai/vector/engine/doc';
import type { Doc, Engine } from '@formai/vector/engine';
import type { Project } from '@formai/vector/engine/project';
import { askForm } from '@formai/vector/ui/kit';
import { api, type FilePart, type LinkAddress, type LinkApp, type LinkKept, type LinkKind, type LinkParcel } from '../io/api';
import { homeOf, outgoing, outgoingWhole, pictureDoc, placeArrived, readAddress, replaceSent, writeAddress, type Arrived, type SendScope } from '../io/form-link';
import { exportPdf } from '../io/pdf';
import { exportRaster } from '../io/raster';
import { exportSvg, importSvg } from '../io/svg';
import { VERSION } from '../version';
import { holdNotice, toast } from './toast';

const EVERY = 4000, OPEN_WAIT = 60000, HELD = 3;
const PICTURES = ['png', 'tiff', 'psd'];
const MIME: Record<string, string> = { svg: 'image/svg+xml', png: 'image/png', tiff: 'image/tiff', psd: 'image/vnd.adobe.photoshop', fpth: 'application/zip' };
const KINDS: ReadonlyArray<readonly [LinkKind, string]> = [['vector', 'Vector artwork'], ['picture', 'Picture (PNG)'], ['layout', 'Page layout (PDF)']];
const message = (err: unknown): string => (err instanceof Error ? err.message : String(err));
const plain = (s: string): string => s.replace(/[\p{Cc}\p{Cs}\u061c\u200e\u200f\u202a-\u202e\u2066-\u2069]+/gu, ' ').trim().slice(0, 120);

export interface LinkDeps {
  engine: Engine;
  zip(p: Project): Promise<Blob>;
  readFpth(data: ArrayBuffer): Promise<Arrived>;
  open(f: File): Promise<void>;
  place(f: File): Promise<string | null>;
  faces(doc: Doc): void;
  endTyping(): void;
}
export interface LinkResult { ok: boolean; text: string; data?: Record<string, unknown> }

export class FormLinks {
  apps: LinkApp[] = [];
  onChange: (() => void) | null = null;
  private parcels: LinkParcel[] = [];
  private readonly notices = new Map<string, { key: string; close: () => void }>();
  private readonly documents = new WeakMap<Project, LinkAddress>();
  private readonly objects = new WeakMap<Project, Map<string, LinkAddress>>();
  private readonly busy = new Set<string>();
  private readonly closed = new Set<string>();
  private asking: Promise<void> | null = null;

  constructor(private readonly deps: LinkDeps) {}

  start(): void {
    void this.look();
    window.setInterval(() => { if (!document.hidden) void this.look(); }, EVERY);
    document.addEventListener('visibilitychange', () => { if (!document.hidden) void this.look(); });
    this.deps.engine.on('projects', () => this.show());
  }

  look(): Promise<void> {
    this.asking ??= (async () => {
      const [apps, parcels] = await Promise.all([api.linkApps(), api.linkInbox()]);
      const changed = JSON.stringify(apps) !== JSON.stringify(this.apps);
      this.apps = apps;
      this.parcels = [...parcels.filter((p) => !this.closed.has(p.id)), ...this.parcels.filter((p) => this.busy.has(p.id) && !parcels.some((x) => x.id === p.id))];
      this.show();
      if (changed) this.onChange?.();
    })().catch(() => undefined).finally(() => { this.asking = null; });
    return this.asking;
  }

  kindsFor(app: LinkApp): Array<readonly [LinkKind, string]> {
    const takes = (kind: LinkKind, formats: string[]): boolean => app.accepts.some((a) => a.kind === kind && (!a.formats.length || a.formats.some((f) => formats.includes(f))));
    return KINDS.filter(([k]) => takes(k, k === 'vector' ? ['svg', 'fpth'] : k === 'picture' ? ['png'] : ['pdf']));
  }

  targets(): LinkApp[] { return this.apps.filter((a) => this.kindsFor(a).length).sort((a, b) => Number(b.running) - Number(a.running)); }
  labelOf(a: LinkApp): string { return a.running ? a.name : `${a.name} (Open First)`; }
  private nameOf(app: string): string { return this.apps.find((a) => a.app === app)?.name ?? app; }

  returnAddress(p: Project | null = this.deps.engine.current): { back: LinkAddress; ids: string[] | null } | null {
    if (!p) return null;
    const placed = this.objects.get(p), ids = this.deps.engine.targetIds();
    for (const id of ids) { const back = placed?.get(id); if (back) return { back, ids: [id] }; }
    const back = this.documents.get(p);
    if (back) return { back, ids: null };
    const alive = [...(placed ?? [])].filter(([id]) => !!findNode(p.doc, id));
    return alive.length === 1 ? { back: alive[0][1], ids: [alive[0][0]] } : null;
  }
  returnLabel(): string { const r = this.returnAddress(); return r ? `Send Back to ${this.nameOf(r.back.app)}` : 'Send Back'; }

  keep(p: Project): LinkKept | undefined {
    const document = this.documents.get(p), objects = [...(this.objects.get(p) ?? [])];
    return document || objects.length ? { ...(document ? { document } : {}), ...(objects.length ? { objects } : {}) } : undefined;
  }
  restore(p: Project, v: LinkKept | undefined): void {
    if (v?.document) this.documents.set(p, v.document);
    if (v?.objects?.length) this.objects.set(p, new Map(v.objects));
  }

  private async filesOf(q: Project, kind: LinkKind, formats: string[]): Promise<FilePart[]> {
    const wants = (f: string): boolean => !formats.length || formats.includes(f), name = q.name.replace(/[\\/:*?"<>|\u0000-\u001f\u007f-\u009f\u061c\u200e\u200f\u202a-\u202e\u2066-\u2069]+/g, '-').replace(/\.{2,}/g, '.').slice(0, 50).replace(/^[. ]+|[. ]+$/g, '') || 'Artwork';
    const file = (ext: string, blob: Blob): FilePart => ({ name: `${name}.${ext}`, blob });
    if (kind === 'layout') return [file('pdf', await exportPdf(q, { artboards: [0], preserve: false, ppi: q.doc.rasterPpi || 300, version: VERSION, notes: (n) => toast(n) }))];
    if (kind === 'picture') { const a = q.doc.artboards[0]; return [file('png', await exportRaster(q, { region: { x: a.x, y: a.y, w: a.w, h: a.h }, scale: 2, format: 'png', quality: 1, transparent: true, bg: a.bg ?? null }))]; }
    const out: FilePart[] = [];
    if (wants('svg')) out.push(file('svg', new Blob([await exportSvg(q, { artboard: 0, outlineText: false, preserve: false, precision: 3 })], { type: 'image/svg+xml' })));
    if (wants('fpth')) out.push(file('fpth', await this.deps.zip(q)));
    return out;
  }

  private async ready(app: LinkApp): Promise<LinkApp> {
    if (app.running) return app;
    await api.linkStart(app.app);
    toast(`Opening ${app.name}. The artwork goes to it as soon as it is ready.`);
    const until = Date.now() + OPEN_WAIT;
    while (Date.now() < until) {
      await new Promise((r) => window.setTimeout(r, 1000));
      await this.look();
      const now = this.apps.find((a) => a.app === app.app);
      if (now?.running) return now;
    }
    throw new Error(`${app.name} has not started. Open it, then send again.`);
  }

  async send(app: LinkApp, kind: LinkKind, scope: SendScope, artboard: number, ids?: string[]): Promise<LinkResult> {
    const { engine } = this.deps, p = engine.current;
    this.deps.endTyping();
    if (!p) return { ok: false, text: 'No document is open.' };
    if (!this.kindsFor(app).some(([k]) => k === kind)) return { ok: false, text: `${app.name} does not take that kind of artwork.` };
    const out = outgoing(engine, scope, artboard, ids);
    if (!out) return { ok: false, text: scope === 'selection' ? 'Select something to send first.' : 'There is nothing on this artboard to send.' };
    const to = await this.ready(app);
    const files = await this.filesOf(out.part, kind, to.accepts.find((a) => a.kind === kind)?.formats ?? []);
    const title = scope === 'selection' && out.sent.ids.length === 1 ? nodeLabel(findNode(p.doc, out.sent.ids[0]) ?? p.doc.layers[0]) : out.part.name;
    const r = await api.linkSend(to.app, kind, plain(title), writeAddress(p, out.sent), files);
    return { ok: true, text: `Sent to ${to.name}. It asks there before anything opens.`, data: { parcel: r.id, app: to.app, kind, files: files.map((f) => f.name) } };
  }

  async sendBack(): Promise<LinkResult> {
    const { engine } = this.deps, p = engine.current, at = this.returnAddress(p);
    this.deps.endTyping();
    if (!p || !at) return { ok: false, text: 'Nothing here came from another app, so there is nowhere to send it back to.' };
    const out = at.ids ? outgoing(engine, 'selection', 0, at.ids)?.part : outgoingWhole(p);
    if (!out) return { ok: false, text: 'There is nothing to send back.' };
    const files = await this.filesOf(out, 'vector', []), name = this.nameOf(at.back.app);
    const r = await api.linkSend(at.back.app, 'vector', plain(at.ids ? nodeLabel(findNode(p.doc, at.ids[0]) ?? p.doc.layers[0]) : p.name), at.back, files);
    return { ok: true, text: `Sent back to ${name}.`, data: { parcel: r.id, app: at.back.app, files: files.map((f) => f.name) } };
  }

  async ask(app: LinkApp): Promise<void> {
    const { engine } = this.deps, p = engine.current, kinds = this.kindsFor(app);
    if (!p || !kinds.length) return;
    const board = p.doc.artboards[p.activeArtboard]?.name ?? '';
    const v = await askForm(`Send to ${app.name}`, [
      { kind: 'select', key: 'scope', label: 'Send', value: engine.hasSelection ? 'selection' : 'artboard', choices: [...(engine.hasSelection ? [['selection', 'Selection'] as const] : []), ['artboard', p.doc.artboards.length > 1 ? `Artboard ${board}` : 'Artboard']] },
      { kind: 'select', key: 'as', label: 'As', value: kinds[0][0], choices: kinds },
      { kind: 'note', text: app.running ? `${app.name} asks before it opens what you send, and can send it back.` : `${app.name} is not running. It opens first, then gets the artwork.` },
    ], { ok: app.running ? 'Send' : 'Open First' });
    if (!v) return;
    await this.say(() => this.send(app, String(v.as) as LinkKind, v.scope === 'selection' ? 'selection' : 'artboard', p.activeArtboard));
  }

  async say(run: () => Promise<LinkResult>): Promise<void> {
    await this.deps.engine.task(async () => { try { const r = await run(); toast(r.text, r.ok ? 'info' : 'error'); } catch (err) { toast(message(err), 'error'); } });
  }

  waiting(): LinkParcel[] { return this.parcels; }

  private homeFor(p: LinkParcel): Project | null {
    const sent = p.returned && p.back ? readAddress(p.back.object) : null;
    return p.back && sent ? homeOf(this.deps.engine, p.back, sent) : null;
  }

  private show(): void {
    const live = new Set(this.parcels.map((p) => p.id));
    for (const [id, n] of [...this.notices]) if (!live.has(id)) { n.close(); this.notices.delete(id); }
    for (const p of this.parcels.slice(0, HELD)) {
      const home = this.homeFor(p), canPlace = !!this.deps.engine.current, key = `${home?.id ?? ''}|${canPlace}`, was = this.notices.get(p.id);
      if (was?.key === key) continue;
      was?.close();
      const title = p.title || p.files[0]?.name || p.kind, from = this.nameOf(p.from);
      const text = p.returned ? `${from} sent back ${title}.` : `${from} sent ${title}.`;
      const act = (label: string, run: () => Promise<boolean>): { label: string; run: () => void } => ({ label, run: () => void this.settle(p, run) });
      const close = holdNotice(text, [
        ...(home ? [act('Replace Original', () => this.replace(p))] : []),
        act('Open', () => this.open(p)),
        ...(canPlace && !home ? [act('Place', () => this.place(p))] : []),
        { label: 'Decline', run: () => void this.finish(p, async () => true) },
      ]);
      this.notices.set(p.id, { key, close });
    }
  }

  private settle(p: LinkParcel, run: () => Promise<boolean>): Promise<void> {
    return this.finish(p, () => this.deps.engine.task(async () => {
      await api.linkTake(p.id);
      let done = false;
      try { done = await run(); } finally { if (!done) await api.linkRelease(p.id).catch(() => undefined); }
      return done;
    }));
  }

  private async finish(p: LinkParcel, run: () => Promise<boolean>): Promise<void> {
    if (this.busy.has(p.id)) return;
    this.busy.add(p.id);
    try {
      if (!(await run())) return;
      this.closed.add(p.id);
      this.parcels = this.parcels.filter((x) => x.id !== p.id);
      this.show();
      await api.linkDrop(p.id);
    } catch (err) { this.closed.delete(p.id); toast(message(err), 'error'); void this.look(); } finally { this.busy.delete(p.id); }
  }

  private async fileOf(p: LinkParcel): Promise<{ file: File; format: string }> {
    const best = ['fpth', 'svg', ...PICTURES].map((f) => p.files.find((x) => x.format === f)).find((x) => !!x);
    if (!best) throw new Error(`formpath cannot read what ${this.nameOf(p.from)} sent.`);
    const blob = await api.linkFile(p.id, p.files.indexOf(best)), ext = best.format;
    const stem = (p.title || best.name.replace(/\.[^.]+$/, '')).replace(/[\\/:*?"<>|]+/g, '-');
    return { file: new File([blob], `${stem}.${ext}`, { type: MIME[ext] ?? blob.type }), format: ext };
  }

  private async read(file: File, format: string): Promise<Arrived> {
    const name = file.name.replace(/\.[^.]+$/, '');
    if (format === 'fpth') return this.deps.readFpth(await file.arrayBuffer());
    if (format === 'svg') { const r = await importSvg(await file.text(), name); return { doc: r.doc, assets: r.assets }; }
    if (format !== 'png') throw new Error('Only a PNG picture can replace the original. Open it instead.');
    const b = await createImageBitmap(file), w = b.width, h = b.height;
    b.close();
    return pictureDoc(file, w, h, name);
  }

  async open(p: LinkParcel): Promise<boolean> {
    const { engine } = this.deps, before = new Set(engine.projects.map((x) => x.id)), { file } = await this.fileOf(p);
    await this.deps.open(file);
    const made = engine.projects.find((x) => !before.has(x.id));
    if (!made) return false;
    if (p.back && !p.returned) this.documents.set(made, p.back);
    engine.emit('projects', null);
    return true;
  }

  async place(p: LinkParcel): Promise<boolean> {
    const { engine } = this.deps, { file, format } = await this.fileOf(p), home = engine.current;
    if (!home) return false;
    let id: string | null = null;
    if (format === 'fpth' || format === 'svg') {
      const from = await this.read(file, format);
      id = placeArrived(engine, from, `Place from ${this.nameOf(p.from)}`, p.title || file.name);
      this.deps.faces(from.doc);
    } else id = await this.deps.place(file);
    if (!id) { toast('There is nothing in it to place.', 'error'); return false; }
    if (p.back && !p.returned) this.objects.set(home, new Map([...(this.objects.get(home) ?? []), [id, p.back]]));
    engine.emit('selection', null);
    return true;
  }

  async replace(p: LinkParcel): Promise<boolean> {
    const { engine } = this.deps, home = this.homeFor(p), sent = readAddress(p.back?.object);
    if (!home || !sent) { toast('The original is no longer open. Open its document, or choose Open.', 'error'); return false; }
    const { file, format } = await this.fileOf(p), from = await this.read(file, format);
    this.deps.endTyping();
    const ids = replaceSent(engine, home, sent, from, `Replace from ${this.nameOf(p.from)}`, PICTURES.includes(format));
    if (!ids.length) { toast('There is nothing in it to place.', 'error'); return false; }
    this.deps.faces(from.doc);
    engine.repaint();
    toast('Replaced the original. Undo brings it back.');
    return true;
  }

  async tool(a: Record<string, unknown>): Promise<LinkResult> {
    await this.look();
    const app = this.targets().find((x) => x.app === a.app || x.name.toLowerCase() === String(a.app ?? '').toLowerCase());
    if (a.back === true) return this.returnAddress() ? this.sendBack() : { ok: false, text: 'Nothing here came from another app, so there is nowhere to send it back to.' };
    if (!app) return { ok: false, text: `No Form app called ${String(a.app ?? '')} takes artwork here. form_apps lists the ones that do.` };
    if (!app.running) return { ok: false, text: `${app.name} is not running. Ask the person to open it, or to choose it in File > Send To, then retry.` };
    const kinds = this.kindsFor(app), kind = (a.kind as LinkKind | undefined) ?? kinds[0][0];
    const ids = Array.isArray(a.ids) ? a.ids.map(String) : undefined, scope = (a.scope as SendScope | undefined) ?? (ids || this.deps.engine.hasSelection ? 'selection' : 'artboard');
    return this.send(app, kind, scope, Number(a.artboard ?? this.deps.engine.current?.activeArtboard ?? 0), ids);
  }

  async describe(): Promise<LinkResult> {
    await this.look();
    const apps = this.targets().map((x) => ({ app: x.app, name: x.name, running: x.running, kinds: this.kindsFor(x).map(([k]) => k) }));
    const waiting = this.parcels.map((p) => ({ from: p.from, title: p.title, kind: p.kind, returned: p.returned }));
    const back = this.returnAddress();
    return {
      ok: true,
      text: `${apps.length ? `Apps that take artwork from formpath: ${apps.map((x) => `${x.app} (${x.kinds.join(', ')}${x.running ? '' : '; not running'})`).join(', ')}.` : 'No other Form app here takes artwork from formpath.'}${waiting.length ? ` ${waiting.length} waiting for the person to open, place or decline.` : ''}${back ? ` The art here came from ${back.back.app}; send_to_app with back true returns it.` : ''}`,
      data: { apps, waiting, returns_to: back?.back.app ?? null },
    };
  }
}
