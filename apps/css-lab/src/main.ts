/**
 * @arquivo  apps/css-lab/src/main.ts
 * @resumo   Atualiza uma única demonstração de preço de modo determinístico.
 * @porque   A técnica @property precisa de uma mudança observável sem introduzir dependência de framework.
 * @modulo   M3 CSS moderno
 */
import './style.css';

const price = document.querySelector<HTMLSpanElement>('.demo-property output span');

if (price) {
  let value = 64_320;
  window.setInterval(() => {
    value += 7;
    price.textContent = String(value);
  }, 2_000);
}
