import { el, setHidden } from './dom';
import { icon } from './icons';
import { PanelGroup } from './panel-group';
import { t } from '../i18n';

export interface DockPanel { id: string; label: string; selector: string }
export const DOCK_PANELS: readonly DockPanel[] = [
  { id: 'color', label: 'Color', selector: 'section.cv-color-group' },
  { id: 'stroke', label: 'Stroke', selector: 'section.cv-stroke-group' },
  { id: 'appearance', label: 'Appearance', selector: 'section.cv-appearance-group' },
  { id: 'symbols', label: 'Symbols', selector: 'section.cv-symbols-group' },
  { id: 'navigator', label: 'Navigator', selector: 'section.cv-navigator-group' },
  { id: 'layers', label: 'Layers', selector: 'section.cv-layers-panel' },
];

export const SIDE_PANELS: readonly DockPanel[] = [
  { id: 'properties', label: 'Properties', selector: 'section.cv-properties-group' },
  { id: 'object', label: 'Transform', selector: 'section.cv-object-group' },
  { id: 'type', label: 'Type', selector: 'section.cv-type-group' },
];

export const TAB_ICONS: Record<string, string> = {
  properties: 'panelProps', layers: 'layers', libraries: 'library', color: 'pColor', swatches: 'swatchGrid', gradient: 'pGradient', 'color-guide': 'pGuide', 'swatch-library': 'pSwatchLib', 'linked-palette': 'xPalette',
  stroke: 'pStroke', transparency: 'pTransparency', brushes: 'pBrushes', attributes: 'pAttributes', 'brush-library': 'pBrushLib', 'brush-strokes': 'xVectorBrush', styles: 'xStyle',
  appearance: 'pAppearance', 'graphic-styles': 'pStyles', 'three-d': 'p3d', symbols: 'pSymbols', artboards: 'pArtboards', links: 'pLinks', 'image-trace': 'pTrace', 'symbol-library': 'pSymbolLib',
  'shape-fill': 'pGenerate', 'generate-patterns': 'pGenerate', 'text-to-vector': 'pGenerate', navigator: 'panelNav', info: 'pInfo', history: 'history', actions: 'pActions', variables: 'pVariables', 'asset-export': 'pAssets',
  transform: 'pTransform', align: 'alignLeftEdge', pathfinder: 'pPathfinder', 'pattern-options': 'pPattern', character: 'pChar', paragraph: 'pPara', 'character-styles': 'pCharStyles', 'paragraph-styles': 'pParaStyles', glyphs: 'pGlyphs', tabs: 'pTabs', retype: 'pFontMatch',
};

export interface DockLayout { order: string[]; hidden: string[]; side: string[]; rail: string[]; collapsed?: boolean }
type Col = 'dock' | 'side' | 'rail';
export const ALL_PANELS: DockPanel[] = [...DOCK_PANELS, ...SIDE_PANELS];

export function registerPanel(p: DockPanel): void { if (!ALL_PANELS.some((x) => x.id === p.id)) ALL_PANELS.push(p); }
export function unregisterPanel(id: string): void { const i = ALL_PANELS.findIndex((x) => x.id === id); if (i >= 0 && !DOCK_PANELS.some((x) => x.id === id) && !SIDE_PANELS.some((x) => x.id === id)) ALL_PANELS.splice(i, 1); }
const DEFAULT_SIDE = SIDE_PANELS.map((p) => p.id);

interface DockState { order: string[]; hidden: string[]; side: string[]; rail: string[] }
const KEY = 'formpath.dock';
const HEIGHTS_KEY = 'formpath.dock.heights';

const DEFAULT: DockState = { order: ['properties', 'layers', 'color', 'appearance', 'stroke', 'symbols', 'navigator'], hidden: [], side: [], rail: ['color', 'stroke', 'appearance', 'object', 'type', 'symbols', 'navigator'] };

