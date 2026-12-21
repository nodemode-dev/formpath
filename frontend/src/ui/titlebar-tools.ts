import type { Commands } from './commands';
import { t } from '../i18n';
import { el, setClass, setHidden, setText } from './dom';
import { icon } from './icons';
import { DEFAULT_THEME, readChoice, setTheme } from './themes';
import { enhanceSelect } from './dropdown';
import type { DockLayout } from './dock';

export interface Workspace { id: string; label: string; layout: DockLayout; homes: Record<string, string>; tools: 1 | 2; control?: boolean; rulers?: boolean; props?: boolean; user?: boolean }

const COMMON_HOMES: Record<string, string> = { color: 'color-group', swatches: 'color-group', gradient: 'color-group', 'color-guide': 'color-group', 'swatch-library': 'color-group', 'linked-palette': 'color-group', stroke: 'stroke-group', transparency: 'stroke-group', brushes: 'stroke-group', attributes: 'stroke-group', 'brush-library': 'stroke-group', 'brush-strokes': 'stroke-group', styles: 'stroke-group', appearance: 'appearance-group', 'graphic-styles': 'appearance-group', 'three-d': 'appearance-group', symbols: 'symbols-group', artboards: 'symbols-group', links: 'symbols-group', 'image-trace': 'symbols-group', 'symbol-library': 'symbols-group', 'shape-fill': 'symbols-group', 'generate-patterns': 'symbols-group', 'text-to-vector': 'symbols-group', navigator: 'navigator-group', info: 'navigator-group', history: 'navigator-group', actions: 'navigator-group', variables: 'navigator-group', 'asset-export': 'navigator-group', character: 'type-group', paragraph: 'type-group', 'character-styles': 'type-group', 'paragraph-styles': 'type-group', glyphs: 'type-group', tabs: 'type-group', retype: 'type-group' };
export const ESSENTIAL_HOMES: Record<string, string> = { properties: 'properties-group', layers: 'properties-group', libraries: 'properties-group', transform: 'object-group', align: 'object-group', pathfinder: 'object-group', 'pattern-options': 'object-group', ...COMMON_HOMES };
const CLASSIC_HOMES: Record<string, string> = { properties: 'properties-group', transform: 'properties-group', align: 'properties-group', pathfinder: 'properties-group', 'pattern-options': 'properties-group', layers: 'layers-panel', libraries: 'layers-panel', ...COMMON_HOMES };

const RAIL = ['color', 'stroke', 'appearance', 'object', 'type', 'symbols', 'navigator'];
const rail = (first: string[]): string[] => [...first, ...RAIL.filter((x) => !first.includes(x))];
export const WORKSPACES: readonly Workspace[] = [
  { id: 'essentials', label: 'Essentials', homes: ESSENTIAL_HOMES, tools: 1, layout: { order: ['properties', 'layers'], hidden: [], side: [], rail: RAIL } },
  { id: 'classic', label: 'Essentials Classic', homes: CLASSIC_HOMES, tools: 2, control: true, rulers: true, layout: { order: ['color', 'layers', 'appearance'], hidden: [], side: ['properties', 'type'], rail: ['stroke', 'symbols', 'navigator', 'object'] } },
  { id: 'painting', label: 'Painting', homes: ESSENTIAL_HOMES, tools: 2, layout: { order: ['color', 'properties', 'layers'], hidden: [], side: [], rail: rail(['stroke', 'appearance', 'symbols']).filter((x) => x !== 'color') } },
  { id: 'typography', label: 'Typography', homes: ESSENTIAL_HOMES, tools: 1, layout: { order: ['properties', 'layers'], hidden: [], side: ['type'], rail: RAIL.filter((x) => x !== 'type') } },
  { id: 'layout', label: 'Layout', homes: ESSENTIAL_HOMES, tools: 1, rulers: true, layout: { order: ['properties', 'layers'], hidden: [], side: ['object'], rail: rail(['navigator', 'symbols']).filter((x) => x !== 'object') } },
  { id: 'web', label: 'Web', homes: ESSENTIAL_HOMES, tools: 1, layout: { order: ['properties', 'layers'], hidden: [], side: [], rail: rail(['symbols', 'navigator']) } },
  // every panel an icon on the thin rail, opening as a popup; Tab hides the rail and the tools too
  { id: 'canvas', label: 'Canvas Only', homes: ESSENTIAL_HOMES, tools: 1, props: false, rulers: false, layout: { order: [], hidden: [], side: [], rail: rail(['properties', 'layers']) } },
];

