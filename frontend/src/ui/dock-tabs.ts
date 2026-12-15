import type { DockAppTab } from '../dock/adapter';
import { t } from '../i18n';
import { api } from '../io/api';
import { el, q, setText } from './dom';
import { icon } from './icons';

const tabs: DockAppTab[] = [];

export const dockTabs = (): DockAppTab[] => tabs;

export function addDockTab(tab: DockAppTab): void {
  if (!tabs.some((x) => x.id === tab.id)) tabs.push(tab);
}

export function assistantTab(open: () => void, settings: () => void): DockAppTab {
  return {
    id: 'assistant',
    label: t('Assistant'),
    icon: icon('agent', 14),
    mount: (host) => {
      const pane = el(`<div class="fp-dock-pane">
        <p class="cv-note fp-dock-lead"></p>
        <p class="cv-note fp-dock-state" role="status"></p>
        <div class="fp-dock-actions"><button class="cv-btn cv-btn-primary" type="button" data-act="open"></button><button class="cv-btn" type="button" data-act="providers"></button></div>
      </div>`);
      setText(q(pane, '.fp-dock-lead'), t('The Assistant changes the open document through formpath\'s own tools, with the language model provider you choose: OpenCode, Anthropic, OpenAI, xAI, Google, OpenRouter, Ollama, LM Studio or your own.'));
      setText(q(pane, '[data-act="open"]'), t('Open the Assistant'));
      setText(q(pane, '[data-act="providers"]'), t('Providers...'));
      q(pane, '[data-act="open"]').addEventListener('click', open);
      q(pane, '[data-act="providers"]').addEventListener('click', settings);
      host.append(pane);
      const state = q(pane, '.fp-dock-state');
      const look = async (): Promise<void> => {
        const s = await api.llmStatus();
        const name = s?.providers.find((p) => p.id === s.active)?.name ?? '';
        setText(state, !s ? t('The formpath engine is offline: the Assistant needs it.') : !s.assistant ? t('The Assistant is off. Turn on Use the Assistant in Preferences > Plugins.')
          : s.configured ? t('In use: {model} on {provider}.').replace('{model}', s.model).replace('{provider}', name) : t('Choose a provider and a model in Preferences > Plugins.'));
      };
      void look();
      const again = (): void => void look();
      window.addEventListener('focus', again);
      return () => window.removeEventListener('focus', again);
    },
  };
}