function load(): DockState {
  try {
    const r = JSON.parse(localStorage.getItem(KEY) ?? 'null') as Partial<DockState> | null;
    if (!r) return { order: [...DEFAULT.order], hidden: [...DEFAULT.hidden], side: [...DEFAULT.side], rail: [...DEFAULT.rail] };
    const ids = ALL_PANELS.map((p) => p.id), dockIds = DOCK_PANELS.map((p) => p.id);

    const side = Array.isArray(r.side) ? r.side.filter((id): id is string => ids.includes(id as string)) : [...DEFAULT_SIDE];
    const rail = Array.isArray(r.rail) ? r.rail.filter((id): id is string => ids.includes(id as string) && !side.includes(id as string)) : [];
    const order = Array.isArray(r.order) ? r.order.filter((id): id is string => ids.includes(id as string) && !side.includes(id as string) && !rail.includes(id as string)) : [];

    for (const id of ids) if (!order.includes(id) && !side.includes(id) && !rail.includes(id)) {
      if (DEFAULT_SIDE.includes(id) && !Array.isArray(r.side)) side.push(id);
      else order.splice(Math.min(Math.max(0, dockIds.indexOf(id)), order.length), 0, id);
    }
    const hidden = Array.isArray(r.hidden) ? r.hidden.filter((id): id is string => ids.includes(id as string)) : [...DEFAULT.hidden];

    return { order, hidden, side, rail };
  } catch { return { order: [...DEFAULT.order], hidden: [...DEFAULT.hidden], side: [...DEFAULT.side], rail: [...DEFAULT.rail] }; }
}

export class Dock {
  private state = load();
  private readonly marker = el('<div class="cv-dock-marker" hidden></div>');
  private drag: { id: string; startY: number; moving: boolean; target: number; col: Col } | null = null;
  private suppressClick = false;
  private readonly store = el('<div class="cv-rail-store" hidden></div>');
  private readonly railStrip = el('<div class="cv-prail-strip" role="toolbar" aria-orientation="vertical" aria-label="Panels"></div>');
  onChange: (() => void) | null = null;
  onRailMenu: ((gid: string, anchor: HTMLElement) => void) | null = null;

  constructor(private readonly dock: HTMLElement, private readonly side: HTMLElement | null = null, private readonly rail: HTMLElement | null = null) {
    dock.appendChild(this.marker);
    rail?.append(this.railStrip, this.store);
    for (const p of ALL_PANELS) {

      const sec = document.querySelector<HTMLElement>(p.selector), hd = sec?.querySelector<HTMLElement>(':scope > .cv-panel-head');
      if (hd && !hd.querySelector('.cv-group-grip')) hd.prepend(el(`<span class="cv-group-grip" title="Drag to move the group" aria-hidden="true">${icon('grip', 14)}</span>`));
      const section = this.section(p.id), head = section?.querySelector<HTMLElement>('.cv-panel-head');
      if (!head) continue;
      head.classList.add('cv-dock-grip');
      head.addEventListener('pointerdown', (e) => {
        if (e.button !== 0 || this.locked || (e.target as HTMLElement).closest('[data-cmd]')) return;

        if (section?.classList.contains('cv-group') && (e.target as HTMLElement).closest('.cv-group-tab') && section.querySelectorAll('.cv-group-tab').length > 1) return;

        this.drag = { id: p.id, startY: e.clientY, moving: false, target: -1, col: 'dock' };

        document.addEventListener('pointermove', this.docMove, true);
      });
      head.addEventListener('pointermove', (e) => this.move(e));
      head.addEventListener('pointerup', () => this.drop());
      head.addEventListener('pointercancel', () => { this.drag = null; setHidden(this.marker, true); });

      head.addEventListener('click', (e) => { if (this.suppressClick) { e.stopPropagation(); e.preventDefault(); this.suppressClick = false; } }, true);
    }

    window.addEventListener('pointerup', () => { if (this.drag) this.drop(); });
    this.apply();
  }

  isShown(id: string): boolean { return !this.state.hidden.includes(id); }

  private present(id: string): boolean { return this.isShown(id) && !this.section(id)?.classList.contains('is-empty'); }

  refresh(): void { this.apply(); this.onChange?.(); }

  toggle(id: string): void {
    this.state.hidden = this.isShown(id) ? [...this.state.hidden, id] : this.state.hidden.filter((h) => h !== id);
    this.save();
  }

