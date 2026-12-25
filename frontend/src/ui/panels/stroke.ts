import { BLEND_MODES, type BlendMode, type Engine } from '@formai/vector/engine';
import { el, q, setChecked, setDisabled, setHidden, setText, setTitle } from '../dom';
import { check, row, selectCtl, slider, type Ctl } from '@formai/vector/ui/kit';

export class TransparencyPanel {
  readonly body = el('<div class="cv-kit-page cv-transp"></div>');
  private frame = 0;
  private readonly blend;
  private readonly opacity;
  private readonly makeBtn: HTMLButtonElement;
  private readonly clip;
  private readonly invert;
  private readonly disable;
  private readonly link;
  private readonly isolate;
  private readonly knockout;
  private readonly koShape;
  private readonly maskRow = el('<div class="cv-transp-mask"></div>');

  constructor(private readonly engine: Engine) {
    this.blend = selectCtl('Mode', BLEND_MODES.map((b) => [b.id, b.label] as const), (v) => engine.setObjectProps({ blend: v as BlendMode }));
    this.opacity = slider(engine, 'Opacity', 0, 100, (v) => engine.setObjectProps({ opacity: v / 100 }), { unit: '%' });
    this.makeBtn = el<HTMLButtonElement>('<button class="cv-btn" type="button">Make Mask</button>');
    this.makeBtn.addEventListener('click', () => { if (engine.selected().some((n) => n.mask)) engine.releaseOpacityMask(); else engine.makeOpacityMask(); });
    this.clip = check('Clip', (on) => engine.setOpacityMask({ clip: on }));
    this.invert = check('Invert Mask', (on) => engine.setOpacityMask({ invert: on }));
    this.disable = check('Disable', (on) => engine.setOpacityMask({ disabled: on }));
    this.link = check('Link', (on) => engine.setOpacityMask({ linked: on }));
    this.isolate = check('Isolate Blending', (on) => engine.setObjectProps({ isolate: on }));
    this.knockout = triCheck('Knockout Group', (v) => engine.setObjectProps({ knockout: v }));
    this.koShape = check('Opacity and Mask Define Knockout Shape', (on) => engine.setObjectProps({ knockoutShape: on }));
    this.maskRow.append(this.clip.el, this.invert.el, this.disable.el, this.link.el);
    this.body.append(this.blend.el, this.opacity.el, row(this.makeBtn), this.maskRow, this.isolate.el, this.knockout.el, this.koShape.el);
    for (const k of ['selection', 'doc', 'active'] as const) engine.on(k, () => this.queue());
    this.sync();
  }

  private queue(): void { if (!this.frame) this.frame = requestAnimationFrame(() => { this.frame = 0; this.sync(); }); }

  private sync(): void {
    const n = this.engine.selected()[0], has = !!n;
    this.blend.set(n?.blend ?? 'normal');
    this.opacity.set(Math.round((n?.opacity ?? 1) * 100));
    for (const c of [this.blend, this.opacity, this.isolate, this.knockout, this.koShape]) c.enable(has);
    setText(this.makeBtn, n?.mask ? 'Release' : 'Make Mask');
    this.makeBtn.disabled = !has;
    setHidden(this.maskRow, !n?.mask);
    this.clip.set(!!n?.mask?.clip);
    this.invert.set(!!n?.mask?.invert);
    this.disable.set(!!n?.mask?.disabled);
    this.link.set(n?.mask ? n.mask.linked : true);
    this.isolate.set(!!n?.isolate);
    this.knockout.set(n?.knockout ?? false);
    this.koShape.set(!!n?.knockoutShape);
  }
}

function triCheck(label: string, change: (v: boolean | 'inherit') => void): Ctl<boolean | 'inherit'> {
  const n = el('<label class="cv-check"><input type="checkbox"><span></span></label>');
  setText(q(n, 'span'), label);
  const c = q<HTMLInputElement>(n, 'input');
  let cur: boolean | 'inherit' = false;
  const show = (v: boolean | 'inherit'): void => {
    cur = v;
    setChecked(c, v === true);
    if (c.indeterminate !== (v === 'inherit')) c.indeterminate = v === 'inherit';
    setTitle(n, v === 'inherit' ? `${label}: inherit from the enclosing group` : `${label}: ${v ? 'on' : 'off'}`);
  };
  c.addEventListener('change', () => { const next = cur === false ? true : cur === true ? 'inherit' : false; show(next); change(next); });
  return { el: n, set: show, enable: (on) => setDisabled(c, !on) };
}
