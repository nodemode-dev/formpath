export const LANGUAGES: Array<[string, string]> = [
  ['en', 'English'], ['es', 'Español (España)'], ['es-MX', 'Español (México)'], ['pt-BR', 'Português (Brasil)'], ['fr', 'Français (France)'],
  ['fr-CA', 'Français (Canada)'], ['de', 'Deutsch'], ['it', 'Italiano'], ['nl', 'Nederlands'], ['da', 'Dansk'], ['fi', 'Suomi'], ['nb', 'Norsk bokmål'],
  ['sv', 'Svenska'], ['ru', 'Русский'], ['pl', 'Polski'], ['cs', 'Čeština'], ['hu', 'Magyar'], ['uk', 'Українська'], ['tr', 'Türkçe'],
  ['zh-Hans', '简体中文'], ['zh-Hant', '繁體中文'], ['ja', '日本語'], ['ko', '한국어'], ['id', 'Bahasa Indonesia'], ['th', 'ไทย'], ['vi', 'Tiếng Việt'],
];
const STORE = 'formpath.lang';
const ATTRS = ['title', 'placeholder', 'aria-label', 'alt'];
const SKIP = [
  'script', 'style', 'textarea', 'code', 'pre', 'canvas', '[translate="no"]', '[contenteditable="true"]', '.xterm', '.fp-chat-msg', '.ft-md', '.ft-dock-tab-title', '.ft-consent-title', '.ft-consent-what',
  '.cv-lrow-name', '.cv-tab-name', '.cv-sw-group-name', '.cv-varp-name', '.cv-linkp-name', '.cv-assetp-name', '.cv-hf-name','.cv-retypep-name', '.cv-fpd-name',
  'kbd', '.cv-menu-keys', '.cv-search-keys', '.cv-flyout-key',
].join(', ');
const loaders = import.meta.glob('./locales/*.json');

let code = 'en';
const exact = new Map<string, string>();
const patterns: Array<[RegExp, string]> = [];
const cache = new Map<string, string | null>();
const wroteText = new WeakMap<Node, string>();
const wroteAttr = new WeakMap<Element, Map<string, string>>();

export function language(): string { return code; }

export function locale(): string { return code === 'zh-Hans' ? 'zh-CN' : code === 'zh-Hant' ? 'zh-TW' : code; }

function stored(): string {
  try { return localStorage.getItem(STORE) || 'en'; } catch { return 'en'; }
}

export const languageHooks: { beforeSwitch: (() => Promise<void>) | null } = { beforeSwitch: null };

export function setLanguage(next: string): void {
  try { localStorage.setItem(STORE, next); } catch { return; }
  const hook = languageHooks.beforeSwitch;
  if (!hook) { window.location.reload(); return; }
  void hook().catch(() => undefined).then(() => window.location.reload());
}

function plural(count: string, forms: string): string {
  const pick = new Map(forms.split(';').map((f) => f.split('=') as [string, string]));
  const cat = new Intl.PluralRules(locale()).select(Number(count.replace(/[^\d.]/g, '')) || 0);
  return pick.get(cat) ?? pick.get('other') ?? '';
}

function lookup(en: string): string | null {
  const hit = cache.get(en);
  if (hit !== undefined) return hit;
  cache.set(en, null);
  let out = exact.get(en) ?? null;
  if (out === null) {
    for (const [re, tr] of patterns) {
      const m = re.exec(en);
      if (m) {
        out = tr.replace(/\{(\d+):([^{}]+)\}/g, (_, n: string, forms: string) => plural(m[Number(n) + 1] ?? '', forms))
          .replace(/\{(\d+)\}/g, (_, n: string) => { const v = m[Number(n) + 1] ?? ''; return lookup(v) ?? v; });
        break;
      }
    }
  }
  if (out === null && /[:.]$/.test(en) && !en.endsWith('...')) {
    const base = lookup(en.slice(0, -1));
    if (base !== null) out = base + en.slice(-1);
  }
  if (out === null && en.endsWith('...') && en.length > 3) {
    const base = lookup(en.slice(0, -3));
    if (base !== null) out = base + '...';
  }
  // a command's name without its "..." (the Keyboard Shortcuts list), from the menu's row
  if (out === null && !/[.:…]$/.test(en)) {
    const dotted = exact.get(en + '...');
    if (dotted?.endsWith('...')) out = dotted.slice(0, -3);
  }
  const keyed = out === null ? /^([\s\S]+?) \(([^()]{1,24})\)$/.exec(en) : null;
  if (keyed && /^((Alt|Shift|Ctrl|Cmd|Mod|Opt|Option)\+)*(\S{1,9}|Left|Right|Up|Down|Space|Enter|Esc|Tab|Backspace|Delete)$/.test(keyed[2])) {
    const base = lookup(keyed[1]);
    if (base !== null) out = `${base} (${keyed[2]})`;
  }
  if (out === null && en.includes(' · ')) {
    const parts = en.split(' · ').map((p) => lookup(p));
    if (parts.some((p) => p !== null)) out = en.split(' · ').map((p, i) => parts[i] ?? p).join(' · ');
  }
  if (cache.size > 20000) cache.clear();
  cache.set(en, out);
  return out;
}

