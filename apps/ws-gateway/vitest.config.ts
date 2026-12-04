/** @arquivo apps/ws-gateway/vitest.config.ts @resumo Configura testes Node do gateway de streaming. @porque SSE, WebSocket e Redis pertencem ao runtime de servidor e não exigem DOM. @modulo M3 Dados ao vivo */
import { defineConfig } from 'vitest/config';

export default defineConfig({ test: { environment: 'node', include: ['src/**/*.test.ts'] } });
