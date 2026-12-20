import { updateNodes } from '@formai/vector/engine/doc';
import { effectDef, effectDefaults } from '@formai/vector/engine/effects';
import { effect } from '@formai/vector/engine/paint';
import { renderNode } from '@formai/vector/engine/render';
import { geomBounds } from '@formai/vector/engine/bounds';
import { LIGHTING_PRESETS, lightingPreset, lightsToParam, rotator, ROTATION_PRESETS, SURFACE_CHOICES, surfaceSpecs, surfacesToParam, type SurfSpec } from '@formai/vector/engine/threed';
import type { Effect, Engine } from '@formai/vector/engine';
import { Dialog } from '../dialogs';
import { formHooks, type FieldValue } from '@formai/vector/ui/kit';
import { el, q, setClass, setHidden, setText } from '../dom';
import { enhanceSelect } from '../dropdown';
import { icon } from '../icons';
import { t } from '../../i18n';

type Params = Effect['params'];
export const THREE_D_WINDOW = new Set(['3d.extrude', '3d.revolve', '3d.rotate']);
const cap = (s: string): string => s.split('_').map((w) => (w ? w[0].toUpperCase() + w.slice(1) : w)).join(' ');
const num = (p: Params, k: string, d: number): number => (typeof p[k] === 'number' ? (p[k] as number) : d);
const str = (p: Params, k: string, d: string): string => (typeof p[k] === 'string' ? (p[k] as string) : d);
const MATERIALS: ReadonlyArray<readonly [string, string]> = [['plastic', 'Plastic'], ['matte', 'Matte'], ['metal', 'Metal'], ['brushed_metal', 'Brushed Metal'], ['wood', 'Wood'], ['rough', 'Rough'], ['wireframe', 'Wireframe'], ['flat', 'Flat']];

interface Ctl { el: HTMLElement; set(v: Params[string]): void }

function rangeRow(label: string, min: number, max: number, unit: string, step: number, change: (v: number) => void): Ctl {
  const n = el(`<label class="cv-3dw-row"><span class="cv-3dw-label"></span><input type="range" min="${min}" max="${max}" step="${step}"><span class="cv-num"><input type="number" min="${min}" max="${max}" step="${step}"><span class="cv-unit"></span></span></label>`);
  setText(q(n, '.cv-3dw-label'), t(label));
  setText(q(n, '.cv-unit'), unit);
  const r = q<HTMLInputElement>(n, 'input[type="range"]'), b = q<HTMLInputElement>(n, 'input[type="number"]');
  const put = (v: number): void => { const c = Math.max(min, Math.min(max, v)); r.value = String(c); b.value = String(Math.round(c * 100) / 100); change(c); };
  r.addEventListener('input', () => put(Number(r.value)));
  b.addEventListener('change', () => { const v = Number(b.value); if (Number.isFinite(v)) put(v); });
  b.addEventListener('keydown', (e) => e.stopPropagation());
  return { el: n, set: (v) => { const x = typeof v === 'number' ? v : min; r.value = String(x); b.value = String(Math.round(x * 100) / 100); } };
}

function selectRow(label: string, choices: ReadonlyArray<readonly [string, string]>, change: (v: string) => void): Ctl & { choices(c: ReadonlyArray<readonly [string, string]>): void } {
  const n = el('<label class="cv-3dw-row"><span class="cv-3dw-label"></span><select class="cv-select"></select></label>');
  setText(q(n, '.cv-3dw-label'), t(label));
  const s = q<HTMLSelectElement>(n, 'select');
  const fill = (c: ReadonlyArray<readonly [string, string]>): void => { s.textContent = ''; for (const [id, l] of c) { const o = document.createElement('option'); o.value = id; o.textContent = t(l); s.appendChild(o); } };
  fill(choices);
  s.addEventListener('change', () => change(s.value));
  enhanceSelect(s);
  return { el: n, set: (v) => { s.value = String(v ?? ''); }, choices: fill };
}

function checkRow(label: string, change: (v: boolean) => void): Ctl {
  const n = el('<label class="cv-check"><input type="checkbox"><span></span></label>');
  setText(q(n, 'span'), t(label));
  const c = q<HTMLInputElement>(n, 'input');
  c.addEventListener('change', () => change(c.checked));
  return { el: n, set: (v) => { c.checked = !!v; } };
}

function block(title: string, ...kids: HTMLElement[]): HTMLElement {
  const b = el('<section class="cv-3dw-block"><h4 class="cv-3dw-head"></h4></section>');
  setText(q(b, 'h4'), t(title));
  b.append(...kids);
  return b;
}

