/**
 * @arquivo  packages/ui/src/ui.test.tsx
 * @resumo   Audita componentes fundamentais contra violações automatizáveis de acessibilidade.
 * @porque   Storybook encontra problemas visualmente; axe em teste protege o contrato no CI.
 * @modulo   M10 Acessibilidade
 */
import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { axe } from 'vitest-axe';
import { Button, PriceTile } from './index.js';

describe('Pulse UI', () => {
  it('has no detectable axe violations in the foundation components', async () => {
    const { container } = render(
      <main>
        <Button>Simular</Button>
        <PriceTile change={2.4} price="$64,320.40" symbol="BTC" />
      </main>,
    );
    // ARMADILHA: vitest-axe 0.1 não exporta o matcher Jest legado; o resultado é uma API estável.
    expect((await axe(container)).violations).toEqual([]);
  });
});
