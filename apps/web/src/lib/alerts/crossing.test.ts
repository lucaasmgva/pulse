import { describe, expect, it } from 'vitest';
import { crossedThreshold } from './crossing';

describe('crossedThreshold', () => {
  it('dispara apenas quando muda para o lado configurado', () => {
    expect(crossedThreshold('ABOVE', 100, 99, 101)).toBe(true);
    expect(crossedThreshold('ABOVE', 100, 101, 102)).toBe(false);
    expect(crossedThreshold('BELOW', 100, 101, 99)).toBe(true);
    expect(crossedThreshold('BELOW', 100, 99, 98)).toBe(false);
    expect(crossedThreshold('ABOVE', 100, null, 101)).toBe(false);
  });
});