function drawCube(c: HTMLCanvasElement, rx: number, ry: number, rz: number): void {
  const g = c.getContext('2d');
  if (!g) return;
  const W = c.width, H = c.height, s = W * 0.24, R = rotator(rx, ry, rz);
  g.clearRect(0, 0, W, H);
  g.strokeStyle = 'rgba(160,160,170,0.35)'; g.lineWidth = 1;
  g.beginPath(); g.moveTo(W / 2, 8); g.lineTo(W / 2, H - 8); g.moveTo(8, H / 2); g.lineTo(W - 8, H / 2); g.stroke();
  const V = [[-1, -1, -1], [1, -1, -1], [1, 1, -1], [-1, 1, -1], [-1, -1, 1], [1, -1, 1], [1, 1, 1], [-1, 1, 1]].map((v) => R.fwd([v[0], v[1], v[2]]));
  const F: Array<[number[], number[], string]> = [[[4, 5, 6, 7], [0, 0, 1], 'front'], [[1, 0, 3, 2], [0, 0, -1], 'back'], [[0, 4, 7, 3], [-1, 0, 0], 'side'], [[5, 1, 2, 6], [1, 0, 0], 'side'], [[0, 1, 5, 4], [0, -1, 0], 'side'], [[7, 6, 2, 3], [0, 1, 0], 'side']];
  const css = getComputedStyle(c), accent = css.getPropertyValue('--accent-color').trim() || '#f97316';
  const faces = F.map(([ix, nrm, role]) => { const nz = R.fwd([nrm[0], nrm[1], nrm[2]]); return { ix, nz, role, z: ix.reduce((a, i) => a + V[i][2], 0) / 4 }; }).filter((f) => f.nz[2] > 0.001).sort((a, b) => a.z - b.z);
  for (const f of faces) {
    g.beginPath();
    f.ix.forEach((i, k) => { const x = W / 2 + V[i][0] * s, y = H / 2 + V[i][1] * s; if (k) g.lineTo(x, y); else g.moveTo(x, y); });
    g.closePath();
    const lit = 0.45 + 0.55 * Math.max(0, f.nz[2] * 0.7 - f.nz[0] * 0.2 - f.nz[1] * 0.3);
    g.globalAlpha = f.role === 'front' ? 1 : 0.85;
    g.fillStyle = f.role === 'front' ? accent : `rgb(${Math.round(150 * lit + 40)},${Math.round(150 * lit + 40)},${Math.round(156 * lit + 44)})`;
    g.fill();
    g.globalAlpha = 1;
    g.strokeStyle = 'rgba(0,0,0,0.45)'; g.stroke();
  }
}

