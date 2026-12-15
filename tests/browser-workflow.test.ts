import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

const workflow = fs.readFileSync(".github/workflows/pages.yml", "utf8");
const job = (name: string) => {
  const block = workflow.match(new RegExp(`^  ${name}:\\n[\\s\\S]*?(?=^  [a-z_][a-z_-]*:|$(?![\\s\\S]))`, "m"));
  assert.ok(block, `Missing job: ${name}`);
  return block[0];
};

test("publication still requires all browser shards", () => {
  for (const name of ["prepare", "browser", "build", "deploy", "record_release"]) {
    assert.doesNotMatch(job(name), /continue-on-error/);
  }
  assert.match(job("prepare"), /run: npm test/);
  assert.match(job("prepare"), /run: npm run audit:storage/);
  assert.match(job("browser"), /run: npm run test:e2e/);
  assert.match(job("build"), /needs: \[prepare, browser\]/);
  assert.match(job("build"), /BROWSER_RESULT.*!= success/);
  assert.match(job("deploy"), /needs: \[prepare, build\]/);
  assert.match(job("deploy"), /needs\.build\.result == 'success'/);
  assert.match(job("record_release"), /needs\.deploy\.result == 'success'/);
});
