import type { StorybookConfig } from "@storybook/nextjs-vite";

export default {
  framework: "@storybook/nextjs-vite",
  stories: ["../src/features/market/price-card.stories.tsx"],
  core: { disableTelemetry: true },
  typescript: { reactDocgen: false },
} satisfies StorybookConfig;
