/**
 * @arquivo  apps/ws-gateway/src/gateway.ts
 * @resumo   Expõe healthcheck, SSE e WebSocket sobre um único barramento de ticks.
 * @porque   Separar transporte e geração de dados permite trocar o feed mock por uma API real sem reescrever clientes.
 * @modulo   M3 Dados ao vivo
 */
import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';
import { WebSocketServer } from 'ws';
import type { MarketTick } from './protocol.js';
import type { TickBus } from './tick-bus.js';

const corsHeaders = {
  'Access-Control-Allow-Origin': process.env.WS_GATEWAY_CORS_ORIGIN ?? 'http://localhost:3000',
  'Cache-Control': 'no-cache, no-transform',
  Connection: 'keep-alive',
};

function sendSse(response: ServerResponse, event: string, payload: unknown): void {
  response.write(`event: ${event}\ndata: ${JSON.stringify(payload)}\n\n`);
}

export interface MarketGateway {
  readonly port: number;
  close(): Promise<void>;
}

export async function startMarketGateway(input: {
  readonly bus: TickBus;
  readonly port?: number;
}): Promise<MarketGateway> {
  const sseClients = new Set<ServerResponse>();
  const server = createServer(async (request, response) => {
    const url = new URL(request.url ?? '/', `http://${request.headers.host ?? 'localhost'}`);
    if (url.pathname === '/health') {
      response.writeHead(200, {
        'content-type': 'application/json',
        'Access-Control-Allow-Origin': corsHeaders['Access-Control-Allow-Origin'],
      });
      response.end(JSON.stringify({ status: 'ok', transport: ['sse', 'websocket'] }));
      return;
    }
    if (url.pathname !== '/events' || request.method !== 'GET') {
      response.writeHead(404).end();
      return;
    }
    response.writeHead(200, { ...corsHeaders, 'Content-Type': 'text/event-stream' });
    response.write(': connected\n\n');
    sseClients.add(response);
    request.on('close', () => sseClients.delete(response));
  });
  const websocket = new WebSocketServer({ noServer: true });
  server.on('upgrade', (request, socket, head) => {
    const url = new URL(request.url ?? '/', `http://${request.headers.host ?? 'localhost'}`);
    if (url.pathname !== '/ws') return socket.destroy();
    websocket.handleUpgrade(request, socket, head, (client) =>
      websocket.emit('connection', client, request),
    );
  });
  const unsubscribe = await input.bus.subscribe((tick: MarketTick) => {
    for (const response of sseClients) sendSse(response, 'market.tick', tick);
    for (const client of websocket.clients) {
      if (client.readyState === client.OPEN) client.send(JSON.stringify(tick));
    }
  });
  await new Promise<void>((resolve) => server.listen(input.port ?? 3001, resolve));
  const address = server.address();
  if (!address || typeof address === 'string') throw new Error('GATEWAY_ADDRESS_UNAVAILABLE');
  return {
    port: address.port,
    async close() {
      await unsubscribe();
      for (const response of sseClients) response.end();
      await new Promise<void>((resolve, reject) =>
        server.close((error) => (error ? reject(error) : resolve())),
      );
      websocket.close();
    },
  };
}

export function isSseRequest(request: IncomingMessage): boolean {
  return request.headers.accept?.includes('text/event-stream') ?? false;
}