  reset(): void { this.state = { order: [...DEFAULT.order], hidden: [...DEFAULT.hidden], side: [...DEFAULT.side], rail: [...DEFAULT.rail] }; this.heights = {}; this.saveHeights(); this.save(); }

  private dockIds(): string[] { return this.state.order.filter((id) => !this.state.side.includes(id) && !this.state.rail.includes(id)); }

  railIds(): string[] { return [...this.state.rail]; }
  railShown(): boolean { return this.state.rail.some((id) => this.present(id)); }

  layout(): DockLayout { return { order: this.dockIds(), hidden: [...this.state.hidden], side: [...this.state.side], rail: [...this.state.rail], collapsed: this.collapsed }; }

  setLayout(l: DockLayout): void {
    const ids = ALL_PANELS.map((p) => p.id), ok = (x: string): boolean => ids.includes(x);
    const side = l.side.filter(ok), rail = l.rail.filter((x) => ok(x) && !side.includes(x)), order = l.order.filter((x) => ok(x) && !side.includes(x) && !rail.includes(x));
    for (const id of ids) if (!order.includes(id) && !side.includes(id) && !rail.includes(id)) order.push(id);
    this.state = { order, hidden: l.hidden.filter(ok), side, rail };
    this.heights = {}; this.saveHeights();
    try { localStorage.setItem('formpath.dockCollapsed', l.collapsed ? '1' : '0'); } catch { }
    this.save();
    this.setCollapsed(!!l.collapsed);
  }

  reveal(gid: string, tab: string): boolean {
    const b = Array.from(this.railStrip.querySelectorAll<HTMLElement>('.cv-strip-btn')).find((x) => x.dataset.group === gid && x.dataset.tab === tab);
    if (!b) return false;
    if (this.flyOpen?.btn !== b) this.openFly(gid, tab, b, this.railStrip);
    return true;
  }

  toRail(id: string): void { this.state = { ...this.state, rail: [...this.state.rail.filter((x) => x !== id), id], side: this.state.side.filter((x) => x !== id), hidden: this.state.hidden.filter((x) => x !== id) }; this.save(); }

  sideIds(): string[] { return [...this.state.side]; }

  sideShown(): number { return this.state.side.filter((id) => this.present(id)).length; }

  merge(): void { this.state = { ...this.state, order: [...this.dockIds(), ...this.state.side], side: [] }; this.save(); }

  separate(): void { this.state = { ...this.state, order: this.dockIds().filter((id) => !DEFAULT_SIDE.includes(id)), side: [...DEFAULT_SIDE], rail: this.state.rail.filter((id) => !DEFAULT_SIDE.includes(id)) }; this.save(); }
  get merged(): boolean { return this.state.side.length === 0; }

  private heights: Record<string, number> = (() => { try { const h = JSON.parse(localStorage.getItem(HEIGHTS_KEY) ?? '{}') as Record<string, unknown>; return Object.fromEntries(Object.entries(h).filter(([, v]) => typeof v === 'number' && Number.isFinite(v))) as Record<string, number>; } catch { return {}; } })();
  private saveHeights(): void { try { localStorage.setItem(HEIGHTS_KEY, JSON.stringify(this.heights)); } catch { } }

  arrange(order: readonly string[], hidden: readonly string[]): void {
    const ids = DOCK_PANELS.map((p) => p.id);
    const o = order.filter((id) => ids.includes(id));
    for (const id of ids) if (!o.includes(id)) o.push(id);

    this.state = { order: o, hidden: hidden.filter((id) => ALL_PANELS.some((p) => p.id === id)), side: [...DEFAULT_SIDE], rail: [] };
    this.save();
  }

  get locked(): boolean { try { return localStorage.getItem('formpath.lock') === '1'; } catch { return false; } }
  set locked(on: boolean) { try { localStorage.setItem('formpath.lock', on ? '1' : '0'); } catch { } this.dock.classList.toggle('is-locked', on); }

