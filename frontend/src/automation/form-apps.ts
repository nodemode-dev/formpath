import type { LinkKind } from '../io/api';
import type { SendScope } from '../io/form-link';
import type { FormLinks, LinkResult } from '../ui/link';

const NOWHERE = 'Nothing here came from another app, so there is nowhere to send it back to.';

export async function sendToApp(links: FormLinks, a: Record<string, unknown>): Promise<LinkResult> {
  await links.look();
  if (a.back === true) return links.returnAddress() ? links.sendBack() : { ok: false, text: NOWHERE };
  const wanted = String(a.app ?? ''), app = links.targets().find((x) => x.app === wanted || x.name.toLowerCase() === wanted.toLowerCase());
  if (!app) return { ok: false, text: `No Form app called ${wanted || '(none given)'} takes artwork here. form_apps lists the ones that do.` };
  if (!app.running) return { ok: false, text: `${app.name} is not running. Ask the person to open it, or to choose it in File > Send To, then retry.` };
  const ids = Array.isArray(a.ids) && a.ids.length ? a.ids.map(String) : undefined, { engine } = links;
  const scope = (a.scope as SendScope | undefined) ?? (ids || engine.hasSelection ? 'selection' : 'artboard');
  return links.send(app, (a.kind as LinkKind | undefined) ?? links.kindsFor(app)[0][0], scope, Number(a.artboard ?? engine.current?.activeArtboard ?? 0), ids);
}

export async function describeFormApps(links: FormLinks): Promise<LinkResult> {
  await links.look();
  const apps = links.targets().map((x) => ({ app: x.app, name: x.name, running: x.running, kinds: links.kindsFor(x).map(([k]) => k) }));
  const waiting = links.waiting().map((p) => ({ from: p.from, title: p.title, kind: p.kind, returned: p.returned })), back = links.returnAddress();
  const said = [
    apps.length ? `Apps that take artwork from formpath: ${apps.map((x) => `${x.app} (${x.kinds.join(', ')}${x.running ? '' : '; not running'})`).join(', ')}.` : 'No other Form app here takes artwork from formpath.',
    waiting.length ? `${waiting.length} waiting for the person to open, place or decline.` : '',
    back ? `The art here came from ${back.back.app}; send_to_app with back true returns it.` : '',
  ];
  return { ok: true, text: said.filter(Boolean).join(' '), data: { apps, waiting, returns_to: back?.back.app ?? null } };
}
