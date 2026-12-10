import { describe, expect, it } from 'vitest';
import bridge from '../src/automation/agent-bridge.ts?raw';
import adapter from '../src/dock-adapter.ts?raw';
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

  it('the window never answers a question by itself, whatever the Allowed setting', () => {
    expect(bridge).not.toContain('{ allowed: true }');
    expect(bridge).toContain('this.deps.consent.arrive(item, (result) => api.mcpResult(secret, item.id, result));');
  });

  it('always never turns on a standing yes for every agent, and a fresh question cannot be answered at once', () => {
    expect(adapter).not.toContain("outsideAgents.set('allowed')");
    expect(adapter).toContain('SETTLE_MS = 1000');
    expect(adapter).toContain("choice !== 'deny' && Date.now() - changedAt < SETTLE_MS");
  });
});
