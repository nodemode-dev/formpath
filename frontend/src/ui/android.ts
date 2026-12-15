import { t } from '../i18n';
import { api } from '../io/api';
import { addDockTab } from './dock-tabs';
import { el, q, setDisabled, setHidden, setText } from './dom';
import { icon } from './icons';
import { onAndroid } from './platform';
import { toast } from './toast';

interface AndroidBridge {
  save(token: string, path: string, name: string, mime: string): void;
  share(token: string, path: string, name: string, mime: string): void;
  termuxState(): string;
  termuxAllow(token: string): void;
  termuxCheck(token: string): void;
  termuxRun(token: string, id: string): void;
}
interface TermuxAgent { id: string; program: string; label: string }
interface TermuxAnswer { installed: boolean; permitted: boolean; answered: boolean; agents: TermuxAgent[]; steps: string[]; note: string }

declare global {
  interface Window {
    FormpathAndroid?: AndroidBridge;
    __formpathOpen?: (paths: string[]) => void;
    __formpathAndroidDone?: (token: string, label: string) => void;
  }
}

const waiting = new Map<string, (label: string) => void>();
let serial = 0;

function call(run: (token: string) => void): Promise<string> {
  const token = `t${++serial}`;
  return new Promise((resolve) => { waiting.set(token, resolve); run(token); });
}

