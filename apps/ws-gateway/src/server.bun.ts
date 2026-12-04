/**
 * @arquivo apps/ws-gateway/src/server.bun.ts
 * @resumo Expõe a variante Bun funcional do replay mock por SSE e WebSocket.
 * @porque Bun é DIDÁTICO neste projeto; Node permanece padrão até benchmark reproduzível comparar os runtimes.
 * @modulo M3 Dados ao vivo
 */
import { marketTicksFixture } from '@pulse/fixtures';

interface BunServer {
  upgrade(request: Request, options?: { readonly data?: unknown }): boolean;
}
interface BunRuntime {
  serve(options: {
    readonly port: number;
    fetch(request: Request, server: BunServer): Response | undefined;
    websocket: {
      open(socket: { send(message: string): void }): void;
    };
  }): BunServer;
}
const runtime = (globalThis as unknown as { readonly Bun?: BunRuntime }).Bun;
if (!runtime) throw new Error('Execute esta variante com Bun.');

const encoder = new TextEncoder();
const sockets = new Set<{ send(message: string): void }>();
const sseControllers = new Set<ReadableStreamDefaultController<Uint8Array>>();
const port = Number(process.env.WS_GATEWAY_PORT ?? 3001);
const server = runtime.serve({
  port,
  fetch(request, bunServer) {
    const { pathname } = new URL(request.url);
    if (pathname === '/health') return Response.json({ status: 'ok', runtime: 'bun' });
    if (pathname === '/ws' && bunServer.upgrade(request)) return;
    if (pathname !== '/events') return new Response('Not found', { status: 404 });
    const stream = new ReadableStream<Uint8Array>({
      start(controller) {
        sseControllers.add(controller);
        controller.enqueue(encoder.encode(': connected\n\n'));
      },
    });
    return new Response(stream, {
      headers: { 'content-type': 'text/event-stream', 'cache-control': 'no-cache' },
    });
  },
  websocket: {
    open(socket) {
      sockets.add(socket);
    },
  },
});
let index = 0;
setInterval(() => {
  const fixture = marketTicksFixture[index];
  if (!fixture) return;
  index = (index + 1) % marketTicksFixture.length;
  const tick = JSON.stringify({ type: 'market.tick', ...fixture });
  for (const socket of sockets) socket.send(tick);
  for (const controller of sseControllers) {
    try {
      controller.enqueue(encoder.encode(`event: market.tick\ndata: ${tick}\n\n`));
    } catch {
      sseControllers.delete(controller);
    }
  }
}, 1_000);
console.log(
  `[ws-gateway] Bun mock feed em http://localhost:${port}; server ativo: ${Boolean(server)}`,
);
