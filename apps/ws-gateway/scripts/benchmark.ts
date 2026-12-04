/**
 * @arquivo  apps/ws-gateway/scripts/benchmark.ts
 * @resumo   Compara o healthcheck HTTP equivalente das variantes Node e Bun do gateway.
 * @porque   A escolha de runtime precisa de dados repetíveis, e não de uma conclusão baseada em marketing.
 * @modulo   M3 Dados ao vivo
 */
import { type ChildProcess, spawn, spawnSync } from 'node:child_process';
import { mkdir, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

const gatewayDirectory = fileURLToPath(new URL('..', import.meta.url));
const resultsDirectory = new URL('../benchmarks/results/', import.meta.url);
const durationSeconds = 10;
const connections = 50;
const nodePort = 3101;
const bunPort = 3102;

interface BenchmarkResult {
  readonly runtime: 'node' | 'bun';
  readonly status: 'completed' | 'skipped';
  readonly reason?: string;
  readonly url?: string;
  readonly requests?: Record<string, number>;
  readonly latency?: Record<string, number>;
  readonly errors?: number;
  readonly timeouts?: number;
}

function commandExists(command: string): boolean {
  const check = spawnSync(command, ['--version'], { shell: false });
  return check.status === 0;
}

function start(command: string, args: readonly string[], port: number): ChildProcess {
  return spawn(command, args, {
    cwd: gatewayDirectory,
    env: { ...process.env, MARKET_TICK_BUS: 'local', WS_GATEWAY_PORT: String(port) },
    shell: false,
    stdio: ['ignore', 'ignore', 'pipe'],
  });
}

async function waitForHealth(process: ChildProcess, url: string): Promise<void> {
  let stderr = '';
  process.stderr?.on('data', (chunk: Buffer) => (stderr += chunk));
  const deadline = Date.now() + 10_000;
  while (Date.now() < deadline) {
    try {
      const response = await fetch(`${url}/health`);
      if (response.ok) return;
    } catch {
      // O processo ainda pode estar inicializando.
    }
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
  throw new Error(`BENCHMARK_HEALTH_TIMEOUT:${url}:${stderr.trim()}`);
}

function terminate(process: ChildProcess): void {
  if (!process.pid) return;
  if (process.platform === 'win32')
    spawnSync('taskkill', ['/pid', String(process.pid), '/t', '/f']);
  else process.kill('SIGTERM');
}

async function runAutocannon(
  url: string,
): Promise<Omit<BenchmarkResult, 'runtime' | 'status' | 'url'>> {
  const args = [
    'node_modules/autocannon/autocannon.js',
    '-j',
    '-c',
    String(connections),
    '-d',
    String(durationSeconds),
    url,
  ];
  const output = await new Promise<string>((resolve, reject) => {
    const child = spawn(process.execPath, args, { cwd: gatewayDirectory, shell: false });
    let stdout = '';
    let stderr = '';
    child.stdout.on('data', (chunk: Buffer) => (stdout += chunk));
    child.stderr.on('data', (chunk: Buffer) => (stderr += chunk));
    child.once('error', reject);
    child.once('close', (code) => (code === 0 ? resolve(stdout) : reject(new Error(stderr))));
  });
  const lines = output.trim().split(/\r?\n/).filter(Boolean);
  const last = lines.at(-1);
  if (!last) throw new Error('BENCHMARK_EMPTY_RESULT');
  const raw = JSON.parse(last) as {
    readonly requests?: Record<string, number>;
    readonly latency?: Record<string, number>;
    readonly errors?: number;
    readonly timeouts?: number;
  };
  return {
    requests: raw.requests,
    latency: raw.latency,
    errors: raw.errors,
    timeouts: raw.timeouts,
  };
}

async function benchmarkRuntime(
  runtime: 'node' | 'bun',
  command: string,
  args: readonly string[],
  port: number,
): Promise<BenchmarkResult> {
  const url = `http://127.0.0.1:${port}`;
  const process = start(command, args, port);
  try {
    await waitForHealth(process, url);
    return { runtime, status: 'completed', url, ...(await runAutocannon(`${url}/health`)) };
  } finally {
    terminate(process);
  }
}

const results: BenchmarkResult[] = [
  await benchmarkRuntime('node', process.execPath, ['dist/server.js'], nodePort),
];
const bunExecutable = process.env.BUN_EXECUTABLE_PATH ?? 'bun';
if (commandExists(bunExecutable)) {
  results.push(await benchmarkRuntime('bun', bunExecutable, ['run', 'src/server.bun.ts'], bunPort));
} else {
  results.push({ runtime: 'bun', status: 'skipped', reason: 'BUN_NOT_INSTALLED' });
}
const report = {
  generatedAt: new Date().toISOString(),
  platform: process.platform,
  node: process.version,
  parameters: { endpoint: '/health', connections, durationSeconds, tickBus: 'local' },
  results,
};
await mkdir(resultsDirectory, { recursive: true });
const resultFile = new URL(`benchmark-${Date.now()}.json`, resultsDirectory);
await writeFile(resultFile, `${JSON.stringify(report, null, 2)}\n`);
console.log(JSON.stringify(report, null, 2));
console.log(`Relatório salvo em ${fileURLToPath(resultFile)}`);
