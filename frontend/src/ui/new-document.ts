import { UNIT_PT, type Color, type Engine, type Units } from '@formai/vector/engine';
import { parseColor } from '@formai/vector/engine/paint';
import { iconButton, numField, seg, type Ctl } from '@formai/vector/ui/kit';
import { Dialog, promptName } from './dialogs';
import { DOC_PRESETS, dropSaved, keepRecent, keepSaved, PRESET_TABS, recentSettings, savedSettings, type Background, type DocSettings, type PresetTab } from './doc-presets';
import { el, patchList, q, setClass, setDisabled, setHidden, setOwnText, setText, setValue } from './dom';
import { icon } from './icons';
import { loadPrefs, UNIT_CHOICES } from './prefs';
import { selectOf } from './app-dialogs';
import { t } from '../i18n';
import { toast } from './toast';

type Tab = 'recent' | 'saved' | PresetTab;
type Card = { key: string; removable: boolean; s: DocSettings };
const SIDES = ['Top', 'Bottom', 'Left', 'Right'] as const;
const round = (v: number): number => Math.round(v * 1000) / 1000;
const fresh = (): DocSettings => ({ label: 'Letter', w: 612, h: 792, units: 'pt', artboards: 1, bleed: [0, 0, 0, 0], bg: 'transparent', mode: 'rgb', ppi: 300 });
const bgColor = (bg: Background): Color | null => (bg === 'transparent' ? null : parseColor(bg === 'white' ? '#ffffff' : bg === 'black' ? '#000000' : bg));

export class NewDocumentDialog extends Dialog {
  private readonly name = el<HTMLInputElement>('<input class="cv-input" type="text" spellcheck="false" aria-label="Name">');
  private readonly tabs = new Map<Tab, HTMLButtonElement>();
  private readonly cards = el('<div class="cv-ndoc-cards" role="listbox" aria-label="Presets"></div>');
  private readonly head = el('<div class="cv-ndoc-listhead"></div>');
  private readonly none = el('<p class="cv-note cv-ndoc-none"></p>');
  private readonly w: Ctl<number | null>;
  private readonly h: Ctl<number | null>;
  private readonly boards: Ctl<number | null>;
  private readonly bleeds: Array<Ctl<number | null>>;
  private readonly units = selectOf(UNIT_CHOICES);
  private readonly mode = selectOf([['rgb', 'RGB Color'], ['cmyk', 'CMYK Color']]);
  private readonly ppi = selectOf([['72', '72 ppi'], ['150', '150 ppi'], ['300', '300 ppi']]);
  private readonly bg = selectOf([['transparent', 'Transparent (Default)'], ['white', 'White'], ['black', 'Black'], ['custom', 'Custom']]);
  private readonly bgPick = el<HTMLInputElement>('<input class="cv-ndoc-bg" type="color" value="#ffffff" title="Background color" aria-label="Background color">');
  private readonly orient: Ctl<string>;
  private readonly link: HTMLButtonElement;
  private readonly more = el<HTMLButtonElement>(`<button class="cv-ndoc-more" type="button" aria-expanded="false">${icon('chevronRight', 14)}<span>Advanced Options</span></button>`);
  private readonly advanced = el('<div class="cv-ndoc-adv" hidden></div>');
  private s: DocSettings = fresh();
  private tab: Tab = 'print';
  private picked = 'print:letter';
  private linked = true;
  private count = 1;

