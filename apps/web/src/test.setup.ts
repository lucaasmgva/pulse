/** @arquivo apps/web/src/test.setup.ts @resumo Prepara matchers e limpeza para testes DOM. @porque Componentes devem isolar o DOM entre cenários de mercado/feed. @modulo M3 Dados ao vivo */
import '@testing-library/jest-dom/vitest';
import { cleanup } from '@testing-library/react';
import { afterEach } from 'vitest';

afterEach(() => cleanup());
