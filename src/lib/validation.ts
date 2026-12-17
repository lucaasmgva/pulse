import { z } from "zod";

// The browser CSP prohibits dynamic code generation, including capability probes.
z.config({ jitless: true });

export { z };
