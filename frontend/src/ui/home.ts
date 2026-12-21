import type { Engine } from '@formai/vector/engine';
import { t } from '../i18n';
import { brandMark } from './brand';
import { el, patchList, setClass, setDisabled, setHidden, setText } from './dom';
import { DEMO_CARDS, demoShot } from './home-demos';
import { HomeFiles } from './home-files';
import { icon } from './icons';

export interface HomeDeps {
  engine: Engine;
  autoShow: () => boolean;
  afterClose: () => boolean;
  recent: () => string[];
  openRecent: (name: string) => void;
  fileMenu?: (name: string, x: number, y: number) => void;
  run: (command: string) => void;
  preset: (id: string) => void;
  openDemo: (id: string) => void;
}

type Page = 'start' | 'recent' | 'projects';

const PRESETS: ReadonlyArray<{ id: string; name: string; w: number; h: number; unit: string }> = [
  { id: 'letter', name: 'Letter', w: 612, h: 792, unit: 'pt' },
  { id: 'a4', name: 'A4', w: 595, h: 842, unit: 'pt' },
  { id: 'web', name: 'Web', w: 1920, h: 1080, unit: 'px' },
  { id: 'mobile', name: 'Mobile', w: 390, h: 844, unit: 'px' },
  { id: 'square', name: 'Post', w: 1080, h: 1080, unit: 'px' },
  { id: 'icon', name: 'Icon', w: 512, h: 512, unit: 'px' },
];

const FORMATS = ['FPTH', 'SVG', 'PDF', 'PNG', 'JPEG', 'WEBP'];

const NAV_MIN = 180, NAV_MAX = 420, NAV_DEFAULT = 232;

export class HomeScreen {
  readonly root = el('<section class="cv-home" aria-label="Home" hidden></section>');
  private readonly pages = new Map<Page, HomeFiles>();
  private page: Page = 'start';
  private forced = false;
  private lastCount = 0;
  private hadDocument = false;
  private building: string | null = null;
  private back!: HTMLElement;

