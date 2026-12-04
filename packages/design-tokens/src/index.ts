/**
 * @arquivo  packages/design-tokens/src/index.ts
 * @resumo   Expõe utilitários puros para gerar uma paleta Pulse a partir de uma cor-base OKLCH.
 * @porque   Tema gerado precisa ser reproduzível no servidor, cliente e Storybook, não uma mutação visual local.
 * @antes    Temas costumavam derivar de valores hex espalhados por componentes.
 * @agora    OKLCH separa luminosidade, croma e matiz, tornando ajustes de contraste previsíveis.
 * @modulo   M3 CSS moderno
 */
export interface PulseTheme {
  readonly accent: string;
  readonly accentStrong: string;
  readonly accentSoft: string;
}

export interface OklchColor {
  readonly lightness: number;
  readonly chroma: number;
  readonly hue: number;
}

function clamp(value: number, minimum: number, maximum: number): number {
  return Math.min(Math.max(value, minimum), maximum);
}

export function toOklch(color: OklchColor, alpha?: number): string {
  const channels = `${clamp(color.lightness, 0, 1)} ${clamp(color.chroma, 0, 0.4)} ${
    ((color.hue % 360) + 360) % 360
  }`;
  return alpha === undefined ? `oklch(${channels})` : `oklch(${channels} / ${clamp(alpha, 0, 1)})`;
}

export function createPulseTheme(base: OklchColor): PulseTheme {
  return {
    accent: toOklch(base),
    accentStrong: toOklch({ ...base, lightness: clamp(base.lightness - 0.12, 0.25, 0.78) }),
    accentSoft: toOklch({ ...base, lightness: clamp(base.lightness + 0.12, 0.3, 0.9) }, 0.18),
  };
}
