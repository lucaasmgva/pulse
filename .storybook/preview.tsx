import type { Preview } from "@storybook/nextjs-vite";
import "../src/app/globals.css";

export default {
  parameters: { layout: "fullscreen" },
  globalTypes: {
    theme: {
      toolbar: {
        title: "Theme",
        items: ["dark", "light", "system"],
        dynamicTitle: true,
      },
    },
  },
  initialGlobals: { theme: "dark" },
  decorators: [
    (Story, context) => {
      document.documentElement.dataset.theme =
        context.globals.theme === "system"
          ? "system"
          : context.globals.theme === "light"
            ? "light"
            : "dark";
      return (
        <div className="min-h-dvh bg-background p-4 text-foreground">
          <div className="mx-auto max-w-2xl">
            <Story />
          </div>
        </div>
      );
    },
  ],
} satisfies Preview;
