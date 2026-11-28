// Workflow preparation tests. No real Git commit, push or GitHub run is executed.
import assert from 'node:assert/strict';
import { readFile, writeFile, mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { parse } from 'yaml';
import { runAutomaticUpdate } from './economy/automate-snapshot.mjs';
import { runUpdate, defaultSnapshotPath, defaultConfigPath } from './economy/update-snapshot.mjs';
import { parseHistoricalTable } from './economy/sources.mjs';
import { parseIkkWorkbook } from './economy/ikk.mjs';
import { SourceError } from './economy/http.mjs';

let checks = 0;
let unexpectedRequests = 0;
globalThis.fetch = async () => { unexpectedRequests++; throw new Error('Offline automation tests require fixtures'); };
const check = async (name, fn) => { await fn(); checks++; console.log(`PASS ${name}`); };
const file = path => readFile(new URL(`../${path}`, import.meta.url), 'utf8');
const productionBefore = await readFile(defaultSnapshotPath, 'utf8');
const workflowText = await file('.github/workflows/update-economic-snapshot.yml');
const workflow = parse(workflowText), job = workflow.jobs.update;
const updateStep = job.steps.find(step => step.id === 'snapshot');
const commitStep = job.steps.find(step => step.name === 'Commit changed snapshot');

await check('workflow schedules one weekday check at 17:37 WIB and supports manual rerun', () => {
  assert.deepEqual(workflow.on.schedule, [{ cron: '37 10 * * 1-5' }]);
  assert.ok(Object.hasOwn(workflow.on, 'workflow_dispatch'));
  assert.deepEqual(Object.keys(workflow.on).sort(), ['schedule', 'workflow_dispatch']);
});
await check('only contents:write is granted to the single update job', () => {
  assert.deepEqual(workflow.permissions, {}); assert.deepEqual(job.permissions, { contents: 'write' });
  assert.equal(Object.keys(workflow.jobs).length, 1); assert.equal(job.environment, undefined);
  assert.doesNotMatch(workflowText, /pull-requests:|id-token:|actions: write|secrets\./);
});
await check('workflow serializes updates, checks out default branch and cannot run on a feature branch', () => {
  assert.equal(workflow.concurrency['cancel-in-progress'], false);
  assert.equal(job.if, 'github.ref_name == github.event.repository.default_branch');
  assert.equal(job.steps[0].with.ref, '${{ github.event.repository.default_branch }}');
  assert.equal(job['timeout-minutes'], 10);
});
await check('locked install and parser tests precede retrieval; Astro checks/build precede commit', () => {
  assert.ok(job.steps.findIndex(step => step.run === 'npm ci --no-audit --no-fund') < job.steps.indexOf(updateStep));
  assert.ok(job.steps.findIndex(step => step.run === 'npm run economy:verify') < job.steps.indexOf(updateStep));
  const build = job.steps.find(step => step.name === 'Check and build changed snapshot');
  assert.equal(build.if, "steps.snapshot.outputs.changed == 'true'");
  assert.match(build.run, /npm run check\s+npm run build/);
  assert.ok(job.steps.indexOf(build) < job.steps.indexOf(commitStep));
});
await check('no change skips commit; commit stages only snapshot and uses a normal single push', () => {
  assert.equal(commitStep.if, "steps.snapshot.outputs.changed == 'true'");
  assert.match(commitStep.run, /snapshot=src\/data\/economy\/snapshot\.json/);
  assert.match(commitStep.run, /if git diff --quiet -- "\$snapshot"; then[\s\S]*exit 0/);
  assert.match(commitStep.run, /git add -- "\$snapshot"/);
  assert.equal((commitStep.run.match(/git commit /g) ?? []).length, 1);
  assert.equal((commitStep.run.match(/git push /g) ?? []).length, 1);
  assert.doesNotMatch(commitStep.run, /--force|git add \.|git add -A|commit -a/);
});
await check('deployment has one path through Vercel Git integration, without token or webhook', () => {
  assert.doesNotMatch(workflowText, /vercel|deploy-hook|repository_dispatch|\bcurl\b|\bPAT\b|VERCEL_TOKEN/i);
  assert.equal(updateStep.run, 'node scripts/economy/automate-snapshot.mjs');
});

const fixtures = new URL('./fixtures/economy/', import.meta.url);
const source = JSON.parse(await readFile(new URL('sources.json', fixtures), 'utf8'));
const baseline = JSON.parse(await readFile(new URL('legacy-snapshot.json', fixtures), 'utf8'));
const config = JSON.parse(await readFile(defaultConfigPath, 'utf8'));
const now = new Date('2026-11-28T10:00:00Z');
const retrieve = async id => {
  if (id === 'consumer-confidence') return { ...parseIkkWorkbook(new Uint8Array(await readFile(new URL('ikk-2026-10.zip', fixtures))), '2026-10'), sourceUrl: 'https://www.bi.go.id/id/publikasi/laporan/Pages/SK-Oktober-2026.aspx', method: 'official-zip-xlsx' };
  return { ...parseHistoricalTable(await readFile(new URL(`${id}.html`, fixtures), 'utf8'), id), method: 'official-html-table' };
};
const temp = await mkdtemp(join(tmpdir(), 'tegar-automation-test-'));
try {
  const snapshotPath = join(temp, 'snapshot.json'), configPath = join(temp, 'config.json');
  await writeFile(configPath, JSON.stringify(config));
  const reset = () => writeFile(snapshotPath, JSON.stringify(baseline, null, 2) + '\n');
  const execute = (get = retrieve) => runAutomaticUpdate({ update: options => runUpdate({ ...options, now, retrieve: get, snapshotPath, configPath }) });
  await check('automation uses Apply with routine official revisions accepted, no approval callback', async () => {
    let received;
    const out = await runAutomaticUpdate({ update: async options => { received = options; return { wrote: false, attemptedAt: now.toISOString(), results: [] }; } });
    assert.deepEqual(received, { mode: 'apply', acceptRevisions: true }); assert.equal(out.changed, false);
  });
  await check('new official fixture observations update an isolated snapshot; inflation stays manual', async () => {
    await reset(); const out = await execute(); const saved = JSON.parse(await readFile(snapshotPath, 'utf8'));
    assert.equal(out.changed, true); assert.equal(saved.indicators[0].currentValue, source.tables[0].expected.currentValue);
    assert.equal(saved.indicators[1].currentValue, source.tables[1].expected.currentValue);
    assert.deepEqual(saved.indicators[2], baseline.indicators[2]);
    assert.equal(out.results[2].result, 'MANUAL'); assert.equal(saved.indicators.length, 4);
  });
  await check('unchanged observations return changed=false, leaving no reason for a workflow commit', async () => {
    const before = await readFile(snapshotPath, 'utf8'); const out = await execute();
    assert.equal(out.changed, false); assert.equal(await readFile(snapshotPath, 'utf8'), before);
  });
  await check('one unavailable source retains its pair while another successful update remains committable', async () => {
    await reset(); const out = await execute(async id => { if (id === 'bi-rate') throw new SourceError('HTTP_429'); return retrieve(id); });
    const saved = JSON.parse(await readFile(snapshotPath, 'utf8'));
    assert.equal(out.changed, true); assert.equal(out.results[0].result, 'SOURCE_UNAVAILABLE');
    assert.deepEqual(saved.indicators[0], baseline.indicators[0]); assert.equal(out.results[1].result, 'UPDATED');
  });
  await check('invalid official data preserves the old pair without blocking other indicators', async () => {
    await reset(); const out = await execute(async id => ({ ...await retrieve(id), ...(id === 'bi-rate' ? { currentValue: NaN } : {}) }));
    const saved = JSON.parse(await readFile(snapshotPath, 'utf8'));
    assert.equal(out.changed, true); assert.equal(out.results[0].result, 'FAILED_VALIDATION');
    assert.deepEqual(saved.indicators[0], baseline.indicators[0]); assert.equal(out.results[1].result, 'UPDATED');
  });
  await check('all sources unavailable produce no change and no commit signal', async () => {
    await reset(); const before = await readFile(snapshotPath, 'utf8');
    const out = await execute(async () => { throw new SourceError('HTTP_403'); });
    assert.equal(out.changed, false); assert.equal(await readFile(snapshotPath, 'utf8'), before);
  });
  await check('validated revisions are saved automatically without a manual approval step', async () => {
    await reset(); await execute();
    const out = await execute(async id => ({ ...await retrieve(id), ...(id === 'bi-rate' ? { currentValue: 6.25 } : {}) }));
    // Clearly synthetic revision, in this OS-temp snapshot only.
    assert.equal(out.changed, true); assert.equal(JSON.parse(await readFile(snapshotPath, 'utf8')).indicators[0].currentValue, 6.25);
  });
  await check('configuration or filesystem failures still fail automation instead of silently succeeding', async () => {
    await assert.rejects(runAutomaticUpdate({ update: async () => { throw new Error('invalid config'); } }));
  });
} finally {
  assert.ok(temp.startsWith(join(tmpdir(), 'tegar-automation-test-')));
  await rm(temp, { recursive: true });
}
await check('GitHub-only entry point rejects local execution without writing production snapshot', async () => {
  const run = spawnSync(process.execPath, ['scripts/economy/automate-snapshot.mjs'], { encoding: 'utf8', env: { ...process.env, GITHUB_ACTIONS: '', GITHUB_OUTPUT: '' }, timeout: 15000 });
  assert.equal(run.status, 1); assert.equal(await readFile(defaultSnapshotPath, 'utf8'), productionBefore);
  assert.equal(unexpectedRequests, 0);
});
console.log(`${checks} economic automation checks passed. No real commit, push, workflow activation or deployment.`);
