import { execFileSync } from 'node:child_process';

/**
 * Which checks a change in zens-finance-releases needs (scripts/verify-scoped.mjs runs them), on the
 * model of notable-ai-runtime and notable-site-ops (notable-site-ops standards/engineering.md,
 * "Checks match what changed"; Alec, 2026-11-17: "WE NEED ONLY EVER ALWAYS TARGETED TESTING").
 *
 * This repository holds no code and no tests: releases are built and uploaded by the release workflow
 * in zens-finance, and the installers live in GitHub Releases, not in git. So the map is short: the
 * documents and settings below need no check, the scripts and the scope test check themselves, and a
 * file no rule maps fails the plan. A binary in git (an installer, a manifest) is exactly what fails:
 * the README says only the release workflow publishes them, as release assets.
 */

// Each rule: the files it maps, the commands it adds (none for a file that needs no check), and why.
export const RULES = [
  { name: 'scope-map', pattern: /^scripts\/(ci-scope|verify-scoped)\.mjs$|^tests\/ci-scope\.test\.mjs$/, steps: [['node', '--test', 'tests/ci-scope.test.mjs']], why: 'the scope map still maps every file (tests/ci-scope.test.mjs)' },
  { name: 'documents-and-settings', pattern: /^(docs\/|\.github\/)|^[^/]+\.md$|^\.gitignore$/, steps: [], why: 'documents and settings; nothing here builds or runs' },
];

const git = (args) => execFileSync('git', args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
const lines = (text) => text.split('\n').map((line) => line.trim()).filter(Boolean);

/** Every tracked file, forward slashes. */
export function repositoryFiles() {
  return lines(git(['ls-files']));
}

/** Files changed against base (commits, uncommitted and untracked), or null with no merge base. */
export function changedFiles(base = 'origin/main') {
  let mergeBase;
  try { mergeBase = git(['merge-base', base, 'HEAD']); } catch { return null; }
  return [...new Set([...lines(git(['diff', '--name-only', '--no-renames', mergeBase])), ...lines(git(['ls-files', '--others', '--exclude-standard']))])].sort();
}

/** The plan for changed files: commands in order with the files that caused them, and the files nothing maps. */
export function checkPlan(changed) {
  const steps = [];
  const unmapped = [];
  for (const file of changed) {
    const rules = RULES.filter((rule) => rule.pattern.test(file));
    for (const rule of rules) {
      for (const command of rule.steps) {
        const key = command.join(' ');
        const step = steps.find((s) => s.command.join(' ') === key);
        if (step) step.why.push(`${rule.name}: ${file}`); else steps.push({ command, why: [`${rule.name}: ${file}`] });
      }
    }
    if (!rules.length) unmapped.push(file);
  }
  return { steps, unmapped };
}

/** The commands a plan runs, in order. */
export function commands(plan) {
  return plan.steps.map(({ command }) => command);
}