  constructor(host: HTMLElement, private readonly d: HomeDeps) {
    const mod = /Mac|iPhone|iPad/.test(navigator.platform) ? '⌘' : 'Ctrl';
    const navItem = (v: Page, ic: string, label: string): string => `<button class="cv-home-nav-item" type="button" data-v="${v}">${icon(ic, 16)}<span>${label}</span>${v === 'start' ? '' : '<span class="cv-home-count">0</span>'}</button>`;
    const cmdItem = (cmd: string, ic: string, label: string): string => `<button class="cv-home-nav-item" type="button" data-cmd="${cmd}">${icon(ic, 16)}<span>${label}</span></button>`;
    const key = (k: string): string => `<kbd class="cv-key">${mod}</kbd><kbd class="cv-key">${k}</kbd>`;
    const formats = FORMATS.map((f) => `<span class="cv-home-format">${f}</span>`).join('');
    const demos = DEMO_CARDS.map((c) => `<button class="cv-home-demo" type="button" data-demo-open="${c.id}" aria-busy="false"><span class="cv-home-demo-pic"><img class="cv-home-demo-shot is-light" src="${demoShot(c.id, 'light')}" alt="" width="960" height="540" draggable="false"><img class="cv-home-demo-shot is-dark" src="${demoShot(c.id, 'dark')}" alt="" width="960" height="540" draggable="false"></span><span class="cv-home-demo-title">${c.title}</span><span>${c.blurb}</span></button>`).join('');
    const sizes = PRESETS.map((p) => `<button class="cv-home-size" type="button" data-preset="${p.id}"><span class="cv-home-size-box"><span style="aspect-ratio: ${p.w} / ${p.h}"></span></span><span class="cv-home-size-name">${p.name}</span><span class="cv-home-size-meta">${p.w} × ${p.h} ${p.unit}</span></button>`).join('');
    this.root.innerHTML = `<nav class="cv-home-nav" aria-label="Home">
      <div class="cv-home-brand">${brandMark(26)}<span class="cv-home-brand-text" translate="no"><b>formpath</b><span>by nodemode.ai</span></span></div>
      ${navItem('start', 'image', 'Start')}${navItem('recent', 'history', 'Recent')}${navItem('projects', 'folder', 'Projects')}
      <div class="cv-home-open" hidden><div class="cv-home-nav-sep"></div><div class="cv-home-nav-title">Open documents</div><div class="cv-home-open-list"></div></div>
      <div class="cv-home-nav-sep"></div>
      <div class="cv-home-nav-title">Create</div>
      ${cmdItem('new', 'newFile', 'New document')}${cmdItem('open', 'folderOpen', 'Open')}
      <div class="cv-home-nav-sep"></div>
      <div class="cv-home-nav-title">Agents</div>
      ${cmdItem('claude-code', 'agent', 'Claude Code')}${cmdItem('claude-chat', 'agentChat', 'Chat with Claude')}${cmdItem('terminal-toggle', 'terminal', 'Terminal')}
      <div class="cv-home-nav-foot"><button class="cv-home-nav-item cv-home-back" type="button" data-back hidden>${icon('chevronLeft', 16)}<span>Back to Canvas</span></button>${cmdItem('help', 'info', 'Help')}<button class="cv-home-nav-item" type="button" data-cmd="settings" data-prefs-open aria-haspopup="dialog" aria-expanded="false">${icon('settings', 16)}<span>Preferences</span></button></div>
    </nav>
    <div class="cv-home-resizer" role="separator" aria-orientation="vertical" aria-label="Resize the side panel" tabindex="0" aria-valuemin="180" aria-valuemax="420" aria-valuenow="232" title="Drag to resize, double-click to reset"></div>
    <button class="cv-home-nav-hide" type="button" title="Hide the side panel" aria-label="Hide the side panel">${icon('chevronLeft', 14)}</button>
    <button class="cv-home-nav-show" type="button" title="Show the side panel" aria-label="Show the side panel">${icon('chevronRight', 14)}</button>
    <div class="cv-home-main">
      <div class="cv-home-narrow">${navItem('start', 'image', 'Start')}${navItem('recent', 'history', 'Recent')}${navItem('projects', 'folder', 'Projects')}</div>
      <div class="cv-home-page" data-page="start">
        <div class="cv-home-head"><div><h1 class="cv-home-title"></h1><p class="cv-home-sub">Open a drawing or a project, or start a new document.</p></div></div>
        <div class="cv-home-hero">
          <span class="cv-home-hero-icon">${icon('image', 26)}</span>
          <div class="cv-home-hero-text"><div class="cv-home-hero-title">Start from a drawing</div>
            <div class="cv-home-hero-sub">Drop an SVG, a PDF made by formpath, a .fpth project or an image anywhere in the window to open or place it. Projects open with every path, appearance and effect still editable.</div>
            <div class="cv-home-formats">${formats}</div></div>
          <div class="cv-home-hero-actions">
            <button class="cv-home-action is-primary" type="button" data-cmd="new">${icon('newFile', 16)}<span class="cv-home-label">New document...</span>${key('N')}</button>
            <button class="cv-home-action" type="button" data-cmd="open">${icon('folderOpen', 16)}<span class="cv-home-label">Open...</span>${key('O')}</button>
          </div>
        </div>
        <section class="cv-home-section"><div class="cv-home-section-head"><h2 class="cv-home-section-title">Recent</h2><button class="cv-btn cv-btn-ghost" type="button" data-v="recent">See all</button></div><div class="cv-home-slot" data-slot="start"></div></section>
        <section class="cv-home-section" data-home-section="demos"><div class="cv-home-section-head"><h2 class="cv-home-section-title">Demos</h2><span class="cv-home-note">Each opens as a new, unsaved document. Nothing of yours is changed.</span></div><div class="cv-home-demos">${demos}</div></section>
        <section class="cv-home-section"><div class="cv-home-section-head"><h2 class="cv-home-section-title">New document</h2><button class="cv-btn cv-btn-ghost" type="button" data-cmd="new">More sizes...</button></div><div class="cv-home-sizes">${sizes}</div></section>
      </div>
      <div class="cv-home-page" data-page="recent" hidden><div class="cv-home-head"><div><h1 class="cv-home-title">Recent</h1><p class="cv-home-sub">Documents you opened or saved, newest first.</p></div></div><div class="cv-home-slot" data-slot="recent"></div></div>
      <div class="cv-home-page" data-page="projects" hidden><div class="cv-home-head"><div><h1 class="cv-home-title">Projects</h1><p class="cv-home-sub">Everything in the project library folder.</p></div><div class="cv-home-head-actions"><button class="cv-btn" type="button" data-cmd="settings">${icon('folder', 14)}Library folder...</button></div></div><div class="cv-home-slot" data-slot="projects"></div></div>
    </div>`;
    this.back = this.root.querySelector('[data-back]') as HTMLElement;
    const deps = { recent: d.recent, openRecent: d.openRecent, menu: d.fileMenu };
    const count = (v: Page) => (n: number): void => { for (const c of Array.from(this.root.querySelectorAll(`[data-v="${v}"] .cv-home-count`))) setText(c, String(n)); };
    const mount = (slot: Page, files: HomeFiles): void => { (this.root.querySelector(`[data-slot="${slot}"]`) as HTMLElement).appendChild(files.root); this.pages.set(slot, files); };
    mount('start', new HomeFiles(deps, { tab: 'recent', limit: 8, compact: true, onCount: count('recent') }));
    mount('recent', new HomeFiles(deps, { tab: 'recent', onCount: count('recent') }));
    mount('projects', new HomeFiles(deps, { tab: 'projects', onCount: count('projects') }));
    this.root.addEventListener('click', (e) => {
      const t = e.target as HTMLElement;
      if (t.closest('[data-back]')) { this.forced = false; this.sync(); return; }
      const v = (t.closest('[data-v]') as HTMLElement | null)?.dataset.v as Page | undefined;
      if (v) { this.show(v); return; }
      const open = (t.closest('[data-open-id]') as HTMLElement | null)?.dataset.openId;
      if (open) { d.engine.switchTo(open); this.forced = false; this.sync(); return; }
      const demo = (t.closest('[data-demo-open]') as HTMLElement | null)?.dataset.demoOpen;
      if (demo) { this.d.openDemo(demo); return; }
      const preset = (t.closest('[data-preset]') as HTMLElement | null)?.dataset.preset;
      if (preset) this.d.preset(preset);
    });
    this.sidePanel();
    host.appendChild(this.root);
    d.engine.on('projects', () => this.sync());
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && this.forced && this.building === null && d.engine.projects.length) { this.forced = false; this.sync(); } });
    this.paint();
    this.sync();
  }

  private openList(): void {
    const box = this.root.querySelector<HTMLElement>('.cv-home-open'), list = this.root.querySelector<HTMLElement>('.cv-home-open-list');
    if (!box || !list) return;
    const open = this.d.engine.projects;
    patchList(list, open, {
      key: (p) => p.id,
      create: (p) => {
        const row = el<HTMLButtonElement>(`<button class="cv-home-nav-item" type="button">${icon('fileImage', 16)}<span translate="no"></span></button>`);
        row.dataset.openId = p.id;
        return row;
      },
      update: (row, p) => { setText(row.querySelector('span:last-child') as HTMLElement, p.name); row.title = p.name; },
    });
    setHidden(box, !open.length);
  }

  private sidePanel(): void {
    const root = this.root;
    const bar = root.querySelector<HTMLElement>('.cv-home-resizer');
    if (!bar) return;
    const paint = (w: number): void => {
      const width = Math.round(Math.max(NAV_MIN, Math.min(NAV_MAX, w)));
      root.style.setProperty('--cv-home-nav-w', `${width}px`);
      bar.setAttribute('aria-valuenow', String(width));
    };
    const now = (): number => parseFloat(root.style.getPropertyValue('--cv-home-nav-w')) || NAV_DEFAULT;
    bar.addEventListener('dblclick', () => { paint(NAV_DEFAULT); save(); });
    bar.addEventListener('keydown', (e) => {
      const step = e.shiftKey ? 32 : 8;
      const to = e.key === 'ArrowRight' ? now() + step : e.key === 'ArrowLeft' ? now() - step : e.key === 'Home' ? NAV_MIN : e.key === 'End' ? NAV_MAX : e.key === 'Enter' ? NAV_DEFAULT : NaN;
      if (Number.isNaN(to)) return;
      e.preventDefault();
      e.stopPropagation();
      paint(to);
      save();
    });
    const save = (): void => {
      try {
        localStorage.setItem('formpath.homeNav', root.style.getPropertyValue('--cv-home-nav-w'));
        localStorage.setItem('formpath.homeNavHidden', root.classList.contains('is-nav-hidden') ? '1' : '0');
      } catch { return; }
    };
    const hide = (on: boolean): void => { setClass(root, 'is-nav-hidden', on); save(); };
    try {
      const w = localStorage.getItem('formpath.homeNav');
      if (w && parseFloat(w)) paint(parseFloat(w));
      if (localStorage.getItem('formpath.homeNavHidden') === '1') root.classList.add('is-nav-hidden');
    } catch { void 0; }
    const hideBtn = root.querySelector<HTMLElement>('.cv-home-nav-hide'), showBtn = root.querySelector<HTMLElement>('.cv-home-nav-show');
    hideBtn?.addEventListener('click', () => { hide(true); showBtn?.focus({ preventScroll: true }); });
    showBtn?.addEventListener('click', () => { hide(false); hideBtn?.focus({ preventScroll: true }); });
    bar.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      const x0 = e.clientX;
      const start = root.querySelector('.cv-home-nav')?.getBoundingClientRect().width || 232;
      bar.classList.add('is-dragging');
      const mv = (ev: PointerEvent): void => {
        const raw = start + ev.clientX - x0;
        const collapse = raw < 120;
        if (root.classList.contains('is-nav-hidden') !== collapse) setClass(root, 'is-nav-hidden', collapse);
        paint(collapse ? start : raw);
      };
      const up = (): void => {
        bar.classList.remove('is-dragging');
        window.removeEventListener('pointermove', mv);
        window.removeEventListener('pointerup', up);
        save();
      };
      window.addEventListener('pointermove', mv);
      window.addEventListener('pointerup', up);
    });
  }

  private paint(): void {
    for (const n of Array.from(this.root.querySelectorAll<HTMLElement>('.cv-home-page'))) setHidden(n, n.dataset.page !== this.page);
    for (const n of Array.from(this.root.querySelectorAll<HTMLElement>('.cv-home-nav-item[data-v]'))) setClass(n, 'is-active', n.dataset.v === this.page);
    const h = new Date().getHours();
    setText(this.root.querySelector('[data-page="start"] .cv-home-title'), t(h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening'));
  }

  private fill(): void {
    void this.pages.get(this.page)?.refresh();
    for (const [p, f] of this.pages) if (p !== this.page && p !== 'start' && !(p === 'recent' && this.page === 'start')) void f.refresh();
  }

  get isShown(): boolean { return !this.root.hidden; }

  reload(): void { for (const f of this.pages.values()) void f.refresh(); }

  holdForDemo(id: string | null): void {
    this.building = id;
    for (const n of Array.from(this.root.querySelectorAll<HTMLElement>('[data-demo-open]'))) n.setAttribute('aria-busy', String(n.dataset.demoOpen === id));
    if (id) {
      if (this.page !== 'start') { this.page = 'start'; this.paint(); if (!this.root.hidden) this.fill(); }
      this.forced = true;
      this.sync();
      this.root.querySelector('[data-home-section="demos"]')?.scrollIntoView({ block: 'nearest' });
      return;
    }
    this.forced = false;
    this.sync();
  }

  show(page?: Page): void {
    if (page && page !== this.page) { this.page = page; this.paint(); if (!this.root.hidden) this.fill(); }
    this.forced = true;
    this.sync();
  }

  sync(): void {
    const n = this.d.engine.projects.length;
    this.openList();
    if (n > this.lastCount) this.forced = false;
    this.lastCount = n;
    if (n > 0) this.hadDocument = true;
    const on = this.forced || this.building !== null || (n === 0 && (this.hadDocument ? this.d.afterClose() : this.d.autoShow()));
    if (on && this.root.hidden) { this.paint(); this.fill(); }
    setHidden(this.root, !on);
    setHidden(this.back, n === 0);
    setDisabled(this.back as HTMLButtonElement, this.building !== null);
  }
}
