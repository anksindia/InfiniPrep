// Applies coverage floors to critical logic, suite by suite.
//   node scripts/ci/coverage-gate.mjs [--config coverage-gates.json]
// Each active suite runs its tests with Node's built-in coverage (source-mapped
// to TypeScript), keeps only the files under `include`, and fails if no file
// matched, a test failed, or lines, branches or functions fall below the floor.
// Pending suites are listed so each future critical module has a named place.
import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../../", import.meta.url));
const configArg = process.argv.indexOf("--config");
const configPath = resolve(
  root,
  configArg > 0 ? process.argv[configArg + 1] : "coverage-gates.json",
);
const { suites } = JSON.parse(readFileSync(configPath, "utf8"));
// A file:// URL, because Windows paths are not valid ESM specifiers.
const reporter = new URL("./coverage-reporter.mjs", import.meta.url).href;
const normalize = (path) => path.replaceAll("\\", "/");
const pct = ([covered, total]) => (total === 0 ? 100 : (covered / total) * 100);

let failed = false;
const scratch = mkdtempSync(join(tmpdir(), "coverage-gate-"));
try {
  for (const suite of suites) {
    if (suite.status !== "active") {
      console.log(`- ${suite.name}: pending, activate with ${suite.activateWith}`);
      continue;
    }
    const cwd = resolve(root, suite.cwd);
    const report = join(scratch, `${suite.name}.json`);
    const run = spawnSync(
      process.execPath,
      [
        "--test",
        "--experimental-test-coverage",
        "--enable-source-maps",
        "--test-reporter=dot",
        "--test-reporter-destination=stdout",
        `--test-reporter=${reporter}`,
        `--test-reporter-destination=${report}`,
        ...suite.tests,
      ],
      { cwd, stdio: ["ignore", "inherit", "inherit"] },
    );

    const problems = [];
    if (run.status !== 0) problems.push(`tests exited with ${run.status}`);

    let files = [];
    try {
      const lines = readFileSync(report, "utf8").trim().split("\n");
      files = JSON.parse(lines.at(-1)).files;
    } catch {
      problems.push("no coverage report was produced");
    }
    const includes = suite.include.map((path) => normalize(resolve(root, path)));
    const matched = files.filter((file) => {
      const path = normalize(file.path);
      return includes.some((include) => path === include || path.startsWith(`${include}/`));
    });
    if (matched.length === 0) problems.push(`no covered file matched ${suite.include.join(", ")}`);

    const totals = { lines: [0, 0], branches: [0, 0], functions: [0, 0] };
    for (const file of matched) {
      for (const metric of Object.keys(totals)) {
        totals[metric][0] += file[metric][0];
        totals[metric][1] += file[metric][1];
      }
    }
    const summary = Object.keys(totals)
      .map((metric) => {
        const value = pct(totals[metric]);
        const floor = suite.floor[metric];
        if (value < floor)
          problems.push(`${metric} ${value.toFixed(1)}% is below the ${floor}% floor`);
        return `${metric} ${value.toFixed(1)}% (floor ${floor}%)`;
      })
      .join(", ");

    console.log(
      `${problems.length ? "✖" : "✔"} ${suite.name}: ${matched.length} file(s), ${summary}`,
    );
    for (const file of matched) {
      const relative = normalize(file.path).slice(normalize(root).length);
      console.log(`    ${relative}  lines ${pct(file.lines).toFixed(1)}%`);
    }
    for (const problem of problems) console.log(`    ✖ ${problem}`);
    if (problems.length) failed = true;
  }
} finally {
  rmSync(scratch, { recursive: true, force: true });
}
process.exit(failed ? 1 : 0);
