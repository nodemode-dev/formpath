import { selectionBounds } from '@formai/vector/engine/bounds';
import { renderNode } from '@formai/vector/engine/render';
import { cssColor } from '@formai/vector/engine/paint';
import { CHAR_STYLE_KEYS, type BrushDef, type CharStyle, type Doc, type Engine, type Paint, type SymbolDef, type TextNode, type VNode } from '@formai/vector/engine';
import type { ClipboardData } from '@formai/vector/engine/index';
import { el, patchList, q, setHidden, setText, setTitle } from '../dom';
import { icon } from '../icons';
import { t } from '../../i18n';
import { askForm, selectCtl } from '@formai/vector/ui/kit';
import { iconButton } from '@formai/vector/ui/kit/panels/kit';

type Kind = 'color' | 'graphic' | 'text' | 'brush' | 'symbol';
type Art = Omit<ClipboardData, 'assets' | 'stamp'>;
interface Item { id: string; kind: Kind; name: string; thumb?: string; paint?: Paint; art?: Art; style?: Partial<CharStyle>; brush?: BrushDef; symbol?: Pick<SymbolDef, 'name' | 'art' | 'type' | 'slice'> }
interface Kit { id: string; name: string; items: Item[] }

const KEY = 'formpath.libraryKits', CUR = 'formpath.libraryKit';
const uid = (p: string): string => `${p}${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
function load(): Kit[] {
  try { const v: unknown = JSON.parse(localStorage.getItem(KEY) ?? '[]'); if (Array.isArray(v)) { const k = (v as Kit[]).filter((x) => x && typeof x.id === 'string' && Array.isArray(x.items)); if (k.length) return k; } } catch { }
  return [{ id: 'kit-main', name: 'My Library', items: [] }];
}
const SECTIONS: ReadonlyArray<readonly [Kind, string]> = [['color', 'Colors'], ['graphic', 'Graphics'], ['text', 'Text Styles'], ['brush', 'Brushes'], ['symbol', 'Symbols']];

function thumbOf(doc: Doc, nodes: VNode[]): string | undefined {
  const c = document.createElement('canvas');
  c.width = c.height = 96;
  const g = c.getContext('2d'), b = selectionBounds(doc, nodes);
  if (!g || !Number.isFinite(b.x) || (b.w <= 0 && b.h <= 0)) return undefined;
  const k = Math.min(88 / Math.max(1e-6, b.w), 88 / Math.max(1e-6, b.h));
  g.setTransform(k, 0, 0, k, 48 - (b.x + b.w / 2) * k, 48 - (b.y + b.h / 2) * k);
  try { for (const n of nodes) renderNode(g, n, { doc, scale: k, outline: false, assets: () => null }); } catch { return undefined; }
  return c.toDataURL('image/png');
}

function describe(s: Partial<CharStyle>): string { return [s.font, s.style, typeof s.size === 'number' ? `${Math.round(s.size * 10) / 10} pt` : ''].filter(Boolean).join(' · '); }

export class LibrariesPanel {
  readonly body = el('<div class="cv-libp"></div>');
  private kits = load();
  private cur = (() => { try { return localStorage.getItem(CUR) ?? ''; } catch { return ''; } })();
  private readonly picker;
  private readonly lists = new Map<Kind, HTMLElement>();
  private readonly heads = new Map<Kind, HTMLElement>();
  private readonly empty = el('<p class="cv-libp-empty"></p>');

  constructor(private readonly engine: Engine) {
    if (!this.kits.some((k) => k.id === this.cur)) this.cur = this.kits[0].id;
    this.picker = selectCtl('', [], (id) => { this.cur = id; this.remember(); this.render(); });
    const head = el('<div class="cv-libp-head"></div>');
    head.append(this.picker.el,
      iconButton('add', t('New Library'), () => void this.newKit()),
      iconButton('settings', t('Rename Library'), () => void this.renameKit()),
      iconButton('delete', t('Delete Library'), () => this.deleteKit()));
    const add = el(`<div class="cv-libp-add"><span>${t('Add')}</span></div>`);
    add.append(
      iconButton('pColor', t('Add the fill color'), () => this.addColor()),
      iconButton('image', t('Add the selected art as a graphic'), () => this.addGraphic()),
      iconButton('pChar', t('Add the text style of the selected type'), () => this.addText()),
      iconButton('pBrushes', t('Add the current brush'), () => this.addBrush()),
      iconButton('pSymbols', t('Add the selected symbol'), () => this.addSymbol()));
    this.body.append(head, add);
    for (const [kind, label] of SECTIONS) {
      const h = el('<div class="cv-libp-section"></div>');
      setText(h, t(label));
      const list = el(`<div class="cv-libp-list is-${kind}"></div>`);
      this.heads.set(kind, h); this.lists.set(kind, list);
      this.body.append(h, list);
    }
    setText(this.empty, t('This library is empty. Select art, type, a brush or a symbol and use the buttons above to add it. Libraries are kept on this computer and work in every document.'));
    this.body.appendChild(this.empty);
    this.render();
  }

  private kit(): Kit { return this.kits.find((k) => k.id === this.cur) ?? this.kits[0]; }
  private remember(): void { try { localStorage.setItem(CUR, this.cur); } catch { } }
  private save(): boolean {
    try { localStorage.setItem(KEY, JSON.stringify(this.kits)); return true; } catch { this.engine.notice(t('The library is too large to keep on this computer.')); return false; }
  }
  private push(item: Item): void {
    const k = this.kit();
    k.items = [...k.items, item];
    if (!this.save()) { k.items = k.items.filter((x) => x.id !== item.id); return; }
    this.render();
  }

  private render(): void {
    this.picker.setChoices(this.kits.map((k) => [k.id, k.name] as const));
    this.picker.set(this.kit().id);
    const items = this.kit().items;
    for (const [kind] of SECTIONS) {
      const list = this.lists.get(kind) as HTMLElement, mine = items.filter((x) => x.kind === kind);
      setHidden(this.heads.get(kind) as HTMLElement, !mine.length);
      setHidden(list, !mine.length);
      patchList(list, mine, { key: (x) => x.id, create: (x) => this.tile(x), update: (n, x) => { const l = n.querySelector('.cv-libp-name'); if (l) setText(l as HTMLElement, x.name); } });
    }
    setHidden(this.empty, items.length > 0);
  }

  private tile(x: Item): HTMLElement {
    const n = el<HTMLButtonElement>(`<button class="cv-libp-tile is-${x.kind}" type="button"><span class="cv-libp-art"></span><span class="cv-libp-name"></span><span class="cv-libp-del" role="button" aria-label="${t('Remove from the library')}" title="${t('Remove from the library')}">${icon('close', 12)}</span></button>`);
    const art = q(n, '.cv-libp-art');
    if (x.kind === 'color' && x.paint) art.style.background = x.paint.type === 'color' ? cssColor(x.paint.color) : '';
    else if (x.thumb) art.appendChild(el(`<img alt="" src="${x.thumb}">`));
    else art.innerHTML = icon(x.kind === 'brush' ? 'pBrushes' : x.kind === 'text' ? 'pChar' : 'image', 16);
    setText(q(n, '.cv-libp-name'), x.name);
    setTitle(n, `${x.name} · ${t('Click to use')}`);
    n.addEventListener('click', (e) => {
      if ((e.target as HTMLElement).closest('.cv-libp-del')) { const k = this.kit(); k.items = k.items.filter((i) => i.id !== x.id); this.save(); this.render(); return; }
      this.use(x);
    });
    return n;
  }

  private use(x: Item): void {
    const e = this.engine;
    if (!e.doc) { e.notice(t('Open a document first.')); return; }
    if (x.kind === 'color' && x.paint) { e.setActivePaint(x.paint); return; }
    if (x.kind === 'text' && x.style) { if (!e.selected().some((n) => n.kind === 'text')) { e.notice(t('Select type to apply the text style.')); return; } e.setCharStyle(x.style); return; }
    if (x.kind === 'brush' && x.brush) { const [id] = e.addLibraryBrushes([{ ...x.brush, id: 'k' }]); e.currentBrush = id; if (e.hasSelection) e.applyBrush(id); else e.emit('options', null); return; }
    if (x.kind === 'symbol' && x.symbol) {
      const [id] = e.addLibrarySymbols([{ name: x.symbol.name, art: x.symbol.art, type: x.symbol.type, slice: x.symbol.slice }]);
      const v = e.current?.viewport;
      if (id && v) e.placeSymbol(id, v.toDoc(v.centerX, v.height / 2));
      return;
    }
    if (x.kind === 'graphic' && x.art) {
      const keep = e.clipboard;
      e.clipboard = { ...x.art, stamp: uid('kit'), assets: new Map() };
      e.paste('center');
      e.clipboard = keep;
    }
  }

  private addColor(): void {
    const p = this.engine.fillPaint;
    if (p.type !== 'color') { this.engine.notice(t('Set a solid fill color first.')); return; }
    this.push({ id: uid('c'), kind: 'color', name: cssColor(p.color), paint: p });
  }

  private addGraphic(): void {
    const e = this.engine, doc = e.doc;
    if (!doc || !e.hasSelection) { e.notice(t('Select the art to add first.')); return; }
    const keep = e.clipboard;
    e.copy();
    const c = e.clipboard;
    e.clipboard = keep;
    if (!c || c === keep) return;
    if (c.assets.size) { e.notice(t('Art with placed images cannot be kept in a library.')); return; }
    const { assets: _a, stamp: _s, ...art } = c;
    void _a; void _s;
    const first = c.nodes[0], name = c.nodes.length === 1 && first.name ? first.name : t('Graphic');
    this.push({ id: uid('g'), kind: 'graphic', name, art, thumb: thumbOf(doc, c.nodes) });
  }

  private addText(): void {
    const n = this.engine.selected().find((x): x is TextNode => x.kind === 'text');
    const s = n?.spans[0]?.style;
    if (!s) { this.engine.notice(t('Select type to add its text style.')); return; }
    const style: Partial<CharStyle> = {};
    for (const k of CHAR_STYLE_KEYS) if (s[k] !== undefined) (style as Record<string, unknown>)[k] = s[k];
    this.push({ id: uid('t'), kind: 'text', name: describe(style) || t('Text Style'), style });
  }

  private addBrush(): void {
    const doc = this.engine.doc, id = this.engine.currentBrush, def = doc?.brushes.find((b) => b.id === id);
    if (!def) { this.engine.notice(t('Choose a brush in the Brushes panel first.')); return; }
    this.push({ id: uid('b'), kind: 'brush', name: def.name, brush: def });
  }

  private addSymbol(): void {
    const e = this.engine, doc = e.doc, inst = e.selectedInstances()[0], def = inst ? e.symbolDef(inst.symbol) : null;
    if (!doc || !def) { e.notice(t('Select a symbol instance to add it.')); return; }
    this.push({ id: uid('s'), kind: 'symbol', name: def.name, symbol: { name: def.name, art: def.art, type: def.type, slice: def.slice }, thumb: thumbOf(doc, [def.art]) });
  }

  private async newKit(): Promise<void> {
    const v = await askForm(t('New Library'), [{ kind: 'text', key: 'name', label: t('Name'), value: t('Library') }]);
    const name = typeof v?.name === 'string' ? v.name.trim() : '';
    if (!name) return;
    const k = { id: uid('kit-'), name, items: [] };
    this.kits = [...this.kits, k];
    this.cur = k.id;
    this.save(); this.remember(); this.render();
  }

  private async renameKit(): Promise<void> {
    const k = this.kit();
    const v = await askForm(t('Rename Library'), [{ kind: 'text', key: 'name', label: t('Name'), value: k.name }]);
    const name = typeof v?.name === 'string' ? v.name.trim() : '';
    if (!name) return;
    k.name = name;
    this.save(); this.render();
  }

  private deleteKit(): void {
    const k = this.kit();
    if (this.kits.length === 1) { k.items = []; this.save(); this.render(); return; }
    this.kits = this.kits.filter((x) => x.id !== k.id);
    this.cur = this.kits[0].id;
    this.save(); this.remember(); this.render();
    this.engine.notice(`${t('Deleted the library')} ${k.name}.`);
  }
}