  private section(id: string): HTMLElement | null {
    const p = ALL_PANELS.find((x) => x.id === id);
    return p ? document.querySelector<HTMLElement>(p.selector) : null;
  }

  onCollapse: ((on: boolean) => void) | null = null;
  get collapsed(): boolean { try { return localStorage.getItem('formpath.dockCollapsed') === '1'; } catch { return false; } }
  setCollapsed(on: boolean): void {
    this.closeFly();
    try { localStorage.setItem('formpath.dockCollapsed', on ? '1' : '0'); } catch { }
    this.dock.classList.toggle('is-collapsed', on);
    this.renderStrip();
    this.onCollapse?.(on);
  }
  private strip: HTMLElement | null = null;
  private fly: HTMLElement | null = null;
  private flyOpen: { s: HTMLElement; mark: Comment; btn: HTMLElement } | null = null;
  private collapseBtn: HTMLElement | null = null;
  private closeFly(): void {
    const o = this.flyOpen;
    if (!o) return;
    o.mark.replaceWith(o.s);
    o.btn.classList.remove('is-on');
    this.flyOpen = null;
    if (this.fly) setHidden(this.fly, true);
  }
  private ensureFly(): HTMLElement {
    if (!this.fly) {
      this.fly = el('<div class="cv-props-fly cv-dock-fly cv-kit" hidden></div>');
      (document.getElementById('overlay-root') ?? document.body).appendChild(this.fly);
      document.addEventListener('pointerdown', (e) => { const t = e.target as Node; if (this.flyOpen && !this.fly?.contains(t) && !this.strip?.contains(t) && !this.railStrip.contains(t) && !(t as HTMLElement).closest?.('.cv-menu, .cv-dd-pop, .cv-dialog, .cv-flyout')) this.closeFly(); }, true);
      document.addEventListener('keydown', (e) => { if (this.flyOpen && e.key === 'Escape') this.closeFly(); });
    }
    return this.fly;
  }

  private openFly(gid: string, tab: string, b: HTMLElement, strip: HTMLElement): void {
    const s = this.section(gid);
    if (!s) return;
    const same = this.flyOpen?.btn === b;
    this.closeFly();
    if (same) return;
    const fly = this.ensureFly(), mark = document.createComment(gid);
    s.replaceWith(mark);
    fly.appendChild(s);
    setHidden(s, false);
    const g = PanelGroup.all.get(s.dataset.group ?? '');
    g?.setMinimised(false, false);
    g?.show(tab, false);
    setHidden(fly, false);
    this.flyOpen = { s, mark, btn: b };
    b.classList.add('is-on');
    const r = b.getBoundingClientRect(), st = strip.getBoundingClientRect();
    fly.style.right = `${Math.round(window.innerWidth - st.left + 6)}px`;
    fly.style.top = `${Math.round(Math.max(8, Math.min(r.top - 8, window.innerHeight - fly.offsetHeight - 8)))}px`;
  }

  private icons(strip: HTMLElement, gids: string[], draggable: boolean): void {
    let first = true;
    for (const gid of gids) {
      const s = this.section(gid), g = s ? PanelGroup.all.get(s.dataset.group ?? '') : undefined;
      const tabs = g?.tabIds() ?? [];
      if (!s || !g || !tabs.length) continue;
      if (!first) strip.appendChild(el('<span class="cv-prail-sep" aria-hidden="true"></span>'));
      first = false;
      for (const tab of tabs) {
        const label = g.labelOf(tab);
        const b = el<HTMLButtonElement>(`<button class="cv-strip-btn" type="button" title="${label}" aria-label="${label}">${icon(TAB_ICONS[tab] ?? 'panelProps', 18)}</button>`);
        b.dataset.group = gid;
        b.dataset.tab = tab;
        b.addEventListener('click', () => { if (this.suppressClick) { this.suppressClick = false; return; } this.openFly(gid, tab, b, strip); });
        if (draggable) {
          b.addEventListener('contextmenu', (e) => { e.preventDefault(); this.onRailMenu?.(gid, b); });
          b.addEventListener('pointerdown', (e) => this.iconDrag(e, gid, b));
        }
        strip.appendChild(b);
      }
    }
  }

