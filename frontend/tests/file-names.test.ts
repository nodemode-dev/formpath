import { describe, expect, it } from 'vitest';
import { claimFileName } from '../src/io/file-names';

describe('claimFileName', () => {
  it('keeps a name nothing else in the run has used', () => {
    expect(claimFileName('logo.png', new Set())).toBe('logo.png');
  });

  it('numbers a second output with the same name instead of replacing the first', () => {
    const used = new Set<string>();
    expect([claimFileName('logo.png', used), claimFileName('logo.png', used), claimFileName('Logo.PNG', used)]).toEqual(['logo.png', 'logo 2.png', 'Logo 3.PNG']);
  });

  it('skips a numbered name that is already taken', () => {
    const used = new Set(['card.pdf', 'card 2.pdf']);
    expect(claimFileName('card.pdf', used)).toBe('card 3.pdf');
  });

  it('works for names without an extension', () => {
    const used = new Set(['notes']);
    expect(claimFileName('notes', used)).toBe('notes 2');
  });
});
