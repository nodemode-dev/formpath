import { el, q } from './dom';

const timers = new WeakMap<Element, number>();

export interface ToastAction { label: string; run: () => void }

export function toast(text: string, kind: 'info' | 'error' = 'info', action?: ToastAction): void {
  const root = document.getElementById('toast-root');
  if (!root) return;
  const ms = action ? 15000 : kind === 'error' ? 6000 : 3600, cls = `cv-toast${kind === 'error' ? ' is-error' : ''}${action ? ' has-action' : ''}`;
  const same = Array.from(root.children).find((n) => n.textContent === text && n.className === cls);
  if (same) {
    window.clearTimeout(timers.get(same));
    timers.set(same, window.setTimeout(() => same.remove(), ms));
    return;
  }
  const node = el(`<div class="${cls}" role="status"></div>`);
  node.textContent = text;
  if (action) {
    const go = el<HTMLButtonElement>('<button type="button" class="cv-btn cv-toast-action"></button>');
    go.textContent = action.label;
    go.addEventListener('click', () => { window.clearTimeout(timers.get(node)); node.remove(); action.run(); });
    node.appendChild(go);
  }
  root.appendChild(node);
  const passing = Array.from(root.children).filter((n) => !n.classList.contains('is-held'));
  while (passing.length > 4) passing.shift()?.remove();
  timers.set(node, window.setTimeout(() => node.remove(), ms));
}

export function holdNotice(text: string, actions: ToastAction[]): () => void {
  const root = document.getElementById('toast-root');
  if (!root) return () => undefined;
  const node = el('<div class="cv-toast has-action is-held" role="status"><span class="cv-toast-text"></span></div>');
  q(node, '.cv-toast-text').textContent = text;
  for (const a of actions) {
    const b = el<HTMLButtonElement>('<button type="button" class="cv-btn cv-toast-action"></button>');
    b.textContent = a.label;
    b.addEventListener('click', () => a.run());
    node.appendChild(b);
  }
  root.prepend(node);
  return () => node.remove();
}
