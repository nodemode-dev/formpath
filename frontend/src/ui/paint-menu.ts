import type { Color, Engine } from '@formai/vector/engine';
import { strokeOf } from '@formai/vector/engine/own-paint';
import { el, setClass, setHidden, setStyleVar, setText } from './dom';
import { icon } from './icons';
import { t } from '../i18n';
import { ColorPanel, GradientPanel, numField, paintCss, StrokePanel, SwatchesPanel } from '@formai/vector/ui/kit';

export interface PaintMenuEvent { slot: 'fill' | 'stroke'; anchor: HTMLElement }

class Popover {
  readonly root: HTMLElement;
  private anchor: HTMLElement | null = null;
  onClose: (() => void) | null = null;

  constructor(cls: string, label: string) {
    this.root = el(`<div class="cv-popover ${cls}" role="dialog" hidden></div>`);
    this.root.setAttribute('aria-label', label);
    (document.getElementById('overlay-root') ?? document.body).appendChild(this.root);
    document.addEventListener('pointerdown', (e) => {
      const tg = e.target as HTMLElement;
      if (this.root.hidden || this.root.contains(tg) || this.anchor?.contains(tg) || tg.closest?.('.cv-dd-pop, .cv-menu, .cv-dialog, .cv-modal, .cv-flyout, .cv-sample-veil')) return;
      this.close();
    }, true);
    document.addEventListener('keydown', (e) => { if (!this.root.hidden && e.key === 'Escape') { e.stopPropagation(); this.close(); } }, true);
  }

  get isOpen(): boolean { return !this.root.hidden; }

  open(anchor: HTMLElement): void {
    if (this.isOpen && this.anchor === anchor) { this.close(); return; }
    this.anchor?.classList.remove('is-menu-open');
    this.anchor = anchor;
    anchor.classList.add('is-menu-open');
    setHidden(this.root, false);
    this.place();
  }

  place(): void {
    const anchor = this.anchor;
    if (!anchor || this.root.hidden) return;
    const r = anchor.getBoundingClientRect(), w = this.root.offsetWidth, h = this.root.offsetHeight;
    const below = r.bottom + 6 + h <= window.innerHeight - 8;
    const top = below ? r.bottom + 6 : Math.max(8, r.top - 6 - h);
    const left = r.left + w <= window.innerWidth - 8 ? r.left : r.right - w;
    this.root.style.left = `${Math.round(Math.max(8, Math.min(left, window.innerWidth - w - 8)))}px`;
    this.root.style.top = `${Math.round(Math.max(8, Math.min(top, window.innerHeight - h - 8)))}px`;
  }

  close(): void {
    if (this.root.hidden) return;
    setHidden(this.root, true);
    this.anchor?.classList.remove('is-menu-open');
    this.anchor = null;
    this.onClose?.();
  }
}

type PaintTab = 'swatches' | 'mixer' | 'gradient';

export class PaintMenu {
  private readonly pop = new Popover('cv-paint-menu cv-kit', 'Color');
  private readonly tabs: Record<PaintTab, { btn: HTMLButtonElement; page: HTMLElement }>;
  private shown: PaintTab = 'swatches';
  private kept: 'swatches' | 'mixer' = 'swatches';

  constructor(private readonly engine: Engine, pickColor: (c: Color) => Promise<Color | null>, libMenu: (anchor: HTMLElement) => void) {
    const head = el('<div class="cv-paint-menu-head" role="tablist"></div>');
    const mk = (id: PaintTab, ic: string, label: string, page: HTMLElement) => {
      const btn = el<HTMLButtonElement>(`<button class="cv-paint-menu-tab" type="button" role="tab" title="${t(label)}" aria-label="${t(label)}">${icon(ic, 16)}</button>`);
      btn.addEventListener('click', () => this.show(id));
      head.appendChild(btn);
      page.classList.add('cv-paint-menu-page');
      return { btn, page };
    };
    this.tabs = {
      swatches: mk('swatches', 'swatchGrid', 'Swatches', new SwatchesPanel(engine, pickColor, libMenu).body),
      mixer: mk('mixer', 'pColor', 'Color', new ColorPanel(engine).body),
      gradient: mk('gradient', 'paintGradient', 'Gradient', new GradientPanel(engine, pickColor).body),
    };
    this.pop.root.append(head, this.tabs.swatches.page, this.tabs.mixer.page, this.tabs.gradient.page);
    for (const k of ['colors', 'selection', 'doc', 'active'] as const) engine.on(k, () => this.syncGradient());
    let start: string;
    try { start = localStorage.getItem('formpath.paintMenuTab') ?? 'swatches'; } catch { start = 'swatches'; }
    this.show(start === 'mixer' ? 'mixer' : 'swatches', false);
    this.syncGradient();
  }

