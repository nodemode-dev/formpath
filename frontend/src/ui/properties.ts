import type { Engine, ShapeMode } from '@formai/vector/engine';
import { PanelGroup } from './panel-group';
import type { AlignAction } from '@formai/vector/engine/ops/objects';
import type { PathfinderOp } from '@formai/vector/engine/ops/paths';
import { el, setDisabled, setText } from './dom';
import { numField, row, section, seg } from '@formai/vector/ui/kit';
import { iconButton } from '@formai/vector/ui/kit/panels/kit';

export class AlignPanel {
  readonly body = el('<div class="cv-kit-page cv-alignp"></div>');
  private to: 'selection' | 'artboard' | 'key' = 'selection';
  private readonly toCtl;
  private readonly spacing;

  constructor(private readonly engine: Engine) {
    const btn = (name: string, label: string, action: AlignAction): HTMLButtonElement => iconButton(name, label, () => this.align(action), 18);
    const objects = row(btn('alignLeftEdge', 'Horizontal Align Left', 'left'), btn('alignHcenterEdge', 'Horizontal Align Center', 'horizontal_center'), btn('alignRightEdge', 'Horizontal Align Right', 'right'), btn('alignTopEdge', 'Vertical Align Top', 'top'), btn('alignVcenterEdge', 'Vertical Align Center', 'vertical_center'), btn('alignBottomEdge', 'Vertical Align Bottom', 'bottom'));
    const dist = row(btn('alignTopEdge', 'Vertical Distribute Top', 'distribute_top'), btn('alignVcenterEdge', 'Vertical Distribute Center', 'distribute_vertical_center'), btn('alignBottomEdge', 'Vertical Distribute Bottom', 'distribute_bottom'), btn('alignLeftEdge', 'Horizontal Distribute Left', 'distribute_left'), btn('alignHcenterEdge', 'Horizontal Distribute Center', 'distribute_horizontal_center'), btn('alignRightEdge', 'Horizontal Distribute Right', 'distribute_right'));
    this.spacing = numField('Spacing', 'pt', () => undefined, { min: -10000, max: 10000, title: 'Leave empty to space evenly' });
    const spaceRow = row(btn('distributeV', 'Vertical Distribute Space', 'distribute_vertical_space'), btn('distributeH', 'Horizontal Distribute Space', 'distribute_horizontal_space'), this.spacing.el);
    this.toCtl = seg([{ id: 'selection', label: 'Selection' }, { id: 'key', label: 'Key Object' }, { id: 'artboard', label: 'Artboard' }], (id) => { this.to = id as typeof this.to; this.toCtl.set(id); });
    this.toCtl.set('selection');
    this.body.append(section('Align Objects'), objects, section('Distribute Objects'), dist, section('Distribute Spacing'), spaceRow, section('Align To'), this.toCtl.el);
    this.spacing.set(null);
  }

  private align(a: AlignAction): void {
    const e = this.engine, ids = e.targetIds();
    const raw = (this.spacing.el.querySelector('input') as HTMLInputElement).value.trim(), sp = raw === '' ? null : parseFloat(raw);
    e.align(a, this.to, this.to === 'key' ? ids[ids.length - 1] ?? null : null, Number.isFinite(sp as number) ? sp : null);
  }
}

export class PathfinderPanel {
  readonly body = el('<div class="cv-kit-page cv-pfp"></div>');
  private frame = 0;
  constructor(engine: Engine) {
    const b = (name: string, label: string, op: PathfinderOp): HTMLButtonElement => iconButton(name, label, () => engine.pathfinder(op), 20);
    const m = (name: string, label: string, op: PathfinderOp, sm: ShapeMode): HTMLButtonElement => {
      const btn = iconButton(name, label, (ev) => { if (!engine.shapeMode(sm)) engine.pathfinder(op, undefined, ev.altKey); }, 20);
      btn.title = `${label} (Alt-click makes a compound shape)`;
      return btn;
    };
    const modes = row(m('pfUnite', 'Unite', 'unite', 'add'), m('pfMinusFront', 'Minus Front', 'minus_front', 'subtract'), m('pfIntersect', 'Intersect', 'intersect', 'intersect'), m('pfExclude', 'Exclude', 'exclude', 'exclude'));
    const expand = el<HTMLButtonElement>('<button class="cv-btn" type="button">Expand</button>');
    expand.addEventListener('click', () => engine.expandCompoundShape());
    modes.appendChild(expand);
    const finders = row(b('pfDivide', 'Divide', 'divide'), b('pfTrim', 'Trim', 'trim'), b('pfMerge', 'Merge', 'merge'), b('pfCrop', 'Crop', 'crop'), b('pfOutline', 'Outline', 'outline'), b('pfMinusBack', 'Minus Back', 'minus_back'));
    const more = iconButton('dots', 'Pathfinder panel menu', () => PanelGroup.menuHost?.(more, ['compound-shape-make', 'compound-shape-release', 'compound-shape-expand', '-', 'pf-options']), 16);
    const head = el('<div class="cv-kit-section cv-pfp-head"></div>');
    const title = el('<span></span>');
    setText(title, 'Shape Modes');
    head.append(title, more);
    this.body.append(head, modes, section('Pathfinders'), finders);
    const sync = (): void => { this.frame = 0; setDisabled(expand, engine.compoundShapeTargets().length === 0); };
    for (const k of ['selection', 'doc', 'active'] as const) engine.on(k, () => { if (!this.frame) this.frame = requestAnimationFrame(sync); });
    sync();
  }
}