export function t(en: string): string {
  if (code === 'en') return en;
  const m = /^(\s*)([\s\S]*?)(\s*)$/.exec(en);
  if (!m || !m[2]) return en;
  const tr = lookup(m[2]);
  return tr === null ? en : m[1] + tr + m[3];
}

export function count(n: number, one: string, other: string): string {
  return (n === 1 ? one : other).replace('{0}', String(n));
}

function skipped(el: Element | null): boolean {
  return !el || el.closest(SKIP) !== null;
}

function text(node: Text): void {
  const cur = node.data;
  if (wroteText.get(node) === cur || !/[A-Za-z]/.test(cur) || skipped(node.parentElement)) return;
  const next = t(cur);
  if (next !== cur) { wroteText.set(node, next); node.data = next; }
}

function attrs(el: Element): void {
  // a canvas's own drawing is never touched, but its title and aria-label are interface text
  if (el.tagName === 'CANVAS' ? skipped(el.parentElement) : skipped(el)) return;
  for (const a of ATTRS) {
    const cur = el.getAttribute(a);
    if (!cur) continue;
    const mine = wroteAttr.get(el);
    if (mine?.get(a) === cur) continue;
    const next = t(cur);
    if (next !== cur) {
      const map = mine ?? new Map<string, string>();
      map.set(a, next);
      wroteAttr.set(el, map);
      el.setAttribute(a, next);
    }
  }
}

function walk(root: Node): void {
  if (root.nodeType === Node.TEXT_NODE) { text(root as Text); return; }
  if (root.nodeType !== Node.ELEMENT_NODE) return;
  const el = root as Element;
  if (el.tagName === 'CANVAS') { attrs(el); return; }
  if (skipped(el)) return;
  attrs(el);
  const w = document.createTreeWalker(el, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT, {
    acceptNode: (n) => {
      if (n.nodeType !== Node.ELEMENT_NODE || !(n as Element).matches(SKIP)) return NodeFilter.FILTER_ACCEPT;
      if ((n as Element).tagName === 'CANVAS') attrs(n as Element);
      return NodeFilter.FILTER_REJECT;
    },
  });
  for (let n = w.nextNode(); n; n = w.nextNode()) {
    if (n.nodeType === Node.TEXT_NODE) text(n as Text); else attrs(n as Element);
  }
}

function escape(s: string): string { return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }

function add(en: string, tr: string | undefined): void {
  if (!tr || tr === en) return;
  if (!/\{\d+\}/.test(en)) { exact.set(en, tr); return; }
  patterns.push([new RegExp('^' + escape(en).replace(/\\\{\d+\\\}/g, '([\\s\\S]*?)') + '$'), tr]);
}

export async function initLanguage(): Promise<void> {
  const want = stored();
  const load = loaders[`./locales/${want}.json`];
  if (want === 'en' || !load) return;
  let table: Record<string, string>;
  try { table = ((await load()) as { default: Record<string, string> }).default; } catch { return; }
  code = want;
  document.documentElement.lang = locale();
  for (const [en, tr] of Object.entries(table)) add(en, tr);
  patterns.sort((a, b) => b[0].source.length - a[0].source.length);
  document.title = t(document.title);
  walk(document.body);
  new MutationObserver((list) => {
    for (const m of list) {
      if (m.type === 'characterData') text(m.target as Text);
      else if (m.type === 'attributes') attrs(m.target as Element);
      else m.addedNodes.forEach(walk);
    }
  }).observe(document.body, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ATTRS });
}
