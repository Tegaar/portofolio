// GitHub-only entry point. Source failures retain their saved pair and do not
// prevent another successfully validated indicator from being committed.
import { appendFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { runUpdate } from './update-snapshot.mjs';
import { requireValid } from '../../src/data/economy/policy.mjs';

export async function runAutomaticUpdate({ update = runUpdate } = {}) {
  // Official revisions use the same identity/value/date validation as new data.
  // Routine updates do not require a person to accept each revised reading.
  const result = await update({ mode: 'apply', acceptRevisions: true });
  return {
    attemptedAt: result.attemptedAt,
    changed: result.wrote,
    results: result.results,
  };
}

async function cli() {
  requireValid(process.env.GITHUB_ACTIONS === 'true' && process.env.GITHUB_OUTPUT, 'Automation entry point runs in GitHub Actions; use economy:dry-run locally');
  const result = await runAutomaticUpdate();
  console.log(JSON.stringify(result, null, 2));
  await appendFile(process.env.GITHUB_OUTPUT, `changed=${result.changed}\n`, 'utf8');
  // Per-source failures are already reported above and keep last-known-good.
  // Configuration, filesystem and other fatal errors still fail this step.
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) cli().catch(() => {
  console.error('Economic automation failed before completion; inspect configuration, files and Actions context.');
  process.exitCode = 1;
});