export async function threeDDialog(engine: Engine, id: string, slot?: { node: string; index: number }): Promise<boolean> {
  const def = effectDef(id);
  if (!def || !engine.current) return false;
  const ids = slot ? [slot.node] : engine.targetIds();
  if (!ids.length) { engine.notice(`Select an object to apply ${def.label}.`); return false; }
  const node = slot ? engine.nodeById(slot.node) : null, editing = !!slot && slot.index >= 0 && !!node;
  const v: Params = { ...effectDefaults(id), ...(editing && node ? node.ap.effects[slot.index]?.params ?? {} : engine.lastEffect?.id === id ? engine.lastEffect.params : {}) };
  const put = (fx: Effect[]): Effect[] => (editing && slot ? fx.map((e, i) => (i === slot.index ? { ...e, params: { ...v } } : e)) : [...fx, effect(id, { ...v })]);
  engine.beginDrag(def.label);
  const origin = engine.dragOrigin;
  if (!origin) return false;
  let preview = true, frame = 0;
  const show = (): void => {
    if (frame) return;
    frame = requestAnimationFrame(() => { frame = 0; if (!engine.dragging) return; try { engine.dragTo(preview ? updateNodes(origin, ids, (n) => ({ ...n, ap: { ...n.ap, effects: put(n.ap.effects) } })) : origin); } catch (err) { engine.notice(`${def.label}: ${err instanceof Error ? err.message : String(err)}`, 'error'); } });
  };
  const set = (patch: Params): void => { Object.assign(v, patch); sync(); show(); };

  const dlg = new Dialog(t(def.label), 600);
  dlg.scrim.querySelector('.cv-dialog')?.classList.add('cv-3dw');
  const cube = el<HTMLCanvasElement>('<canvas class="cv-3dw-cube" width="176" height="176" aria-label="Drag to turn the object"></canvas>');
  cube.title = t('Drag to turn the object');
  const position = selectRow('Position', [['custom', 'Custom Rotation'], ...Object.keys(ROTATION_PRESETS).map((k) => [k, cap(k)] as const)], (p) => { const r = ROTATION_PRESETS[p]; if (r) set({ rx: r[0], ry: r[1], rz: r[2] }); });
  const rx = rangeRow('X', -180, 180, '°', 1, (x) => set({ rx: x })), ry = rangeRow('Y', -180, 180, '°', 1, (x) => set({ ry: x })), rz = rangeRow('Z', -180, 180, '°', 1, (x) => set({ rz: x }));
  const persp = rangeRow('Perspective', 0, 160, '°', 1, (x) => set({ perspective: x }));
  const top = el('<div class="cv-3dw-top"></div>'), dials = el('<div class="cv-3dw-dials"></div>');
  dials.append(position.el, rx.el, ry.el, rz.el, persp.el);
  top.append(cube, dials);

  const ctls: Record<string, Ctl> = {};
  const depth = rangeRow('Depth', 0, 500, 'pt', 1, (x) => set({ depth: x }));
  const capOn = el<HTMLButtonElement>(`<button class="cv-3dw-cap" type="button">${icon('p3d', 16)}</button>`), capOff = el<HTMLButtonElement>(`<button class="cv-3dw-cap" type="button">${icon('contents', 16)}</button>`);
  capOn.title = t('Cap on: the object looks solid'); capOff.title = t('Cap off: the object looks hollow');
  capOn.addEventListener('click', () => set({ cap: true })); capOff.addEventListener('click', () => set({ cap: false }));
  const capRow = el('<div class="cv-3dw-row"><span class="cv-3dw-label"></span><span class="cv-3dw-caps"></span></div>');
  setText(q(capRow, '.cv-3dw-label'), t('Cap'));
  q(capRow, '.cv-3dw-caps').append(capOn, capOff);
  const bevel = selectRow('Bevel', [['none', 'None'], ['classic', 'Classic'], ['rounded', 'Rounded']], (b) => set({ bevel: b }));
  const bevelH = rangeRow('Bevel Height', 0, 50, 'pt', 0.5, (x) => set({ bevel_height: x }));
  const angle = rangeRow('Angle', 1, 360, '°', 1, (x) => set({ angle: x })), offset = rangeRow('Offset', 0, 500, 'pt', 1, (x) => set({ offset: x }));
  const from = selectRow('From', [['left', 'Left Edge'], ['right', 'Right Edge']], (x) => set({ from: x }));
  const shapeBlock = id === '3d.extrude' ? block('Extrude and Bevel', depth.el, capRow, bevel.el, bevelH.el) : id === '3d.revolve' ? block('Revolve', angle.el, offset.el, from.el, capRow) : null;
  const material = selectRow('Surface', MATERIALS.filter(([m]) => id === '3d.rotate' || m !== 'flat'), (m) => set({ material: m }));
  const shading = el('<label class="cv-3dw-row"><span class="cv-3dw-label"></span><input class="cv-color" type="color"></label>');
  setText(q(shading, '.cv-3dw-label'), t('Shading Color'));
  const shadeIn = q<HTMLInputElement>(shading, 'input');
  shadeIn.addEventListener('input', () => set({ shading_color: shadeIn.value }));
  const surfBlock = block('Surface', material.el, shading);

  const lightPreset = selectRow('Lighting', [...Object.entries(LIGHTING_PRESETS).map(([k, x]) => [k, x.label] as const), ['custom', 'Custom']], (k) => { const pr = LIGHTING_PRESETS[k]; if (pr) set({ lights: lightsToParam(pr.lights), ambient: pr.ambient }); });
  ctls.ambient = rangeRow('Ambient Light', 0, 100, '%', 1, (x) => set({ ambient: x }));
  ctls.highlight = rangeRow('Highlight', 0, 100, '%', 1, (x) => set({ highlight: x }));
  ctls.ray_trace = checkRow('Ray Tracing', (x) => set({ ray_trace: x }));
  ctls.shadow = checkRow('Shadow', (x) => set({ shadow: x }));
  ctls.shadow_distance = rangeRow('Shadow Distance', 0, 500, 'pt', 1, (x) => set({ shadow_distance: x }));
  ctls.shadow_opacity = rangeRow('Shadow Opacity', 0, 100, '%', 1, (x) => set({ shadow_opacity: x }));
  const more = el('<div class="cv-3dw-more" hidden></div>');
  more.append(block('Lighting', lightPreset.el, ctls.ambient.el, ctls.highlight.el, ctls.ray_trace.el), block('Shadow', ctls.shadow.el, ctls.shadow_distance.el, ctls.shadow_opacity.el));

  dlg.body.append(top, ...(shapeBlock ? [shapeBlock] : []), surfBlock, more);

  const prevRow = el('<label class="cv-check cv-3dw-preview"><input type="checkbox" checked><span></span></label>');
  setText(q(prevRow, 'span'), t('Preview'));
  q<HTMLInputElement>(prevRow, 'input').addEventListener('change', (e) => { preview = (e.target as HTMLInputElement).checked; show(); });
  const mapBtn = el<HTMLButtonElement>('<button class="cv-btn" type="button"></button>'), moreBtn = el<HTMLButtonElement>('<button class="cv-btn" type="button"></button>');
  setText(mapBtn, t('Map Art...'));
  setText(moreBtn, t('More Options'));
  moreBtn.addEventListener('click', () => { const open = more.hidden; setHidden(more, !open); setText(moreBtn, t(open ? 'Fewer Options' : 'More Options')); });
  mapBtn.addEventListener('click', () => void mapArtDialog(engine, id, v).then((patch) => { if (patch) set(patch); }));
  const cancel = el<HTMLButtonElement>('<button class="cv-btn" type="button"></button>'), ok = el<HTMLButtonElement>('<button class="cv-btn cv-btn-primary" type="button"></button>');
  setText(cancel, t('Cancel')); setText(ok, t('OK'));
  const spacer = el('<span class="cv-3dw-spacer"></span>');
  dlg.foot.append(prevRow, ...(id === '3d.revolve' ? [] : [mapBtn]), moreBtn, spacer, cancel, ok);

  let dragging: { x: number; y: number; rx: number; ry: number } | null = null;
  cube.addEventListener('pointerdown', (e) => { cube.setPointerCapture(e.pointerId); dragging = { x: e.clientX, y: e.clientY, rx: num(v, 'rx', 0), ry: num(v, 'ry', 0) }; });
  cube.addEventListener('pointermove', (e) => { if (!dragging) return; const wrap = (a: number): number => ((((a + 180) % 360) + 360) % 360) - 180; set({ ry: Math.round(wrap(dragging.ry + (e.clientX - dragging.x) * 0.8)), rx: Math.round(wrap(dragging.rx - (e.clientY - dragging.y) * 0.8)) }); });
  cube.addEventListener('pointerup', () => { dragging = null; });

  function sync(): void {
    const x = num(v, 'rx', 0), y = num(v, 'ry', 0), z = num(v, 'rz', 0);
    drawCube(cube, x, y, z);
    rx.set(x); ry.set(y); rz.set(z); persp.set(num(v, 'perspective', 0));
    position.set(Object.entries(ROTATION_PRESETS).find(([, r]) => Math.abs(r[0] - x) < 0.01 && Math.abs(r[1] - y) < 0.01 && Math.abs(r[2] - z) < 0.01)?.[0] ?? 'custom');
    depth.set(num(v, 'depth', 50)); bevel.set(str(v, 'bevel', 'none')); bevelH.set(num(v, 'bevel_height', 4));
    setClass(bevelH.el, 'is-off', str(v, 'bevel', 'none') === 'none');
    angle.set(num(v, 'angle', 360)); offset.set(num(v, 'offset', 0)); from.set(str(v, 'from', 'left'));
    const on = v.cap !== false;
    setClass(capOn, 'is-active', on); setClass(capOff, 'is-active', !on);
    material.set(str(v, 'material', id === '3d.rotate' ? 'flat' : 'plastic'));
    shadeIn.value = /^#[0-9a-f]{6}$/i.test(str(v, 'shading_color', '')) ? str(v, 'shading_color', '#000000') : '#000000';
    lightPreset.set(lightingPreset(v));
    for (const k of ['ambient', 'highlight', 'shadow_distance', 'shadow_opacity']) ctls[k].set(num(v, k, 0));
    ctls.ray_trace.set(v.ray_trace === true); ctls.shadow.set(v.shadow === true);
    setText(mapBtn, `${t('Map Art...')}${str(v, 'map_symbol', '') || Object.values(surfaceSpecs(v) ?? {}).some((s) => s.texture) ? ' ·' : ''}`);
  }

  sync();
  show();
  return new Promise<boolean>((done) => {
    let settled = false;
    const finish = (yes: boolean): void => {
      if (settled) return;
      settled = true;
      if (frame) { cancelAnimationFrame(frame); frame = 0; }
      if (yes) {
        engine.dragTo(updateNodes(origin, ids, (n) => ({ ...n, ap: { ...n.ap, effects: put(n.ap.effects) } })));
        engine.commitDrag();
        engine.lastEffect = { id, params: { ...v } };
        formHooks.onResult?.(def.label, { ...v } as Record<string, FieldValue>);
      } else if (engine.dragging) engine.cancelDrag();
      dlg.close();
      dlg.scrim.remove();
      done(yes);
    };
    ok.addEventListener('click', () => finish(true));
    cancel.addEventListener('click', () => finish(false));
    dlg.onClose = () => finish(false);
    dlg.open(ok);
  });
}

