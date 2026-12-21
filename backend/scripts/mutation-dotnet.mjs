// Runs Stryker.NET once for each service project, with the tests of that project.
// Extra arguments go to Stryker, for example "--since:main". It works on macOS, Linux and Windows.
import { spawnSync } from 'node:child_process';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const extra = process.argv.slice(2);
const projects = [
  ['Managers/Feed', 'NewsFeed.Managers.Feed.Service.csproj'],
  ['Accessors/Stories', 'NewsFeed.Accessors.Stories.Service.csproj'],
];

spawnSync('dotnet', ['tool', 'restore'], { cwd: root, stdio: 'ignore' });

let status = 0;
for (const [folder, project] of projects) {
  console.log(`mutation: ${project}`);
  const result = spawnSync(
    'dotnet',
    [
      'stryker',
      '--config-file',
      join(root, 'stryker-config.json'),
      '--project',
      project,
      '--output',
      join(root, 'StrykerOutput', project),
      ...extra,
    ],
    { cwd: join(root, 'src', folder, 'Tests'), stdio: 'inherit' },
  );
  if (result.status !== 0) {
    status = 1;
  }
}
process.exit(status);
