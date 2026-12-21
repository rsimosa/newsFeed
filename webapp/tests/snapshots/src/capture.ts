import { execFileSync, spawn, type ChildProcess } from 'node:child_process';
import { existsSync, mkdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { chromium } from 'playwright';
import { THEME_KEY, VIEWPORT_HEIGHT, type Capture } from './pages.ts';

/** The repository root. */
export const REPO_ROOT = resolve(import.meta.dirname, '../../../..');

/** The directory of the committed pictures and the manifest. */
export const SCREENS_DIRECTORY = join(REPO_ROOT, 'docs/screens');

const FAKE_PORT = Number(process.env.FAKE_HN_PORT ?? 4320);
const API_PORT = Number(process.env.E2E_API_PORT ?? 4321);
const WEB_ROOT = join(REPO_ROOT, 'webapp/dist/web/browser');
const FAKE_STORY_COUNT = 47;
const STARTUP_TIMEOUT_MS = 240_000;
const POLL_INTERVAL_MS = 500;
const FAKE_BASE_TIME = 1_765_000_000;
const FIXED_TIME_OFFSET_SECONDS = 7200;
const FIXED_TIME = new Date((FAKE_BASE_TIME + FIXED_TIME_OFFSET_SECONDS) * 1000);

/** A running server process group. */
interface Server {
  process: ChildProcess;
  exited: Promise<string>;
}

function start(command: string, args: string[], env: Record<string, string>): Server {
  const child = spawn(command, args, {
    cwd: REPO_ROOT,
    env: { ...process.env, ...env },
    stdio: 'ignore',
    detached: true,
  });
  const exited = new Promise<string>((resolveExit) => {
    child.on('exit', (code) => resolveExit(`${command} exited with code ${code}`));
    child.on('error', (error) => resolveExit(`${command} failed: ${error.message}`));
  });
  return { process: child, exited };
}

function stop(server: Server): void {
  if (server.process.pid !== undefined && server.process.exitCode === null) {
    process.kill(-server.process.pid, 'SIGTERM');
  }
}

async function storyTotal(): Promise<number> {
  try {
    const response = await fetch(`http://127.0.0.1:${API_PORT}/api/v1/stories`);
    if (!response.ok) {
      return -1;
    }
    return ((await response.json()) as { total: number }).total;
  } catch {
    return -1;
  }
}

async function waitForApi(servers: Server[]): Promise<void> {
  const deadline = Date.now() + STARTUP_TIMEOUT_MS;
  while (Date.now() < deadline) {
    if ((await storyTotal()) === FAKE_STORY_COUNT) {
      return;
    }
    const early = await Promise.race([
      ...servers.map((server) => server.exited),
      new Promise<null>((resolveWait) => setTimeout(() => resolveWait(null), POLL_INTERVAL_MS)),
    ]);
    if (early !== null) {
      throw new Error(early);
    }
  }
  throw new Error(`The API did not hold ${FAKE_STORY_COUNT} stories in time.`);
}

/** Starts the fake Hacker News server and the API that serves the built web app. */
async function startServers(): Promise<Server[]> {
  if (!existsSync(join(WEB_ROOT, 'index.html'))) {
    throw new Error('The web build is missing. Run "pnpm build" in webapp.');
  }
  const fake = start('node', ['webapp/tests/fake-hn/server.mjs'], {
    FAKE_HN_PORT: String(FAKE_PORT),
  });
  const api = start('dotnet', ['run', '--project', 'backend/src/Api', '--no-launch-profile'], {
    ASPNETCORE_URLS: `http://127.0.0.1:${API_PORT}`,
    ASPNETCORE_ENVIRONMENT: 'Production',
    ASPNETCORE_WEBROOT: WEB_ROOT,
    HackerNews__BaseUrl: `http://127.0.0.1:${FAKE_PORT}/v0/`,
    Logging__LogLevel__Default: 'Warning',
    RateLimit__PermitPerMinute: '100000',
    RateLimit__StaticPermitPerMinute: '100000',
    Stories__FreshFor: '01:00:00',
  });
  const servers = [fake, api];
  try {
    await waitForApi(servers);
  } catch (error) {
    servers.forEach(stop);
    throw error;
  }
  return servers;
}

/**
 * Captures pictures into a directory. It starts the servers, opens Chromium, and stops both after.
 * @param captures The captures to take.
 * @param directory The directory for the png files.
 */
export async function captureTo(captures: readonly Capture[], directory: string): Promise<void> {
  mkdirSync(directory, { recursive: true });
  const servers = await startServers();
  const browser = await chromium.launch({
    args: ['--font-render-hinting=none', '--disable-lcd-text'],
  });
  try {
    for (const capture of captures) {
      const context = await browser.newContext({
        viewport: { width: capture.width, height: VIEWPORT_HEIGHT },
        deviceScaleFactor: 1,
        reducedMotion: 'reduce',
        colorScheme: capture.theme,
        locale: 'en-US',
        timezoneId: 'UTC',
        baseURL: `http://127.0.0.1:${API_PORT}`,
      });
      const page = await context.newPage();
      await context.addInitScript(([key, theme]) => localStorage.setItem(key, theme), [
        THEME_KEY,
        capture.theme,
      ] as const);
      await page.clock.setFixedTime(FIXED_TIME);
      await capture.page.prepare?.(page);
      await page.goto(capture.page.route);
      await capture.page.ready(page);
      await page.evaluate(() => document.fonts.ready);
      await page.screenshot({
        path: join(directory, `${capture.id}.png`),
        fullPage: false,
        animations: 'disabled',
        caret: 'hide',
        scale: 'css',
      });
      await context.close();
    }
  } finally {
    await browser.close();
    servers.forEach(stop);
  }
}

/** Reads the commit of HEAD, or "uncommitted" when a source file differs from it or git fails. */
export function currentCommit(sources: readonly string[]): string {
  try {
    const dirty = execFileSync('git', ['status', '--porcelain', '--', ...sources], {
      cwd: REPO_ROOT,
      encoding: 'utf8',
    });
    if (dirty.trim() !== '') {
      return 'uncommitted';
    }
    return execFileSync('git', ['rev-parse', 'HEAD'], { cwd: REPO_ROOT, encoding: 'utf8' }).trim();
  } catch {
    return 'uncommitted';
  }
}
