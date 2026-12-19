import type { NextConfig } from "next";

export default {
  reactCompiler: true,
  // Set PULSE_ORIGIN to the public URL for correct OG image links in production.
  ...(process.env.PULSE_ORIGIN
    ? { env: { PULSE_ORIGIN: process.env.PULSE_ORIGIN } }
    : {}),
} satisfies NextConfig;
