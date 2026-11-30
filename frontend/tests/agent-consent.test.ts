import { describe, expect, it } from 'vitest';
import bridge from '../src/automation/agent-bridge.ts?raw';
import { asksEachTime, consentOffers, type BridgeItem } from '../src/io/api';

const question = (args: Record<string, unknown>): BridgeItem => ({ id: '7', name: '__consent__', arguments: args });

describe('a question about writing a file is answered each time', () => {
  it('knows a question the engine asks each time', () => {
    expect(asksEachTime(question({ each: true, answers: ['deny', 'once'] }))).toBe(true);
    expect(asksEachTime(question({ answers: ['deny', 'once', 'always'] }))).toBe(false);
    expect(asksEachTime({ id: '8', name: 'select', arguments: { each: true } })).toBe(false);
  });

  it('never offers a standing yes for it, even when the engine lists one', () => {
    expect(consentOffers(question({ each: true, answers: ['deny', 'once', 'always'] }))).toEqual(['deny', 'once']);
    expect(consentOffers(question({ answers: ['deny', 'once', 'always'] }))).toEqual(['deny', 'once', 'always']);
    expect(consentOffers(question({}))).toEqual(['deny', 'always']);
  });

  it('the window does not answer it from the Allowed setting', () => {
    expect(bridge).toContain("if (this.on && !asksEachTime(item)) await api.mcpResult(secret, item.id, { allowed: true });");
  });
});