const SAVED = 'formpath.workspaces';
const CUSTOM = 'formpath.workspace.custom.';
export function savedWorkspaces(): Workspace[] {
  try { const v: unknown = JSON.parse(localStorage.getItem(SAVED) ?? '[]'); return Array.isArray(v) ? (v as Workspace[]).filter((w) => w && typeof w.id === 'string' && w.layout && w.homes).map((w) => ({ ...w, user: true })) : []; } catch { return []; }
}
export function findWorkspace(id: string): Workspace | undefined { return WORKSPACES.find((w) => w.id === id) ?? savedWorkspaces().find((w) => w.id === id); }
export function customized(id: string): Workspace | null { try { const v = JSON.parse(localStorage.getItem(CUSTOM + id) ?? 'null') as Workspace | null; return v && v.layout && v.homes ? v : null; } catch { return null; } }
export function keepCustomized(w: Workspace): void { try { localStorage.setItem(CUSTOM + w.id, JSON.stringify(w)); } catch { } }
export function dropCustomized(id: string): void { try { localStorage.removeItem(CUSTOM + id); } catch { } }

const RENAMED: Record<string, string> = {};

export interface TitleToolsDeps {
  commands: Commands;
  arrange: (w: Workspace) => void;
  capture: (id: string, label: string) => Workspace;
  ask: (title: string, value: string) => Promise<string | null>;
  locked: () => boolean;
  setLocked: (on: boolean) => void;
  dock?: (kind: 'claude' | 'shell') => void;
}

export class TitleTools {
  readonly root = el('<div class="cv-title-tools"></div>');
  applyWorkspace: (id: string, reset: boolean) => void = () => { };
  workspaceId: () => string = () => 'essentials';
  /** Switches to workspace `id` as the title bar's list does, keeping the changes made to the one left. */
  chooseWorkspace: (id: string) => void = () => { };
  /** Saves the panels as they are now as a new named workspace (Window, Workspace, Save Workspace...). */
  saveWorkspace: () => void = () => { };
  private readonly results = el('<div class="cv-search-results" role="listbox"></div>');
  private readonly pop = el('<div class="cv-search-pop" hidden><input class="cv-search-input" type="search" placeholder="Search commands" aria-label="Search commands"></div>');
  private picked = 0;
  private readonly claudeBtn = el<HTMLButtonElement>(`<button class="cv-tt-btn" type="button" title="Claude Code" aria-label="Claude Code" aria-pressed="false">${icon('agent', 16)}</button>`);
  private readonly shellBtn = el<HTMLButtonElement>(`<button class="cv-tt-btn" type="button" title="Terminal" aria-label="Terminal" aria-pressed="false">${icon('terminal', 16)}</button>`);

