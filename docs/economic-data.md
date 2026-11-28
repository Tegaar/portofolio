# Economic data — simple snapshot automation

Status: M9B-2 workflow prepared locally, **not committed, pushed or activated**. Production observations have not been changed. After the owner's initial activation, routine official-data updates need no individual approval. The site stays static Astro; GitHub Actions is the only updater and the existing Vercel Git integration is the only deployment path.

## How the workflow works

`.github/workflows/update-economic-snapshot.yml` runs once each Monday-Friday at **10:37 UTC / 17:37 Asia/Jakarta**, with an optional **Run workflow** button. One small job checks the three automatic BI sources; inflation stays manual. A weekday run catches monthly releases too, without separate calendars or hourly jobs. GitHub scheduling can be delayed; this is a daily published-data snapshot, not a realtime service.

1. Check out the default branch, use Node 24 and install the existing lockfile with `npm ci`.
2. Run the existing economic-pipeline tests.
3. `scripts/economy/automate-snapshot.mjs` invokes the M9B-1 updater in Apply mode with validated official revisions accepted automatically.
4. Successful changed observations replace only their own saved pairs. Unavailable/invalid sources retain their previous values and dates. Failure of one source does not block another successful update. If every automatic source fails, keep the snapshot and create no commit.
5. Only when the snapshot changes, run Astro check/build, stage **only** `src/data/economy/snapshot.json`, commit as `github-actions[bot]` and push normally to the default branch. No force push or automatic rebase; a concurrent human push can reject the bot push safely, and the next scheduled run starts from the latest branch.
6. Vercel's existing Git integration handles that one push. There is no Vercel CLI deployment, deploy webhook, second workflow, PR approval loop or additional service.

Unchanged checks, attempt timestamps, source hashes and freshness-only differences do not create commits or deployments. The entry point reports individual source outcomes in Actions logs; normal source failures do not fail the whole job. Configuration/filesystem errors, failed tests/builds and rejected pushes still fail normally. No database, paid API, custom monitoring or new dependency is required.

