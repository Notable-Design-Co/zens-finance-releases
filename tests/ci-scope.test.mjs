import test from 'node:test';
import assert from 'node:assert/strict';
import { checkPlan, commands, repositoryFiles } from '../scripts/ci-scope.mjs';

// notable-site-ops standards/engineering.md, "Checks match what changed" (Alec, 2026-11-17).
test('every file in the repository maps to a rule', () => {
  assert.deepEqual(checkPlan(repositoryFiles()).unmapped, []);
});

test('documents need no check; the scope map runs its own test', () => {
  const docs = checkPlan(['README.md', 'AGENTS.md', 'docs/STATUS.md', '.github/pull_request_template.md']);
  assert.deepEqual(docs, { steps: [], unmapped: [] });
  assert.deepEqual(commands(checkPlan(['scripts/ci-scope.mjs', 'scripts/verify-scoped.mjs'])), [['node', '--test', 'tests/ci-scope.test.mjs']]);
});

test('an installer or manifest committed to git fails the plan, listing it', () => {
  assert.deepEqual(checkPlan(['Zens-Finance-Setup-1.1.0.exe', 'latest.yml']).unmapped, ['Zens-Finance-Setup-1.1.0.exe', 'latest.yml']);
});