  constructor(private readonly engine: Engine) {
    super('New Document', 880);
    q(this.scrim, '.cv-dialog').classList.add('cv-ndoc-dlg');
    const strip = el('<div class="cv-ndoc-tabs" role="tablist"></div>');
    for (const [id, label] of [['recent', 'Recent'], ['saved', 'Saved'], ...PRESET_TABS] as Array<readonly [Tab, string]>) {
      const b = el<HTMLButtonElement>('<button class="cv-ndoc-tab" type="button" role="tab"></button>');
      setText(b, label);
      b.addEventListener('click', () => this.showTab(id));
      this.tabs.set(id, b);
      strip.appendChild(b);
    }
    const edit = (patch: Partial<DocSettings>): void => { this.s = { ...this.s, ...patch }; this.unpick(); this.sync(); };
    this.w = numField('', '', (v) => edit({ w: v }), { min: 0.01, max: 163440 });
    this.h = numField('', '', (v) => edit({ h: v }), { min: 0.01, max: 163440 });
    this.boards = numField('', '', (v) => edit({ artboards: Math.round(v) }), { min: 1, max: 100 });
    this.bleeds = SIDES.map((_, i) => numField('', '', (v) => edit({ bleed: this.linked ? [v, v, v, v] : (this.s.bleed.map((b, k) => (k === i ? v : b)) as DocSettings['bleed']) }), { min: 0, max: 1000 }));
    this.orient = seg([{ id: 'portrait', label: 'Portrait', icon: 'docPortrait' }, { id: 'landscape', label: 'Landscape', icon: 'docLandscape' }], (id) => {
      const { w, h } = this.s;
      if (w !== h && (w > h) !== (id === 'landscape')) edit({ w: h, h: w });
    }, 'cv-ndoc-orient');
    this.link = iconButton('link', 'Same bleed on every side', () => { this.linked = !this.linked; if (this.linked) { const v = this.s.bleed[0]; edit({ bleed: [v, v, v, v] }); } this.sync(); }, 15);
    this.link.classList.add('cv-ndoc-link');
    this.units.addEventListener('change', () => this.setUnits(this.units.value as Units));
    this.mode.addEventListener('change', () => edit({ mode: this.mode.value === 'cmyk' ? 'cmyk' : 'rgb' }));
    this.ppi.addEventListener('change', () => edit({ ppi: Number(this.ppi.value) }));
    this.bg.addEventListener('change', () => edit({ bg: this.bg.value === 'custom' ? (this.bgPick.value as Background) : (this.bg.value as Background) }));
    this.bgPick.addEventListener('input', () => edit({ bg: this.bgPick.value as Background }));
    this.more.addEventListener('click', () => {
      const on = !!this.advanced.hidden;
      setHidden(this.advanced, !on);
      setClass(this.more, 'is-open', on);
      this.more.setAttribute('aria-expanded', String(on));
      if (on) this.advanced.scrollIntoView({ block: 'nearest' });
    });

    const field = (label: string, ...kids: HTMLElement[]): HTMLElement => { const f = el('<div class="cv-ndoc-field"><span class="cv-ndoc-label"></span></div>'); setText(q(f, 'span'), label); for (const c of kids) { f.append(c); this.say(c, label); } return f; };
    const pair = (cls: string, ...kids: HTMLElement[]): HTMLElement => { const r = el(`<div class="cv-ndoc-pair ${cls}"></div>`); r.append(...kids); return r; };
    const nameRow = pair('is-name', this.name, iconButton('save', 'Save Preset', () => void this.savePreset(), 16));
    const title = el('<div class="cv-ndoc-listhead"></div>');
    setText(title, 'Preset Details');
    this.advanced.append(field('Color Mode', this.mode), field('Raster effects resolution', this.ppi));
    const side = el('<div class="cv-ndoc-side"></div>');
    side.append(title, nameRow, pair('', field('Width', this.w.el), field('Units', this.units)), pair('', field('Height', this.h.el), field('Artboards', this.boards.el)), field('Orientation', this.orient.el),
      el('<span class="cv-ndoc-label is-head">Bleed</span>'), pair('is-bleed', ...this.bleeds.map((b, i) => field(SIDES[i], b.el)), this.link), field('Background Contents', pair('is-bg', this.bg, this.bgPick)), this.more, this.advanced);
    const list = el('<div class="cv-ndoc-list"></div>');
    list.append(this.head, this.cards, this.none);
    const wrap = el('<div class="cv-ndoc"></div>');
    wrap.append(list, side);
    this.body.append(strip, wrap);

    this.cards.addEventListener('click', (ev) => {
      const key = (ev.target as HTMLElement).closest<HTMLElement>('.cv-ndoc-card')?.dataset.key, c = key ? this.list().find((x) => x.key === key) : null;
      if (!c) return;
      if ((ev.target as HTMLElement).closest('.cv-ndoc-del')) { dropSaved(c.key.slice('saved:'.length)); this.syncCards(); return; }
      this.pick(c);
    });
    this.cards.addEventListener('dblclick', (ev) => { if ((ev.target as HTMLElement).closest('.cv-ndoc-card') && !(ev.target as HTMLElement).closest('.cv-ndoc-del')) this.create(); });
    this.cards.addEventListener('keydown', (ev) => { const c = ev.target as HTMLElement; if (ev.key === ' ' && c.classList.contains('cv-ndoc-card')) { ev.preventDefault(); c.click(); } });
    // a number field keeps Enter to itself: take its value, then create
    side.addEventListener('keydown', (ev) => {
      if (ev.key !== 'Enter' || ev.isComposing || ev.keyCode === 229 || !(ev.target instanceof HTMLInputElement)) return;
      ev.preventDefault(); ev.stopPropagation();
      ev.target.blur();
      this.create();
    }, true);
    this.button('Close', 'ghost', () => this.close());
    this.button('Create', 'primary', () => this.create());
    this.scrim.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !(e.target instanceof HTMLButtonElement)) { e.preventDefault(); this.create(); } });
    this.sync();
  }

  show(): void {
    this.count++;
    this.name.value = `Untitled-${this.count}`;
    const last = recentSettings()[0];
    if (last) { this.tab = 'recent'; this.s = { ...last }; this.picked = `recent:${last.id}`; }
    else if (this.count === 2) this.setUnits(loadPrefs().units);
    this.linked = new Set(this.s.bleed).size === 1;
    this.sync();
    this.syncCards();
    this.open(this.name);
    this.name.select();
  }

  createPreset(id: string): void {
    const p = DOC_PRESETS.find((x) => x.id === id);
    if (!p) return;
    this.s = { ...fresh(), label: p.label, w: p.w, h: p.h, units: p.units };
    this.name.value = `Untitled-${++this.count}`;
    this.create();
  }

  private say(c: HTMLElement, label: string): void { const i = c.matches('input, select') ? c : c.querySelector('input, select'); if (i && !i.getAttribute('aria-label')) i.setAttribute('aria-label', label); }

  private list(): Card[] {
    const kept = this.tab === 'recent' ? recentSettings() : this.tab === 'saved' ? savedSettings() : null;
    if (kept) return kept.map((s) => ({ key: `${this.tab}:${s.id}`, removable: this.tab === 'saved', s }));
    return DOC_PRESETS.filter((p) => p.tab === this.tab).map((p) => ({ key: `${p.tab}:${p.id}`, removable: false, s: { ...fresh(), label: p.label, w: p.w, h: p.h, units: p.units } }));
  }

  private pick(c: Card): void {
    this.s = { ...c.s };
    this.linked = new Set(this.s.bleed).size === 1;
    this.picked = c.key;
    this.sync();
    this.syncCards();
  }

  private unpick(): void {
    if (!this.picked) return;
    this.picked = '';
    this.s = { ...this.s, label: 'Custom', own: false };
    this.syncCards();
  }

  private showTab(id: Tab): void { if (this.tab === id) return; this.tab = id; this.cards.scrollTop = 0; this.syncCards(); }

  private setUnits(to: Units): void {
    const k = UNIT_PT[this.s.units] / UNIT_PT[to];
    this.s = { ...this.s, units: to, w: round(this.s.w * k), h: round(this.s.h * k), bleed: this.s.bleed.map((b) => round(b * k)) as DocSettings['bleed'] };
    this.sync();
  }

  private sync(): void {
    const s = this.s;
    this.w.set(s.w); this.h.set(s.h); this.boards.set(s.artboards);
    this.bleeds.forEach((b, i) => b.set(s.bleed[i]));
    for (const c of [this.w, this.h, ...this.bleeds]) setText(q(c.el, '.cv-unit'), s.units);
    setValue(this.units, s.units); setValue(this.mode, s.mode);
    setValue(this.ppi, String(s.ppi));
    const custom = s.bg.startsWith('#');
    setValue(this.bg, custom ? 'custom' : s.bg);
    if (s.bg !== 'transparent') setValue(this.bgPick, s.bg === 'white' ? '#ffffff' : s.bg === 'black' ? '#000000' : s.bg);
    setClass(this.bgPick, 'is-none', s.bg === 'transparent');
    this.orient.set(s.w === s.h ? '' : s.w > s.h ? 'landscape' : 'portrait');
    this.orient.enable(s.w !== s.h);
    setClass(this.link, 'is-on', this.linked);
    this.link.setAttribute('aria-pressed', String(this.linked));
  }

  private syncCards(): void {
    for (const [id, b] of this.tabs) { setClass(b, 'is-on', id === this.tab); b.setAttribute('aria-selected', String(id === this.tab)); }
    const list = this.list();
    setText(this.head, this.tab === 'recent' ? `Recent (${list.length})` : this.tab === 'saved' ? `Saved (${list.length})` : 'Presets');
    setText(this.none, list.length ? '' : this.tab === 'saved' ? 'Set up a document, then use the save button beside its name to keep it here.' : 'The documents you create are listed here.');
    setHidden(this.none, list.length > 0);
    patchList(this.cards, list, {
      key: (c) => c.key,
      create: (c) => {
        const n = el('<div class="cv-ndoc-card" role="option" tabindex="0"><span class="cv-ndoc-thumb"><span class="cv-ndoc-page"></span></span><span class="cv-ndoc-name"></span><span class="cv-ndoc-size" translate="no"></span></div>');
        const k = 52 / Math.max(c.s.w, c.s.h), page = q(n, '.cv-ndoc-page');
        page.style.width = `${Math.max(6, Math.round(c.s.w * k))}px`;
        page.style.height = `${Math.max(6, Math.round(c.s.h * k))}px`;
        if (c.s.bg !== 'transparent') page.style.background = c.s.bg;
        setOwnText(q(n, '.cv-ndoc-name'), c.s.own ? c.s.label : t(c.s.label), !!c.s.own);
        setText(q(n, '.cv-ndoc-size'), `${round(c.s.w)} × ${round(c.s.h)} ${c.s.units}`);
        if (c.removable) n.appendChild(el(`<button class="cv-icon-btn cv-ndoc-del" type="button" title="Delete Preset" aria-label="Delete Preset">${icon('close', 12)}</button>`));
        this.mark(n, c);
        return n;
      },
      update: (n, c) => this.mark(n, c),
    });
  }

  private mark(n: HTMLElement, c: Card): void { const on = c.key === this.picked; setClass(n, 'is-on', on); n.setAttribute('aria-selected', String(on)); }

  private async savePreset(): Promise<void> {
    const name = await promptName('Save Preset', this.s.own ? this.s.label : t(this.s.label), 'Save');
    if (!name) return;
    const id = keepSaved({ ...this.s, label: name });
    if (!id) { toast('The preset could not be saved: this browser does not keep settings.', 'error'); return; }
    this.tab = 'saved';
    this.picked = `saved:${id}`;
    this.s = { ...this.s, label: name, own: true };
    this.syncCards();
  }

  private create(): void {
    if (!this.name.value) return;
    const s = this.s, k = UNIT_PT[s.units], [top, b, l, r] = s.bleed.map((v) => v * k);
    keepRecent(s);
    this.engine.newDocument(Math.max(1, s.w * k), Math.max(1, s.h * k), {
      title: this.name.value.trim() || 'Untitled', units: s.units, colorMode: s.mode, artboards: s.artboards, background: bgColor(s.bg), rasterPpi: s.ppi, ...(top || b || l || r ? { bleed: { t: top, b, l, r } } : {}),
    });
    this.close();
  }
}