  private iconDrag(e: PointerEvent, gid: string, b: HTMLElement): void {
    if (e.button !== 0 || this.locked) return;
    const x0 = e.clientX, y0 = e.clientY;
    let moving = false, at: ReturnType<Dock['gapAt']> = null;
    const move = (ev: PointerEvent): void => {
      if (!moving && Math.hypot(ev.clientX - x0, ev.clientY - y0) < 6) return;
      if (!moving) { moving = true; this.closeFly(); this.ghost = el('<div class="cv-drag-ghost"></div>'); this.ghost.textContent = ALL_PANELS.find((p) => p.id === gid)?.label ?? gid; document.body.appendChild(this.ghost); }
      if (this.ghost) { this.ghost.style.left = `${ev.clientX + 12}px`; this.ghost.style.top = `${ev.clientY + 10}px`; }
      at = this.gapAt(ev.clientX, ev.clientY);
      if (at && at.col !== 'rail') this.placeMarker(at, 'Open here'); else setHidden(this.marker, true);
    };
    const up = (): void => {
      document.removeEventListener('pointermove', move, true);
      document.removeEventListener('pointerup', up, true);
      this.ghost?.remove(); this.ghost = null;
      setHidden(this.marker, true);
      if (!moving) return;
      this.suppressClick = true;
      window.setTimeout(() => { this.suppressClick = false; }, 0);
      if (at && at.col !== 'rail') this.insertPanel(gid, at.col, at.index);
    };
    void b;
    document.addEventListener('pointermove', move, true);
    document.addEventListener('pointerup', up, true);
  }

  private renderRail(): void {
    if (!this.rail) return;
    const strip = this.railStrip;
    strip.textContent = '';
    for (const s of this.state.rail.map((id) => this.section(id)).filter((x): x is HTMLElement => !!x)) if (s.parentElement !== this.store && this.flyOpen?.s !== s) this.store.appendChild(s);
    this.icons(strip, this.state.rail.filter((x) => this.present(x)), true);
  }

  private renderStrip(): void {
    if (!this.strip) {
      this.strip = el('<div class="cv-dock-strip"></div>');
      this.dock.prepend(this.strip);
      this.ensureFly();
    }
    const strip = this.strip;
    strip.textContent = '';
    const expand = el<HTMLButtonElement>(`<button class="cv-strip-btn cv-strip-expand" type="button" title="Expand panels" aria-label="Expand panels">${icon('collapseLeft', 16)}</button>`);
    expand.addEventListener('click', () => this.setCollapsed(false));
    strip.appendChild(expand);
    this.icons(strip, this.dockIds().filter((x) => this.present(x)), false);
  }

  private placeCollapse(): void {
    if (!this.collapseBtn) {
      this.collapseBtn = el<HTMLButtonElement>(`<button class="cv-group-collapse cv-dock-collapse" type="button" title="Collapse to icons" aria-label="Collapse to icons">${icon('collapseRight', 14)}</button>`);
      this.collapseBtn.addEventListener('click', () => this.setCollapsed(true));
    }
    const first = this.dockIds().find((x) => this.present(x)), head = first ? this.section(first)?.querySelector(':scope > .cv-panel-head') : null;
    if (head && this.collapseBtn.parentElement !== head) head.appendChild(this.collapseBtn);
  }

  private apply(): void {
    this.closeFly();

    const want = this.dockIds().map((id) => this.section(id)).filter((s): s is HTMLElement => !!s);
    const current = Array.from(this.dock.children).filter((c) => want.includes(c as HTMLElement));
    if (want.some((s, i) => current[i] !== s)) for (const s of want) this.dock.insertBefore(s, this.marker);
    if (this.side) {
      const sideWant = this.state.side.map((id) => this.section(id)).filter((s): s is HTMLElement => !!s);
      const sideNow = Array.from(this.side.children).filter((c) => sideWant.includes(c as HTMLElement));
      if (sideWant.some((s, i) => sideNow[i] !== s)) for (const s of sideWant) this.side.appendChild(s);
      for (const s of sideWant) { s.classList.remove('is-sized'); s.style.height = ''; }
    }
    for (const p of ALL_PANELS) { const s = this.section(p.id); if (s) setHidden(s, !this.present(p.id)); }
    this.renderRail();
    this.splitters();
    this.placeCollapse();
    this.dock.classList.toggle('is-collapsed', this.collapsed);
    if (this.collapsed) this.renderStrip();
  }