Official behavior references: [GitHub schedules](https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows#schedule), [GITHUB_TOKEN-triggered events](https://docs.github.com/en/actions/how-tos/write-workflows/choose-when-workflows-run/trigger-a-workflow), [Vercel Git integration](https://vercel.com/docs/git/vercel-for-github).

## Initial activation — after owner approval only

No GitHub or Vercel settings were changed during preparation. Once authorized:

1. Review and publish the project/workflow through the owner's preferred GitHub Desktop flow. Publishing the scheduled YAML on the default branch makes it eligible to run; do not push it before approval.
2. Allow the official `actions/checkout@v6` and `actions/setup-node@v7` actions. The workflow declares **only `contents: write`** on its single job; all other token permissions are disabled. The built-in `GITHUB_TOKEN` is sufficient; no PAT, Vercel secret or BPS key is needed. Repository/organization policy must permit that token scope and direct bot pushes to the default branch. A branch rule requiring PRs or signed commits may need one-time reconciliation; do not disable protections indiscriminately.
3. Confirm the Vercel project is connected to this repository/default production branch and accepts commits from the configured bot. This compatibility cannot be proved without the first authorized remote run; private/Hobby projects can have commit-author restrictions. See [Vercel commit/bot requirements](https://vercel.com/docs/deployments/troubleshoot-project-collaboration).
4. Run the workflow once and confirm the changed snapshot reaches Vercel through its Git integration. Do not add a second deployment system if that initial check fails; fix the existing integration.

After this one-time activation, successful routine data changes and official revisions are automatic. GitHub's standard Actions log is sufficient for troubleshooting. If needed, rerun manually or disable this workflow in GitHub; no admin dashboard is required. GitHub may disable schedules in public repositories after 60 days without repository activity; normal changing JISDOR commits usually provide activity. Never add empty keepalive commits.

## Authoritative data and display

- `src/data/economy/snapshot.json` is the sole production observation store. Each record is the last-known-good **current/previous pair**, with both periods, source identity, unit/precision, verification metadata and provenance. There is no independently editable duplicate `lastKnownGood` value tree.
- `snapshot.ts` validates the JSON and supplies the existing Astro cards. It never fetches or writes. No source-parser package is imported by the page or browser.
- `config.json` controls each update mode and optional manual override. The M9B-1 freshness metadata remains compatible but is not an automation gate or a calendar-maintenance requirement. Snapshot `updateMode` records how the saved observation was established; configuration `mode` records what the next updater run should do.
- Existing 17 November observations, dates, source attribution and verification dates were migrated unchanged. `retrievedAt` and `publishedAt` remain `null` where no timestamp was originally recorded. Two legacy exceptions are narrowly recognized on migrated records: BI-Rate's month-only September comparator and BPS observations cited by BI. Newly parsed/manual records cannot use these exceptions.
- Delta is derived at publication precision by the existing formatter: BI-Rate/inflation in percentage points (`pp`), JISDOR in IDR per USD, IKK in index points. Arrows express numerical direction only. Cards retain their original four rows, responsive layout, theme and reveal animation.

## Sources and local adapter status

| Indicator | Method | Source | Current local mode |
| --- | --- | --- | --- |
| BI-Rate | Header-identified historical HTML table; two latest actual decisions | https://www.bi.go.id/id/statistik/indikator/bi-rate.aspx | automatic |
| JISDOR | Header-identified JISDOR HTML table; two latest published observations | https://www.bi.go.id/id/statistik/informasi-kurs/jisdor/Default.aspx | automatic |
| Inflation YoY | Verified national monthly YoY manual input | BPS publications/tables under https://www.bps.go.id/ | manual |
| Headline IKK | Reports catalog → matching monthly release → linked ZIP → XLSX headline table | https://www.bi.go.id/id/publikasi/laporan/default.aspx?kategori=survei+konsumen | automatic |

BI/JISDOR HTML and IKK release discovery/ZIP retrieval succeeded locally. These are public pages/downloads, **not documented machine-readable API contracts or availability guarantees**. No access controls are bypassed. Requests use HTTPS with an exact BI host allowlist, checked redirects/content types, size limits, timeout and no automatic retry storm. A 403/429 retains the saved observation; the next weekday run tries again. No schedule is active yet.

IKK was checked against full official September 2026, October 2026 and January 2026 archives, including January versus December. Filenames vary (`SK-...zip` and `Data-Series-SK-...zip`); discovery accepts only the recognized release period and a BI publication path. Current release URLs are discovered, not generated from a fixed latest month. XLSX relationship IDs, table identity, month labels and merged year headers determine the cells. Older title wording is explicitly recognized. January's full-precision internal numbers are rounded only when the workbook's actual number format specifies one published decimal. Formula-based current/previous headline cells are rejected. PDFs are not used.

Sanitized offline fixtures in `scripts/fixtures/economy/` retain authentic headline data/header/style XML and source hashes. Other worksheets, author paths, document properties, external links and drawings are removed. HTML fixtures contain only the relevant table or release links. Their source map states capture time and original hashes. The explicitly labeled `legacy-snapshot.json` is a fixed historical test baseline, never a production data source; tests remain independent when the real snapshot advances. Fixtures live outside `public/` and are not deployed. Test mutations are explicitly synthetic and never supply production observations. The offline suite blocks real network access and asserts zero accidental requests.

BPS documentation: https://webapi.bps.go.id/documentation/ and https://webapi.bps.go.id/documentation/openapi.yaml. The national YoY variable, dimensions and authorized key remain unverified. No API endpoint/variable is invented; automatic inflation mode fails safely. No local `.env` file was found during implementation, and no credential was requested, read or logged. Future API integration must keep key-bearing URLs out of logs and client code, verify the current terms at https://webapi.bps.go.id/developer/, and provide the required BPS API attribution. BPS metadata can change or be revised. BI automated-use/redistribution terms remain an operational review item, not a blanket license inferred from public access.

## Local commands (Windows PowerShell)

```powershell
npm.cmd run economy:verify
npm.cmd run economy:dry-run
```

Dry-run is also the default for `node scripts/economy/update-snapshot.mjs`. It fetches permitted configured sources, validates pairs and reports `UPDATED`, `UNCHANGED`, `MANUAL`, `FAILED_VALIDATION` or `SOURCE_UNAVAILABLE` per indicator. `UPDATED` in dry-run means **proposed**, not written; top-level `wrote` remains false. `attemptedAt` timestamps operational stdout only. Freshness is reported separately. Nonzero exit status signals any source/validation failure while still evaluating every indicator.

After reviewing the proposed observations and source evidence, a later owner-run Apply is:

```powershell
npm.cmd run economy:apply
```

M9B-1 did not execute that command against the production snapshot. Apply tests use isolated OS-temp snapshots. `--snapshot <path>` and `--config <path>` allow explicit isolated inputs; omit them for the real repository files. Never point a test at the production snapshot.

## Manual entry/override procedure

1. Open `src/data/economy/config.json`; select the required indicator. Set `mode` to `manual` to retain its existing saved pair without network access.
2. To enter a verified replacement, set `override` to an object containing `currentValue`, `previousValue`, `observationPeriod: { kind, iso }`, `comparisonPeriod: { kind, iso }`, `sourceUrl`, `checkedAt` (`YYYY-MM-DD`, actual verification day) and optional `reason`.
3. For inflation/IKK, `kind` is `month` and `iso` is `YYYY-MM`. The previous period must be exactly the preceding month. Inflation must be national headline **YoY**, with the preceding month's **YoY**, and a specific official BPS publication/table URL. Negative inflation is allowed; missing data is not zero.
4. For BI-Rate/JISDOR, both periods are actual `date` observations. BI-Rate compares adjacent policy decisions, even within the same month. JISDOR compares published business observations, not a fabricated calendar yesterday.
5. Run dry-run, inspect the source/pair, then Apply only when intended. An override always wins over automatic mode and is never silently overwritten. A zero override is a valid numeric input, not an instruction to fall back.
6. To resume automatic retrieval, explicitly remove the override (`null`) and select `automatic`. Keep inflation manual until a BPS adapter is actually verified.

Do not edit an unrelated production observation to clear an error. A manual override can deliberately correct a source URL even when values are unchanged. Config is input; the snapshot remains the single effective display store.

## Validation, failures and revisions

- Exact indicator/source identity, official origin/publication route, units/precision, finite values, plausible ranges and suspicious pair changes are checked. Operational safety bounds are not economic forecasts or claims that extremes are impossible; crossing a bound requires review/code-policy adjustment.
- Chronology, real calendar dates, nonfuture observations/verification/publication dates and adjacent monthly periods are required. JISDOR weekend dates and unusually long publication gaps are rejected. Actual public holidays are not manufactured or guessed.
- Source structures must match. Ambiguous tables/rows/headers, duplicate observations, malformed numbers/XML, unexpected archive relationships, oversized archives and DTD/entity declarations fail closed. XLSX files are processed in memory; downloads do not execute code or extract arbitrary paths.
- A failed indicator preserves its entire last verified pair, both dates, source and metadata; other indicators still run. A valid old pair never becomes `Data unavailable` merely because a fetch failed. That state is reserved for a record with no established valid observation.
- Older source observations are rejected. The automated entry point accepts official same-period revisions and revised overlapping comparisons after the same source/value/date validation, with no human approval. The local CLI retains its conservative `--accept-revisions` switch for deliberate manual runs; it is not a routine workflow requirement. Manual overrides remain protected.
- Successful but unchanged automatic pairs preserve the snapshot byte-for-byte, including verification/retrieval timestamps. Attempt times/failures belong in operational output, not production data. Changed source hashes alone do not cause writes. An unchanged pair does not silently claim a new verification timestamp.
- Apply uses a same-directory temporary file, flush and rename, with an exclusive `.lock` and pre-write content checks. This limits partial writes and cooperating concurrent runs. No snapshot write occurs without a meaningful change. Do not remove a lock while another updater is running. After confirming no updater is alive, a leftover lock can be removed manually and dry-run repeated. Filesystem rename/durability guarantees depend on the OS/filesystem.

## Dates and simple failure handling

Visitors keep seeing the source, its link and the **actual observation period**, never the fetch date in place of it. Weekends, holidays and unavailable releases simply retain the latest published pair; no artificial business-day observation is created. M9B-1's existing freshness hint can still render when Astro builds, but it does not control acceptance, trigger extra commits/builds or require calendars, heartbeat jobs or an anomaly-monitoring service. Static deployed HTML changes only with a new deployment.

Recovery: keep the saved snapshot, inspect safe failure output, compare changed official markup with stored fixtures, switch only the affected indicator to manual if needed, repair/test its adapter, then dry-run before any Apply. Do not suppress failed validation to obtain a newer date.

## Verification boundary

The workflow YAML and commit conditions are checked locally. Real-source GETs are exercised with a no-write dry-run. Pipeline/automation tests use authentic sanitized fixtures and isolated temporary snapshots, covering changed/unchanged observations, partial/all-source failures, manual inflation and automatic revisions. No test performs a real Git commit/push or activates a workflow. GitHub runner access, actual repository permissions and Vercel bot deployment remain first-activation checks, not completed results.

Local verification, 28 November 2026: Astro check passed for 82 files with zero errors/warnings/hints; static build produced five pages; all 16 verification scripts / 407 checks passed, including 15 automation checks. Live BI dry-run proposed updated BI-Rate/JISDOR pairs, retained manual inflation and found unchanged IKK. The production JSON remained byte-identical. Card components/CSS, Astro configuration, packages and original M9B-1 adapters/policies were preserved; no workflow was run remotely.