  private show(id: PaintTab, remember = true): void {
    this.shown = id;
    for (const [k, v] of Object.entries(this.tabs)) { setClass(v.btn, 'is-active', k === id); v.btn.setAttribute('aria-selected', String(k === id)); setHidden(v.page, k !== id); }
    if (id !== 'gradient') {
      this.kept = id;
      if (remember) try { localStorage.setItem('formpath.paintMenuTab', id); } catch { }
    }
    this.pop.place();
  }

  /** The Gradient tab is there while the fill or the stroke is a gradient; an open one stays until the menu is opened again. */
  private syncGradient(): void {
    const e = this.engine, on = e.fillPaint.type === 'gradient' || e.strokePaint.type === 'gradient';
    setHidden(this.tabs.gradient.btn, !on && !(this.pop.isOpen && this.shown === 'gradient'));
  }

  open(e: PaintMenuEvent): void {
    this.engine.setActiveSlot(e.slot);
    const gradient = (e.slot === 'fill' ? this.engine.fillPaint : this.engine.strokePaint).type === 'gradient';
    if (!this.pop.isOpen) { this.show(gradient ? 'gradient' : this.kept, false); this.syncGradient(); }
    this.pop.open(e.anchor);
  }
}

export class StrokeMenu {
  private readonly pop = new Popover('cv-stroke-menu', 'Stroke');

  constructor(engine: Engine) {
    const panel = new StrokePanel(engine);
    this.pop.root.appendChild(panel.body);
  }

  open(anchor: HTMLElement): void { this.pop.open(anchor); }
}

export class ControlBar {
  readonly root = el('<div class="cv-control-bar" role="toolbar" aria-label="Control bar"></div>');
  private readonly fill = el<HTMLButtonElement>('<button class="cv-fs-mini cv-ctl-fill" type="button"></button>');
  private readonly stroke = el<HTMLButtonElement>('<button class="cv-fs-mini cv-fs-mini-stroke cv-ctl-stroke" type="button"></button>');
  private readonly weight;
  private readonly opacity;
  private frame = 0;

  constructor(private readonly engine: Engine, paint: (e: PaintMenuEvent) => void, strokeMenu: (anchor: HTMLElement) => void) {
    this.fill.setAttribute('aria-label', t('Fill color'));
    this.stroke.setAttribute('aria-label', t('Stroke color'));
    this.fill.addEventListener('click', () => paint({ slot: 'fill', anchor: this.fill }));
    this.stroke.addEventListener('click', () => paint({ slot: 'stroke', anchor: this.stroke }));
    const link = el<HTMLButtonElement>('<button class="cv-stroke-link" type="button"></button>');
    setText(link, `${t('Stroke')}:`);
    link.title = t('Stroke options');
    link.addEventListener('click', () => strokeMenu(link));
    this.weight = numField('', 'pt', (v) => { if (v !== null) engine.setStroke({ width: v }); }, { min: 0, max: 1000, step: 0.5 });
    this.opacity = numField('', '%', (v) => { if (v !== null) engine.setObjectProps({ opacity: Math.max(0, Math.min(100, v)) / 100 }); }, { min: 0, max: 100, step: 1 });
    const fillLabel = el('<span class="cv-opt-label"></span>'); setText(fillLabel, t('Fill'));
    const opLabel = el('<span class="cv-opt-label"></span>'); setText(opLabel, `${t('Opacity')}:`);
    this.root.append(fillLabel, this.fill, el('<span class="cv-opt-sep"></span>'), link, this.stroke, this.weight.el, el('<span class="cv-opt-sep"></span>'), opLabel, this.opacity.el);
    for (const k of ['selection', 'doc', 'active', 'colors', 'options'] as const) engine.on(k, () => this.queue());
    this.sync();
  }

  private queue(): void { if (!this.frame) this.frame = requestAnimationFrame(() => { this.frame = 0; this.sync(); }); }

  private sync(): void {
    const e = this.engine, n = e.selected()[0];
    setStyleVar(this.fill, '--paint', paintCss(e.fillPaint, e));
    setStyleVar(this.stroke, '--paint', paintCss(e.strokePaint, e));
    const look = e.appearanceTarget(), st = look ? strokeOf(look) : null;
    this.weight.set(st ? st.width : e.strokeWidth);
    this.opacity.set(n ? Math.round(n.opacity * 1000) / 10 : 100);
    this.opacity.enable(!!n);
  }
}
