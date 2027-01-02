import type { CharStyle, Engine, ParaStyle, TextNode } from '@formai/vector/engine';
import { typeDefaults } from '@formai/vector/tools/type';
import { check, iconButton, numField, row, seg, selectCtl, typing, type Ctl, type PropertiesSection } from '@formai/vector/ui/kit';
import { aliasesOf, families, isVariableFamily, stylesOf, variationOf, type VariationInfo } from '../../io/fonts';
import { el, q, setHtml } from '../dom';
import { icon } from '../icons';
import { currentStyle, setChar, texts } from './type';

const shownText = (e: Engine): TextNode | null => typing.editor?.node() ?? texts(e)[0] ?? null;

/** An icon in the place of a field's label; the name stays as its tooltip and for screen readers. */
function iconLabel<T>(c: Ctl<T>, name: string, label: string): Ctl<T> {
  const l = el('<span class="cv-pf-label"></span>');
  setHtml(l, icon(name, 16), name);
  const old = c.el.querySelector('.cv-pf-label');
  if (old) old.replaceWith(l); else c.el.prepend(l);
  c.el.title = label;
  q(c.el, 'input, select').setAttribute('aria-label', label);
  return c;
}

/** Character, as the Properties panel shows it for type: the settings used most, on the same style as the Character panel. */
export function characterSection(engine: Engine, run: (cmd: string) => void): PropertiesSection {
  const set = (p: Partial<CharStyle>): void => setChar(engine, p);
  const font = selectCtl('', [], (v) => { const now = currentStyle(engine)?.style ?? 'Regular', has = stylesOf(v); set({ font: v, style: has.includes(now) ? now : has[0] ?? 'Regular' }); }, { search: 'Search', terms: aliasesOf });
  let face = '', variable: VariationInfo | null = null;
  const style = selectCtl('', [], (v) => { const inst = variable?.instances.find((i) => i.name === v); set({ style: v, axes: inst ? { ...inst.coords } : undefined }); });
  const size = iconLabel(numField('', 'pt', (v) => set({ size: v }), { min: 0.1, max: 1296 }), 'tySize', 'Size');
  const leading = iconLabel(numField('', 'pt', (v) => set({ leading: v }), { min: 0, max: 5000 }), 'tyLeading', 'Leading');
  const kerning = iconLabel(selectCtl('', [['auto', 'Auto'], ['optical', 'Optical'], ['none', 'None']], (v) => set({ kerning: v as CharStyle['kerning'] })), 'tyKerning', 'Kerning');
  const tracking = iconLabel(numField('', '‰', (v) => set({ tracking: v }), { min: -1000, max: 10000, step: 10 }), 'tyTracking', 'Tracking');
  const more = iconButton('more3', 'More Options', () => run('panel-character'), 16);
  const body = el('<div class="cv-typef"></div>');
  const last = row(kerning.el, tracking.el);
  const styleRow = row(style.el, more);
  styleRow.classList.add('cv-typef-style');
  body.append(font.el, styleRow, row(size.el, leading.el), last);
  return {
    title: 'Character', el: body,
    sync: () => {
      if (!shownText(engine)) return false;
      const st = currentStyle(engine), fam = st?.font ?? typeDefaults.font, now = `${fam}|${st?.style ?? typeDefaults.style}`;
      if (now !== face) {
        face = now;
        variable = null;
        void variationOf(fam, st?.style ?? typeDefaults.style).then((info) => { if (face === now) variable = info; });
      }
      font.setChoices(families().map((f) => [f, isVariableFamily(f) ? `${f} (Variable)` : f] as const));
      font.set(fam);
      style.setChoices(stylesOf(fam).map((s) => [s, s] as const));
      style.set(st?.style ?? typeDefaults.style);
      size.set(st?.size ?? typeDefaults.size);
      leading.set(st ? st.leading ?? Math.round(st.size * 1.2 * 100) / 100 : null);
      kerning.set(st?.kerning ?? 'auto');
      tracking.set(st?.tracking ?? 0);
      return true;
    },
  };
}

/** Paragraph, as the Properties panel shows it for type: the seven alignments and hyphenation. */
export function paragraphSection(engine: Engine, run: (cmd: string) => void): PropertiesSection {
  const set = (p: Partial<ParaStyle>): void => { const n = typing.editor?.node(); engine.setParaStyle(p, n ? [n.id] : undefined); };
  const align = seg([{ id: 'left', label: 'Align left', icon: 'alignLeft' }, { id: 'center', label: 'Align center', icon: 'alignCenter' }, { id: 'right', label: 'Align right', icon: 'alignRight' }, { id: 'justify', label: 'Justify with last line aligned left', icon: 'alignJustify' }, { id: 'justify_center', label: 'Justify with last line centered', icon: 'vJustifyCenter' }, { id: 'justify_right', label: 'Justify with last line aligned right', icon: 'vJustifyRight' }, { id: 'justify_all', label: 'Justify all lines', icon: 'vJustifyAll' }], (id) => set({ align: id as ParaStyle['align'] }));
  const hyph = check('Hyphenate', (v) => set({ hyphenate: v }));
  const body = el('<div class="cv-typef"></div>'), top = row(align.el, iconButton('more3', 'More Options', () => run('panel-paragraph'), 16));
  top.classList.add('cv-typef-align');
  body.append(top, hyph.el);
  return {
    title: 'Paragraph', el: body,
    sync: () => {
      const para = shownText(engine)?.para;
      if (!para) return false;
      align.set(para.align);
      hyph.set(!!para.hyphenate);
      return true;
    },
  };
}
