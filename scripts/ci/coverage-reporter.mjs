// node:test reporter that emits only the coverage summary, as JSON, so
// coverage-gate.mjs can apply floors itself.
export default async function* coverageJsonReporter(source) {
  for await (const event of source) {
    if (event.type !== "test:coverage") continue;
    const files = event.data.summary.files.map((file) => ({
      path: file.path,
      lines: [file.coveredLineCount, file.totalLineCount],
      branches: [file.coveredBranchCount, file.totalBranchCount],
      functions: [file.coveredFunctionCount, file.totalFunctionCount],
    }));
    yield `${JSON.stringify({ files })}\n`;
  }
}
