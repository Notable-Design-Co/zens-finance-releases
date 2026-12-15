import { spawnSync } from 'node:child_process';
import { changedFiles, checkPlan, commands } from './ci-scope.mjs';

/**
 * Runs the checks a change can affect (scripts/ci-scope.mjs), never a full suite (there is none here;
 * notable-site-ops standards/engineering.md, "Checks match what changed").
 *
 *   node scripts/verify-scoped.mjs --changed --dry-run   # read the plan first
 *   node scripts/verify-scoped.mjs --changed             # run it, against origin/main
 *   node scripts/verify-scoped.mjs --files=a,b --dry-run # the plan for named files
 */
const argv = process.argv.slice(2);
const has = (flag) => argv.includes(flag);
const named = argv.find((arg) => arg.startsWith('--files='));

let files;
if (named) files = named.slice('--files='.length).split(',').map((file) => file.trim().replace(/\\/g, '/')).filter(Boolean);
else if (has('--changed')) {
  files = changedFiles();
  if (!files) {
    console.error('No merge base with origin/main. Run `git fetch origin main` and try again.');
    process.exit(2);
  }
} else {
  console.error('Usage: node scripts/verify-scoped.mjs --changed [--dry-run] | --files=a,b [--dry-run]');
  process.exit(2);
}

const plan = checkPlan(files);
console.log(`Changed: ${files.length} file(s). Plan:`);
for (const { command, why } of plan.steps) console.log(`  ${command.join(' ')}\n      ${why.join(', ')}`);
if (plan.unmapped.length) {
  console.error(`Not run: no rule in scripts/ci-scope.mjs maps these files; add one in this change:\n  ${plan.unmapped.join('\n  ')}`);
  process.exit(1);
}
if (has('--dry-run')) process.exit(0);
for (const command of commands(plan)) {
  const [cmd, ...args] = command;
  const result = spawnSync(cmd, args, { stdio: 'inherit' });
  if (result.status !== 0) { console.error(`Failed: ${command.join(' ')}`); process.exit(result.status || 1); }
}
console.log(plan.steps.length ? 'Passed: the scoped plan.' : 'Nothing to run.');