export async function mapArtDialog(engine: Engine, id: string, v: Params): Promise<Params | null> {
  const doc = engine.doc;
  if (!doc) return null;
  const surfaces = SURFACE_CHOICES[id] ?? [['front', 'Front']];
  const specs: Record<string, SurfSpec> = { ...(surfaceSpecs(v) ?? {}) };
  const work: Record<string, { sym: string; scale: number; x: number; y: number }> = {};
  for (const [s] of surfaces) {
    if (s === 'front') work[s] = { sym: str(v, 'map_symbol', ''), scale: num(v, 'map_scale', 100), x: num(v, 'map_x', 0), y: num(v, 'map_y', 0) };
    else { const sp = specs[s] ?? {}; const tex = typeof sp.texture === 'string' ? sp.texture : ''; work[s] = { sym: doc.symbols.some((x) => x.id === tex) ? tex : '', scale: typeof sp.texture_scale === 'number' ? sp.texture_scale : 100, x: typeof sp.texture_offset_x === 'number' ? sp.texture_offset_x : 0, y: typeof sp.texture_offset_y === 'number' ? sp.texture_offset_y : 0 }; }
  }
  let at = 0, shade = v.shade_art !== false;
  const dlg = new Dialog(t('Map Art'), 520);
  dlg.scrim.querySelector('.cv-dialog')?.classList.add('cv-mapart');
  const symbol = selectRow('Symbol', [['', 'None'], ...doc.symbols.map((s) => [s.id, s.name] as const)], (x) => { work[surfaces[at][0]].sym = x; sync(); });
  const nav = el('<div class="cv-3dw-row"><span class="cv-3dw-label"></span><span class="cv-mapart-nav"></span></div>');
  setText(q(nav, '.cv-3dw-label'), t('Surface'));
  const prev = el<HTMLButtonElement>(`<button class="cv-icon-btn" type="button">${icon('chevronLeft', 14)}</button>`), next = el<HTMLButtonElement>(`<button class="cv-icon-btn" type="button">${icon('chevronRight', 14)}</button>`), which = el('<span class="cv-mapart-which"></span>');
  prev.setAttribute('aria-label', t('Previous surface')); next.setAttribute('aria-label', t('Next surface'));
  prev.addEventListener('click', () => { at = (at + surfaces.length - 1) % surfaces.length; sync(); });
  next.addEventListener('click', () => { at = (at + 1) % surfaces.length; sync(); });
  q(nav, '.cv-mapart-nav').append(prev, which, next);
  const stage = el<HTMLCanvasElement>('<canvas class="cv-mapart-stage" width="472" height="200"></canvas>');
  const scale = rangeRow('Scale', 5, 400, '%', 1, (x) => { work[surfaces[at][0]].scale = x; draw(); });
  const ox = rangeRow('Offset X', -500, 500, 'pt', 1, (x) => { work[surfaces[at][0]].x = x; draw(); }), oy = rangeRow('Offset Y', -500, 500, 'pt', 1, (x) => { work[surfaces[at][0]].y = x; draw(); });
  const fit = el<HTMLButtonElement>('<button class="cv-btn" type="button"></button>'), clear = el<HTMLButtonElement>('<button class="cv-btn" type="button"></button>'), clearAll = el<HTMLButtonElement>('<button class="cv-btn" type="button"></button>');
  setText(fit, t('Scale to Fit')); setText(clear, t('Clear')); setText(clearAll, t('Clear All'));
  fit.addEventListener('click', () => { Object.assign(work[surfaces[at][0]], { scale: 100, x: 0, y: 0 }); sync(); });
  clear.addEventListener('click', () => { work[surfaces[at][0]].sym = ''; sync(); });
  clearAll.addEventListener('click', () => { for (const k of Object.keys(work)) work[k].sym = ''; sync(); });
  const shadeRow = checkRow('Shade Artwork', (x) => { shade = x; });
  shadeRow.set(shade);
  const actions = el('<div class="cv-3dw-actions"></div>');
  actions.append(fit, clear, clearAll);
  const note = el('<p class="cv-note"></p>');
  setText(note, t('Artwork comes from the Symbols panel; make a symbol there to map it. The front surface keeps the artwork as vectors; the other surfaces wrap it as a texture.'));
  dlg.body.append(symbol.el, nav, stage, scale.el, ox.el, oy.el, actions, shadeRow.el, note);

  function draw(): void {
    const g = stage.getContext('2d'), w = work[surfaces[at][0]];
    if (!g || !doc) return;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(0, 0, stage.width, stage.height);
    const fw = 300, fh = 160, fx = (stage.width - fw) / 2, fy = (stage.height - fh) / 2;
    g.fillStyle = '#ffffff'; g.fillRect(fx, fy, fw, fh);
    g.strokeStyle = 'rgba(120,120,130,0.9)'; g.setLineDash([4, 3]); g.strokeRect(fx + 0.5, fy + 0.5, fw - 1, fh - 1); g.setLineDash([]);
    const s = doc.symbols.find((x) => x.id === w.sym);
    if (!s) return;
    const b = geomBounds(doc, s.art);
    if (!Number.isFinite(b.x) || b.w <= 0 || b.h <= 0) return;
    const k = Math.min(fw / b.w, fh / b.h) * (w.scale / 100), cx = fx + fw / 2 + w.x * (fw / 400), cy = fy + fh / 2 + w.y * (fh / 400);
    g.save(); g.beginPath(); g.rect(fx, fy, fw, fh); g.clip();
    g.setTransform(k, 0, 0, k, cx - (b.x + b.w / 2) * k, cy - (b.y + b.h / 2) * k);
    try { renderNode(g, s.art, { doc, scale: k, outline: false, assets: () => null }); } catch { }
    g.restore();
  }
  function sync(): void {
    const [sid, label] = surfaces[at], w = work[sid];
    setText(which, `${t(label)} · ${at + 1} / ${surfaces.length}`);
    symbol.set(w.sym); scale.set(w.scale); ox.set(w.x); oy.set(w.y);
    draw();
  }
  sync();
  const cancel = el<HTMLButtonElement>('<button class="cv-btn" type="button"></button>'), ok = el<HTMLButtonElement>('<button class="cv-btn cv-btn-primary" type="button"></button>');
  setText(cancel, t('Cancel')); setText(ok, t('OK'));
  dlg.foot.append(el('<span class="cv-3dw-spacer"></span>'), cancel, ok);
  return new Promise((done) => {
    let settled = false;
    const finish = (yes: boolean): void => {
      if (settled) return;
      settled = true;
      dlg.close();
      dlg.scrim.remove();
      if (!yes) { done(null); return; }
      const out: Params = { shade_art: shade };
      const f = work.front;
      if (f) Object.assign(out, { map_symbol: f.sym, map_scale: f.scale, map_x: f.x, map_y: f.y });
      let touched = false;
      for (const [sid] of surfaces) {
        if (sid === 'front') continue;
        const w = work[sid], cur: SurfSpec = { ...(specs[sid] ?? {}) };
        const had = typeof cur.texture === 'string' && doc.symbols.some((x) => x.id === cur.texture);
        if (w.sym) { Object.assign(cur, { texture: w.sym, texture_color: '', texture_scale: w.scale, texture_offset_x: w.x, texture_offset_y: w.y }); touched = true; }
        else if (had) { delete cur.texture; delete cur.texture_color; delete cur.texture_scale; delete cur.texture_offset_x; delete cur.texture_offset_y; touched = true; }
        if (Object.keys(cur).length) specs[sid] = cur; else delete specs[sid];
      }
      if (touched) out.surfaces = surfacesToParam(specs);
      done(out);
    };
    ok.addEventListener('click', () => finish(true));
    cancel.addEventListener('click', () => finish(false));
    dlg.onClose = () => finish(false);
    dlg.open(ok);
  });
}
