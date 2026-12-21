// Reads the front end and back end coverage files and writes one Markdown report.
// Usage: node scripts/coverage-report.mjs <front summary json> <back cobertura dir> <out markdown> [<out json>]
// The report only informs. The exit code is always 0 when the files are readable.
import { readFileSync, readdirSync, statSync, writeFileSync } from "node:fs";
import { join, relative, resolve } from "node:path";

const MIN = 80;
const [frontFile, backDir, outMarkdown, outJson] = process.argv.slice(2);
const root = resolve(".");

const pct = (covered, total) => (total === 0 ? 100 : (covered / total) * 100);
const fmt = (value) => value.toFixed(1) + "%";

function readFront(file) {
  const summary = JSON.parse(readFileSync(file, "utf8"));
  const files = [];
  for (const [path, data] of Object.entries(summary)) {
    if (path === "total") continue;
    files.push({
      name: relative(root, path),
      lines: pct(data.lines.covered, data.lines.total),
      branches: pct(data.branches.covered, data.branches.total),
      lineCount: data.lines.total,
    });
  }
  return { total: summary.total, files };
}

function cobertura(dir) {
  const found = [];
  for (const entry of readdirSync(dir, { recursive: true })) {
    if (entry.endsWith("coverage.cobertura.xml")) found.push(join(dir, entry));
  }
  return found;
}

// Merges the line hits of every test project. The most hits per line win.
function readBack(dir) {
  const perFile = new Map();
  for (const file of cobertura(dir)) {
    const xml = readFileSync(file, "utf8");
    const sources = [...xml.matchAll(/<source>([^<]*)<\/source>/g)].map(
      (m) => m[1],
    );
    for (const cls of xml.matchAll(
      /<class [^>]*filename="([^"]+)"[\s\S]*?<\/class>/g,
    )) {
      const name = cls[1];
      const path = sources.map((s) => join(s, name)).find((p) => exists(p));
      if (path === undefined) continue;
      const lines = perFile.get(path) ?? new Map();
      for (const line of cls[0].matchAll(
        /<line number="(\d+)" hits="(\d+)"([^>]*)>/g,
      )) {
        const number = Number(line[1]);
        const condition = /condition-coverage="[^(]*\((\d+)\/(\d+)\)"/.exec(
          line[3],
        );
        const previous = lines.get(number) ?? { hits: 0, covered: 0, total: 0 };
        lines.set(number, {
          hits: Math.max(previous.hits, Number(line[2])),
          covered: Math.max(
            previous.covered,
            condition ? Number(condition[1]) : 0,
          ),
          total: Math.max(previous.total, condition ? Number(condition[2]) : 0),
        });
      }
      perFile.set(path, lines);
    }
  }
  const files = [];
  const sum = { lines: 0, hit: 0, branches: 0, covered: 0 };
  for (const [path, lines] of perFile) {
    const row = { lines: 0, hit: 0, branches: 0, covered: 0 };
    for (const line of lines.values()) {
      row.lines += 1;
      row.hit += line.hits > 0 ? 1 : 0;
      row.branches += line.total;
      row.covered += line.covered;
    }
    for (const key of Object.keys(sum)) sum[key] += row[key];
    files.push({
      name: relative(root, path),
      lines: pct(row.hit, row.lines),
      branches: pct(row.covered, row.branches),
      lineCount: row.lines,
    });
  }
  return {
    total: {
      lines: sum.lines,
      hit: sum.hit,
      branches: sum.branches,
      covered: sum.covered,
    },
    files,
  };
}

function exists(path) {
  try {
    return statSync(path).isFile();
  } catch {
    return false;
  }
}

const front = readFront(frontFile);
const back = readBack(backDir);
const frontTotal = {
  lines: front.total.lines.pct,
  branches: front.total.branches.pct,
};
const backTotal = {
  lines: pct(back.total.hit, back.total.lines),
  branches: pct(back.total.covered, back.total.branches),
};

function weak(files) {
  return files
    .filter((f) => f.lines < MIN || f.branches < MIN)
    .sort(
      (a, b) => Math.min(a.lines, a.branches) - Math.min(b.lines, b.branches),
    );
}

function table(files) {
  if (files.length === 0)
    return "_Every file has at least " + MIN + "% lines and branches._\n";
  const rows = files.map(
    (f) =>
      "| `" + f.name + "` | " + fmt(f.lines) + " | " + fmt(f.branches) + " |",
  );
  return (
    ["| File | Lines | Branches |", "|---|---|---|", ...rows].join("\n") + "\n"
  );
}

const frontWeak = weak(front.files);
const backWeak = weak(back.files);
const markdown = [
  "<!-- coverage-report -->",
  "## Coverage",
  "",
  "| | Lines | Branches | Files under " + MIN + "% |",
  "|---|---|---|---|",
  "| Front end | " +
    fmt(frontTotal.lines) +
    " | " +
    fmt(frontTotal.branches) +
    " | " +
    frontWeak.length +
    " |",
  "| Back end | " +
    fmt(backTotal.lines) +
    " | " +
    fmt(backTotal.branches) +
    " | " +
    backWeak.length +
    " |",
  "",
  "The goal is " +
    MIN +
    "% lines and " +
    MIN +
    "% branches in every file. This report informs and does not block the PR.",
  "",
  "### Front end files under " + MIN + "%",
  "",
  table(frontWeak),
  "### Back end files under " + MIN + "%",
  "",
  table(backWeak),
].join("\n");

writeFileSync(outMarkdown, markdown);
if (outJson) {
  writeFileSync(
    outJson,
    JSON.stringify({
      front: {
        lines: +frontTotal.lines.toFixed(1),
        branches: +frontTotal.branches.toFixed(1),
        weakFiles: frontWeak.length,
      },
      back: {
        lines: +backTotal.lines.toFixed(1),
        branches: +backTotal.branches.toFixed(1),
        weakFiles: backWeak.length,
      },
    }) + "\n",
  );
}