  private shownGroups(): Array<{ id: string; s: HTMLElement }> {
    return this.dockIds().filter((id) => this.present(id)).map((id) => ({ id, s: this.section(id) })).filter((x): x is { id: string; s: HTMLElement } => !!x.s);
  }

  private sizeGroups(): void {
    for (const { id, s } of this.shownGroups()) {
      const h = this.heights[id];
      const sized = id !== 'layers' && typeof h === 'number';
      s.classList.toggle('is-sized', sized);
      s.style.height = sized ? `${Math.round(h)}px` : '';
    }
  }

  private splitters(): void {
    for (const old of Array.from(this.dock.querySelectorAll(':scope > .cv-dock-split'))) old.remove();
    const shown = this.shownGroups();
    this.sizeGroups();
    for (let i = 0; i < shown.length - 1; i++) {
      const above = shown[i], below = shown[i + 1], target = above.id === 'layers' ? below : above, sign = above.id === 'layers' ? -1 : 1;
      const split = el(`<div class="cv-dock-split" role="separator" aria-orientation="horizontal" aria-label="Resize ${target.id}"></div>`);
      split.dataset.target = target.id;
      above.s.after(split);
      split.addEventListener('dblclick', () => { delete this.heights[target.id]; this.saveHeights(); this.sizeGroups(); });
      split.addEventListener('pointerdown', (e) => {
        if (e.button !== 0 || this.locked) return;
        e.preventDefault();
        split.setPointerCapture(e.pointerId);
        const y0 = e.clientY, h0 = target.s.getBoundingClientRect().height, head = target.s.querySelector('.cv-panel-head')?.getBoundingClientRect().height ?? 40;
        const layers = this.section('layers'), room = layers ? layers.getBoundingClientRect().height - 150 : 200;

        const move = (ev: PointerEvent): void => { this.heights[target.id] = Math.max(head + 24, Math.min(h0 + Math.max(0, room), h0 + sign * (ev.clientY - y0))); this.sizeGroups(); };
        const up = (): void => { split.removeEventListener('pointermove', move); split.removeEventListener('pointerup', up); split.removeEventListener('pointercancel', up); this.saveHeights(); };
        split.addEventListener('pointermove', move); split.addEventListener('pointerup', up); split.addEventListener('pointercancel', up);
      });
    }
  }

  private save(): void {
    try { localStorage.setItem(KEY, JSON.stringify(this.state)); } catch { }
    this.apply();
    this.onChange?.();
  }

  private move(e: PointerEvent): void {
    const d = this.drag;
    if (!d) return;

    if ((e.buttons & 1) === 0) { this.drag = null; setHidden(this.marker, true); return; }
    if (!d.moving && Math.abs(e.clientY - d.startY) < 5) return;
    d.moving = true;
    const at = this.gapAt(e.clientX, e.clientY);
    if (!at) return;
    const { col, index: best } = at;

    if (!this.ghost) { this.ghost = el('<div class="cv-drag-ghost"></div>'); this.ghost.textContent = ALL_PANELS.find((p) => p.id === d.id)?.label ?? d.id; document.body.appendChild(this.ghost); }
    this.ghost.style.left = `${e.clientX + 12}px`; this.ghost.style.top = `${e.clientY + 10}px`;
    d.target = best;
    d.col = col;
    this.placeMarker(at, col === 'rail' ? 'Collapse to icons' : 'Move here');
  }

  private ghost: HTMLElement | null = null;

