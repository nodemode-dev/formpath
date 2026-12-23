import { hideBrowserMenu } from './ui/browser-menu';
import { bootScale } from './ui/ui-scale';
import { startApp } from './app';
import { initLanguage } from './i18n';
import { loadWindowKey } from './io/window-key';

if (!document.documentElement.hasAttribute('data-demo-id')) hideBrowserMenu();
bootScale();
void Promise.all([loadWindowKey(), initLanguage().catch(() => undefined)]).finally(startApp);
