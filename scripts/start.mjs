// Starts the API and the web app, opens the browser, and stops both on Ctrl+C or when the window closes.
// It works on macOS, Linux and Windows. Run it with "node scripts/start.mjs" or open start.command or start.cmd.
import { spawn, spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { connect } from 'node:net';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const windows = process.platform === 'win32';
const WEB_URL = 'https://localhost:4200';

/** Stops with a message when a tool is missing. */
function need(command, help) {
  const result = spawnSync(command, ['--version'], {
    shell: windows,
    stdio: 'ignore',
  });
  if (result.status !== 0) {
    console.error(`${command} is not installed. ${help}`);
    process.exit(1);
  }
}

need('dotnet', 'Install the .NET SDK from https://dotnet.microsoft.com/download');
need('pnpm', 'Run: corepack enable');

if (!existsSync(join(root, 'webapp/node_modules'))) {
  console.log('Installing the web app packages...');
  const install = spawnSync('pnpm', ['install', '--frozen-lockfile'], {
    cwd: join(root, 'webapp'),
    shell: windows,
    stdio: 'inherit',
  });
  if (install.status !== 0) {
    process.exit(1);
  }
}

const children = [];

/** Runs "pnpm start" in a folder. On POSIX the child leads its own process group, so one kill stops its children. */
function run(folder) {
  const child = spawn('pnpm', ['start'], {
    cwd: join(root, folder),
    shell: windows,
    detached: !windows,
    stdio: 'inherit',
  });
  child.on('exit', (code) => {
    console.log(`${folder} stopped (exit ${code}).`);
    stop(code ?? 1);
  });
  children.push(child);
}

let stopping = false;

/** Stops both servers, then ends this script. */
function stop(code) {
  if (stopping) {
    return;
  }
  stopping = true;
  for (const child of children) {
    if (child.exitCode !== null || child.pid === undefined) {
      continue;
    }
    if (windows) {
      spawnSync('taskkill', ['/pid', String(child.pid), '/T', '/F'], {
        stdio: 'ignore',
      });
    } else {
      try {
        process.kill(-child.pid, 'SIGTERM');
      } catch {
        // The group is already gone.
      }
    }
  }
  setTimeout(() => process.exit(code), 500);
}

for (const signal of ['SIGINT', 'SIGTERM', 'SIGHUP']) {
  process.on(signal, () => stop(0));
}

/** Waits until the dev server accepts a connection, then opens the page. */
function openWhenReady() {
  const socket = connect(4200, '127.0.0.1');
  socket.on('connect', () => {
    socket.destroy();
    if (process.env.NO_BROWSER) {
      return;
    }
    if (windows) {
      spawn('cmd', ['/c', 'start', '', WEB_URL], { stdio: 'ignore' }).unref();
    } else if (process.platform === 'darwin') {
      spawn('open', [WEB_URL], { stdio: 'ignore' }).unref();
    } else {
      spawn('xdg-open', [WEB_URL], { stdio: 'ignore' }).unref();
    }
  });
  socket.on('error', () => {
    socket.destroy();
    setTimeout(openWhenReady, 1000);
  });
}

console.log(`API: http://localhost:5056   Web app: ${WEB_URL}   Press Ctrl+C to stop both.`);
run('backend');
run('webapp');
openWhenReady();