  gapAt(x: number, y: number): { col: Col; index: number; host: HTMLElement; y: number } | null {
    const sr = this.side && !this.side.hidden && !this.side.classList.contains('is-collapsed') ? this.side.getBoundingClientRect() : null;
    const rr = this.rail && !this.rail.hidden ? this.rail.getBoundingClientRect() : null;
    const dr = this.dock.getBoundingClientRect();
    if (rr && rr.width > 0 && x >= rr.left - 8 && x <= rr.right) return { col: 'rail', index: this.state.rail.length, host: this.rail as HTMLElement, y };
    const col: 'dock' | 'side' | null = sr && x >= sr.left && x <= sr.right ? 'side' : x >= dr.left && x <= dr.right ? 'dock' : null;
    if (!col) return null;
    const host = col === 'side' ? this.side as HTMLElement : this.dock;
    const shown = (col === 'side' ? this.state.side : this.dockIds()).filter((id) => this.present(id)).map((id) => this.section(id)).filter((s): s is HTMLElement => !!s);
    const box = host.getBoundingClientRect();
    let best = 0, bestDist = Infinity, gy = box.top + 2;
    for (let i = 0; i <= shown.length && shown.length; i++) {
      const gap = i < shown.length ? shown[i].getBoundingClientRect().top : shown[shown.length - 1].getBoundingClientRect().bottom;
      const dist = Math.abs(y - gap);
      if (dist < bestDist) { bestDist = dist; best = i; gy = gap; }
    }
    return { col, index: best, host, y: gy };
  }
  private placeMarker(at: { host: HTMLElement; y: number }, label: string): void {
    if (this.marker.parentElement !== at.host) at.host.appendChild(this.marker);
    this.marker.dataset.label = t(label);
    this.marker.style.top = `${Math.round(at.y - at.host.getBoundingClientRect().top + at.host.scrollTop - 1)}px`;
    setHidden(this.marker, false);
  }

  showGap(x: number, y: number, label: string): void { const at = this.gapAt(x, y); if (at) this.placeMarker(at, label); else setHidden(this.marker, true); }
  hideGap(): void { if (!this.drag) setHidden(this.marker, true); }

  insertPanel(id: string, col: Col, index: number): void {
    if (col === 'rail') { this.toRail(id); return; }
    const list = col === 'side' ? this.state.side : this.dockIds();
    const before = list.filter((x) => this.present(x))[index] ?? null;
    const side = this.state.side.filter((x) => x !== id), order = this.state.order.filter((x) => x !== id), rail = this.state.rail.filter((x) => x !== id);
    const into = col === 'side' ? side : order, at = before ? into.indexOf(before) : into.length;
    into.splice(at < 0 ? into.length : at, 0, id);
    this.state = { ...this.state, side, order, rail };
    this.save();
  }
  removePanel(id: string): void { this.state = { ...this.state, side: this.state.side.filter((x) => x !== id), order: this.state.order.filter((x) => x !== id), rail: this.state.rail.filter((x) => x !== id), hidden: this.state.hidden.filter((x) => x !== id) }; this.save(); }

  private readonly docMove = (e: PointerEvent): void => { if (this.drag) this.move(e); else document.removeEventListener('pointermove', this.docMove, true); };

  private drop(): void {
    const d = this.drag;
    this.drag = null;
    this.ghost?.remove();
    this.ghost = null;
    document.removeEventListener('pointermove', this.docMove, true);
    setHidden(this.marker, true);
    if (!d || !d.moving || d.target < 0) return;
    this.suppressClick = true;

    if (d.col === 'rail') { if (this.marker.parentElement !== this.dock) this.dock.appendChild(this.marker); this.toRail(d.id); return; }
    const list = d.col === 'side' ? this.state.side : this.dockIds();
    const shown = list.filter((id) => this.present(id));
    const before = shown[d.target] ?? null;
    if (before === d.id) return;
    const side = this.state.side.filter((id) => id !== d.id), order = this.state.order.filter((id) => id !== d.id), rail = this.state.rail.filter((id) => id !== d.id);
    const into = d.col === 'side' ? side : order;
    const at = before ? into.indexOf(before) : into.length;
    into.splice(at < 0 ? into.length : at, 0, d.id);
    this.state = { ...this.state, side, order, rail };
    if (this.marker.parentElement !== this.dock) this.dock.appendChild(this.marker);
    this.save();
  }
}
