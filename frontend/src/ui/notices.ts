import { api } from '../io/api';
import { el, setText } from './dom';

export function thirdPartyNotices(): HTMLElement {
  const text = el<HTMLPreElement>('<pre class="cv-notices-text" tabindex="0">Loading the notices...</pre>');
  const section = el<HTMLDetailsElement>('<details class="cv-notices"><summary>Third-party notices</summary></details>');
  section.appendChild(text);
  let asked = false;
  section.addEventListener('toggle', () => {
    if (!section.open || asked) return;
    asked = true;
    api.notices()
      .then((body) => setText(text, body))
      .catch(() => {
        asked = false;
        setText(text, 'The notices could not be loaded. THIRD-PARTY-NOTICES.txt beside the app holds the same text.');
      });
  });
  return section;
}
