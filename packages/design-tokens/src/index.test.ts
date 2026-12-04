/**
 * @arquivo  packages/design-tokens/src/index.test.ts
 * @resumo   Protege o contrato determinístico da geração de tema por cor-base.
 * @porque   A mesma preferência compartilhada precisa resultar na mesma paleta em qualquer ambiente.
 * @modulo   M3 CSS moderno
 */
import { describe, expect, it } from 'vitest';
import { createPulseTheme, toOklch } from './index.js';

describe('createPulseTheme', () => {
  it('creates stable CSS colors while keeping channels within safe bounds', () => {
    expect(createPulseTheme({ lightness: 0.72, chroma: 0.19, hue: 155 })).toEqual({
      accent: 'oklch(0.72 0.19 155)',
      accentStrong: 'oklch(0.6 0.19 155)',
      accentSoft: 'oklch(0.84 0.19 155 / 0.18)',
    });
    expect(toOklch({ lightness: 2, chroma: 1, hue: -10 })).toBe('oklch(1 0.4 350)');
  });
});
