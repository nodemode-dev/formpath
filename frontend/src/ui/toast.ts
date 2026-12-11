import { el } from './dom';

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
  while (root.children.length > 4) root.firstElementChild?.remove();
  timers.set(node, window.setTimeout(() => node.remove(), ms));
}