const MIME: Record<string, string> = { fpth: 'application/x-formpath', svg: 'image/svg+xml', pdf: 'application/pdf', eps: 'application/postscript', ai: 'application/illustrator', dxf: 'image/vnd.dxf', png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', webp: 'image/webp', zip: 'application/zip' };
const mimeOf = (name: string): string => MIME[name.split('.').pop()?.toLowerCase() ?? ''] ?? 'application/octet-stream';

export async function handOut(path: string, name: string): Promise<void> {
  const bridge = window.FormpathAndroid;
  if (!bridge) { toast(t('Saved in formpath\'s Exports folder.')); return; }
  const label = await call((tk) => bridge.save(tk, path, name, mimeOf(name)));
  if (label) toast(t('Saved {name}.').replace('{name}', label));
}

export async function sendOut(path: string, name: string): Promise<void> {
  const bridge = window.FormpathAndroid;
  if (bridge) await call((tk) => bridge.share(tk, path, name, mimeOf(name)));
}

function rows(list: HTMLElement, items: Array<{ id: string; label: string }>, button: string, act: (id: string) => void): void {
  const have = Array.from(list.children) as HTMLElement[];
  items.forEach((item, i) => {
    let row = have[i];
    if (!row) {
      const made = el('<div class="fp-dock-row" role="listitem"><span></span><button class="cv-btn cv-btn-primary" type="button"></button></div>');
      setText(q(made, 'button'), button);
      q(made, 'button').addEventListener('click', () => act(made.dataset.id ?? ''));
      list.append(made);
      row = made;
    }
    if (row.dataset.id !== item.id) row.dataset.id = item.id;
    setText(q(row, 'span'), item.label);
  });
  for (const r of have.slice(items.length)) r.remove();
}

function termuxPane(host: HTMLElement): void {
  const pane = el(`<div class="fp-dock-pane">
    <p class="cv-note fp-dock-lead"></p>
    <div class="fp-dock-actions"><button class="cv-btn" type="button" data-act="allow"></button><button class="cv-btn" type="button" data-act="check"></button></div>
    <ol class="fp-dock-steps"></ol>
    <p class="cv-note fp-dock-state" role="status"></p>
    <div class="fp-dock-list" role="list"></div>
  </div>`);
  setText(q(pane, '.fp-dock-lead'), t('Claude Code, Codex, OpenCode and Grok Build run on this device inside Termux. formpath lists the ones Termux has and starts them there. Ollama is reached by its address, in the Ollama tab.'));
  const allowBtn = q<HTMLButtonElement>(pane, '[data-act="allow"]'), checkBtn = q<HTMLButtonElement>(pane, '[data-act="check"]');
  setText(allowBtn, t('Allow Termux commands'));
  setText(checkBtn, t('Check Termux'));
  host.append(pane);
  const bridge = window.FormpathAndroid;
  const note = q(pane, '.fp-dock-state'), list = q(pane, '.fp-dock-list'), steps = q(pane, '.fp-dock-steps');
  const start = async (id: string): Promise<void> => {
    if (!bridge || !id) return;
    if (await call((tk) => bridge.termuxRun(tk, id)) !== 'ok') toast(t('Termux did not start it. Check the two setup steps, then try again.'), 'error');
  };
  const show = (a: TermuxAnswer): void => {
    setHidden(allowBtn, !a.installed || a.permitted);
    rows(list, a.agents.map((x) => ({ id: x.id, label: x.label })), t('Start'), (id) => void start(id));
    const shownSteps = Array.from(steps.children) as HTMLElement[];
    a.steps.forEach((s, i) => { let li = shownSteps[i]; if (!li) { li = document.createElement('li'); steps.append(li); } setText(li, s); });
    for (const li of shownSteps.slice(a.steps.length)) li.remove();
    setText(note, !a.installed ? t('Termux is not installed. Install it from F-Droid or GitHub, then check again.')
      : a.answered && !a.agents.length ? t('Termux has none of claude, codex, opencode or grok on its PATH yet. Install one inside Termux, then check again.') : a.note);
  };
  const check = async (): Promise<void> => {
    if (!bridge) return;
    setDisabled(checkBtn, true);
    const said = await call((tk) => bridge.termuxCheck(tk));
    setDisabled(checkBtn, false);
    try { show(JSON.parse(said) as TermuxAnswer); } catch { setText(note, t('Termux did not answer.')); }
  };
  allowBtn.addEventListener('click', () => { if (bridge) void call((tk) => bridge.termuxAllow(tk)).then(() => check()); });
  checkBtn.addEventListener('click', () => void check());
  if (!bridge) { setText(note, t('The Termux bridge is not available in this window.')); return; }
  try {
    const st = JSON.parse(bridge.termuxState()) as { installed: boolean; permission: boolean };
    show({ installed: st.installed, permitted: st.permission, answered: false, agents: [], steps: [], note: st.installed ? t('Check Termux to list the agents it has.') : '' });
  } catch { return; }
  void check();
}

function ollamaPane(host: HTMLElement, settings: () => void): void {
  const pane = el(`<div class="fp-dock-pane">
    <p class="cv-note fp-dock-lead"></p>
    <p class="cv-note fp-dock-at"></p>
    <div class="fp-dock-actions"><button class="cv-btn" type="button" data-act="list"></button><button class="cv-btn" type="button" data-act="prefs"></button></div>
    <p class="cv-note fp-dock-state" role="status"></p>
    <div class="fp-dock-list" role="list"></div>
  </div>`);
  setText(q(pane, '.fp-dock-lead'), t('Ollama is reached by its address, on another computer on your network or in Termux on this device. List models asks it which models it has, and Use sets the Assistant to one of them.'));
  const listBtn = q<HTMLButtonElement>(pane, '[data-act="list"]');
  setText(listBtn, t('List models'));
  setText(q(pane, '[data-act="prefs"]'), t('Providers...'));
  q(pane, '[data-act="prefs"]').addEventListener('click', settings);
  host.append(pane);
  const at = q(pane, '.fp-dock-at'), note = q(pane, '.fp-dock-state'), list = q(pane, '.fp-dock-list');
  const use = async (model: string): Promise<void> => {
    if (!model) return;
    try { await api.llmSave({ provider: 'ollama', model }); toast(t('The Assistant now uses {model} on Ollama.').replace('{model}', model)); }
    catch (err) { toast(err instanceof Error ? err.message : String(err), 'error'); }
  };
  const look = async (): Promise<void> => {
    setDisabled(listBtn, true);
    const s = await api.llmStatus();
    setText(at, s?.providers.find((p) => p.id === 'ollama')?.base_url ?? '');
    try {
      const models = await api.llmModels('ollama');
      rows(list, models.map((m) => ({ id: m, label: m })), t('Use'), (id) => void use(id));
      setText(note, models.length ? t('Ollama answered. Pick the model the Assistant uses.') : t('Ollama answered but has no models yet. Run ollama pull with a model name where it runs, then list again.'));
    } catch (err) {
      rows(list, [], t('Use'), () => undefined);
      setText(note, err instanceof Error ? err.message : String(err));
    }
    setDisabled(listBtn, false);
  };
  listBtn.addEventListener('click', () => void look());
  void look();
}

export function installAndroid(o: { open(file: File): Promise<void>; settings(): void }): void {
  if (!onAndroid()) return;
  const root = document.documentElement;
  const reform = (): void => { const f = window.__FORM_PLATFORM__?.form ?? 'desktop'; if (root.getAttribute('data-form') !== f) root.setAttribute('data-form', f); };
  reform();
  window.addEventListener('form-platform', reform);
  window.__formpathAndroidDone = (token, label) => { const done = waiting.get(token); waiting.delete(token); done?.(label); };
  window.__formpathOpen = (paths) => {
    void (async () => {
      for (const path of paths) {
        try { const got = await api.readFileInfo(path); await o.open(new File([got.blob], got.name)); }
        catch (err) { toast(err instanceof Error ? err.message : String(err), 'error'); }
      }
    })();
  };
  addDockTab({ id: 'termux', label: t('Termux agents'), icon: icon('terminal', 14), mount: termuxPane });
  addDockTab({ id: 'ollama', label: 'Ollama', icon: icon('agent', 14), mount: (host) => ollamaPane(host, o.settings) });
}
