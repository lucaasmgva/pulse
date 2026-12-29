import { expect, type Page } from "@playwright/test";

export async function checkSixCards(page: Page) {
  const cards = page.locator(
    "main .market-grid:not([data-watchlist]) > article:visible",
  );
  await expect(cards).toHaveCount(6);
  await page.evaluate(() => document.fonts.ready.then(() => true));
  for (const [width, height] of [
    [1363, 936],
    [1440, 900],
  ]) {
    await page.setViewportSize({ width, height });
    const boxes = await cards.evaluateAll((nodes) =>
      nodes.map((node) => {
        const { top, bottom, left, right, width } =
          node.getBoundingClientRect();
        return { top, bottom, left, right, width };
      }),
    );
    expect(boxes).toHaveLength(6);
    const aligned = (a: number, b: number) =>
      expect(Math.abs(a - b)).toBeLessThanOrEqual(2);
    for (const [i, box] of boxes.entries()) {
      const row = boxes[i < 3 ? 0 : 3];
      aligned(box.top, row.top);
      aligned(box.bottom, row.bottom);
      aligned(box.width, boxes[0].width);
      aligned(box.left, boxes[i % 3].left);
      if (i % 3) expect(box.left).toBeGreaterThanOrEqual(boxes[i - 1].right);
      if (i >= 3) expect(box.top).toBeGreaterThanOrEqual(boxes[i - 3].bottom);
    }
  }
}