  constructor(host: HTMLElement, private readonly d: TitleToolsDeps) {
    const theme = el<HTMLButtonElement>('<button class="cv-tt-btn cv-tt-bare" type="button" title="Light or dark" aria-label="Light or dark"></button>');
    const search = el<HTMLButtonElement>(`<button class="cv-tt-btn" type="button" title="Search commands" aria-label="Search commands">${icon('search', 16)}</button>`);
    this.claudeBtn.addEventListener('click', () => d.dock?.('claude'));
    this.shellBtn.addEventListener('click', () => d.dock?.('shell'));
    const ws = el<HTMLSelectElement>('<select class="cv-tt-select" aria-label="Workspace"></select>');
    let current = 'essentials';
    const fillWs = (): void => {
      const esc = (s: string): string => s.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
      const saved = savedWorkspaces();
      ws.innerHTML = `<optgroup label="${t('Built-in')}">${WORKSPACES.map((w) => `<option value="${w.id}">${t(w.label)}</option>`).join('')}</optgroup>`
        + (saved.length ? `<optgroup label="${t('Saved')}">${saved.map((w) => `<option value="${esc(w.id)}">${esc(w.label)}</option>`).join('')}</optgroup>` : '')
        + `<optgroup label="${t('Workspace')}"><option value="@new">${t('New Workspace...')}</option><option value="@reset">${t('Reset Workspace')}</option>${saved.some((w) => w.id === current) ? `<option value="@delete">${t('Delete Workspace')}</option>` : ''}</optgroup>`;
      ws.value = current;
    };
    const switchTo = (w: Workspace, keep = true): void => {
      const from = findWorkspace(current);
      if (keep && from && from.id !== w.id) keepCustomized(d.capture(from.id, from.label));
      current = w.id;
      try { localStorage.setItem('formpath.workspace', w.id); } catch { }
      d.arrange(customized(w.id) ?? w);
      fillWs();
    };
    this.applyWorkspace = (id, reset) => { const w = findWorkspace(id); if (!w) return; if (reset) dropCustomized(w.id); switchTo(w, false); };
    this.workspaceId = () => current;
    const lock = el<HTMLButtonElement>('<button class="cv-tt-btn" type="button"></button>');
    const syncTheme = (): void => { const light = readChoice().theme === 'light'; theme.innerHTML = icon(light ? 'moon' : 'sun', 17); theme.setAttribute('aria-pressed', String(light)); };
    theme.addEventListener('click', () => { setTheme(readChoice().theme === 'light' ? DEFAULT_THEME : 'light'); syncTheme(); });
    syncTheme();
    try { const saved = localStorage.getItem('formpath.workspace') ?? 'essentials'; current = findWorkspace(RENAMED[saved] ?? saved)?.id ?? 'essentials'; } catch { }
    fillWs();
    ws.addEventListener('change', () => {
      const v = ws.value;
      if (v === '@reset') { this.applyWorkspace(current, true); return; }
      if (v === '@delete') {
        try { localStorage.setItem(SAVED, JSON.stringify(savedWorkspaces().filter((w) => w.id !== current))); } catch { }
        dropCustomized(current);
        this.applyWorkspace('essentials', false);
        return;
      }
      if (v === '@new') {
        ws.value = current;
        this.saveWorkspace();
        return;
      }
      const w = findWorkspace(v);
      if (w) switchTo(w);
    });
    this.saveWorkspace = () => {
      void d.ask(t('New Workspace'), '').then((name) => {
        const label = name?.trim();
        if (!label) return;
        const old = savedWorkspaces().find((w) => w.label === label), id = old?.id ?? `user-${Date.now().toString(36)}`;
        const w = { ...d.capture(id, label), user: true };
        try { localStorage.setItem(SAVED, JSON.stringify([...savedWorkspaces().filter((x) => x.id !== id), w])); } catch { }
        dropCustomized(id);
        current = id;
        try { localStorage.setItem('formpath.workspace', id); } catch { }
        fillWs();
      });
    };
    this.chooseWorkspace = (id) => { const w = findWorkspace(id); if (w && w.id !== current) switchTo(w); };
    const syncLock = (): void => {
      const on = d.locked();
      lock.innerHTML = icon(on ? 'lock' : 'unlock', 15);
      lock.classList.toggle('is-on', on);
      lock.setAttribute('aria-pressed', String(on));
      lock.title = on ? 'Unlock the workspace' : 'Lock the workspace';
      lock.setAttribute('aria-label', lock.title);
    };
    lock.addEventListener('click', () => { d.setLocked(!d.locked()); syncLock(); });
    syncLock();
    this.pop.appendChild(this.results);
    const input = this.pop.querySelector('input') as HTMLInputElement;
    search.addEventListener('click', () => this.open());
    input.addEventListener('input', () => { this.picked = 0; this.fill(input.value); });
    input.addEventListener('keydown', (e) => {
      if (e.isComposing || e.keyCode === 229) return;
      const n = this.results.children.length;
      if (e.key === 'Escape') { this.close(); return; }
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); if (n) { this.picked = (this.picked + (e.key === 'ArrowDown' ? 1 : n - 1)) % n; this.mark(); } return; }
      if (e.key === 'Enter') { const b = this.results.children[this.picked] as HTMLElement | undefined; if (b) b.click(); }
    });
    document.addEventListener('pointerdown', (e) => { if (!this.pop.hidden && !this.pop.contains(e.target as Node) && !search.contains(e.target as Node)) this.close(); });
    const prefs = el<HTMLButtonElement>(`<button class="cv-tt-btn" type="button" data-cmd="settings" data-prefs-open title="Preferences" aria-label="Preferences" aria-haspopup="dialog" aria-expanded="false">${icon('settings', 16)}</button>`);
    this.root.append(theme, search, ws, lock, this.claudeBtn, this.shellBtn, prefs, this.pop);
    enhanceSelect(ws);
    host.appendChild(this.root);
  }

  syncDock(open: boolean, kind: string | null): void {
    for (const [k, b] of [['claude', this.claudeBtn], ['shell', this.shellBtn]] as const) {
      const on = open && kind === k;
      setClass(b, 'is-on', on);
      if (b.getAttribute('aria-pressed') !== String(on)) b.setAttribute('aria-pressed', String(on));
    }
  }

  open(): void {
    setHidden(this.pop, false);
    const input = this.pop.querySelector('input') as HTMLInputElement;
    input.value = '';
    this.picked = 0;
    this.fill('');
    input.focus();
  }

  close(): void { setHidden(this.pop, true); }

  private fill(q: string): void {
    const c = this.d.commands, needle = q.trim().toLowerCase();
    const found = c.all().filter((cmd) => c.enabled(cmd) && c.label(cmd) && (!needle || c.label(cmd).toLowerCase().includes(needle) || t(c.label(cmd)).toLowerCase().includes(needle))).slice(0, 8);
    this.results.textContent = '';
    for (const cmd of found) {
      const b = el<HTMLButtonElement>('<button class="cv-search-item" type="button" role="option"><span class="cv-search-label"></span><span class="cv-search-keys"></span></button>');
      setText(b.querySelector('.cv-search-label') as HTMLElement, c.label(cmd).replace(/\.\.\.$/, '…'));
      setText(b.querySelector('.cv-search-keys') as HTMLElement, c.keyLabel(cmd));
      b.addEventListener('click', () => { this.close(); c.run(cmd.id); });
      this.results.appendChild(b);
    }
    this.mark();
  }

  private mark(): void {
    Array.from(this.results.children).forEach((b, i) => { (b as HTMLElement).classList.toggle('is-picked', i === this.picked); b.setAttribute('aria-selected', String(i === this.picked)); });
  }
}
