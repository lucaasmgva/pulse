"use client";

import { useEffect } from "react";
import type { createLiveFeed } from "./live-feed";

// Pass the same controller across chart changes. No socket is opened during SSR.
export function useLiveFeed(feed: ReturnType<typeof createLiveFeed> | null) {
  useEffect(() => feed?.start(), [feed]);
}
