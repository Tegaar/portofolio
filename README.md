# TEGAR — Personal Portfolio

Personal finance portfolio for Tegar Ardiyansyah, built with Astro, strict TypeScript and Tailwind CSS. Includes financial case studies, undergraduate research, professional development and a dated Indonesia economic snapshot. The website uses English and supports persistent dark and light themes.

## Local development

Use a Node.js version satisfying `package.json` (`>=22.23.4`); the existing economic workflow uses Node 24. Run these commands from the repository root in Windows PowerShell:

```powershell
npm.cmd ci
npm.cmd run dev
```

Open the localhost URL printed by Astro. To validate and preview the static build:

```powershell
npm.cmd run check
npm.cmd run build
npm.cmd run preview
```

On other shells, use `npm` instead of `npm.cmd`. The generated website is in `dist/`; dependencies and generated output are excluded from Git. No environment variables are required for the static build.

## Verification

Run the existing regression scripts after building. In PowerShell:

```powershell
Get-ChildItem scripts/verify-*.mjs | Sort-Object Name | ForEach-Object {
  node $_.FullName
  if ($LASTEXITCODE -ne 0) { throw "Verification failed: $($_.Name)" }
}
```

These scripts include simulated browser interactions, build assertions, image checks and isolated economic fixtures. They do not replace desktop/mobile visual review or checking access to external documents.

## Project structure

| Location | Purpose |
| --- | --- |
| `src/pages/` | Homepage, financial projects, research and other projects |
| `src/components/` | Shared shell, sections and presentation components |
| `src/data/` | Profile, contact destinations, project content and economic snapshot |
| `src/lib/` | Lightweight browser interactions and shared logic |
| `public/` | Public optimized media and favicon; everything here is copied into the build |
| `scripts/` | Regression checks and economic update tooling |
| `docs/` | Maintenance, sources, asset provenance and economic operation notes |

Read [AGENTS.md](AGENTS.md), [PROJECT_SPEC_V5.md](PROJECT_SPEC_V5.md) and [IMPLEMENTATION_PLAN.md](IMPLEMENTATION_PLAN.md) before changing the project. See [the owner maintenance guide](docs/OWNER_LIBRARY.md), [asset records](docs/image-assets.md), [case-study sources](docs/financial-case-studies.md) and [economic-data documentation](docs/economic-data.md) for existing decisions and limitations. Historical milestone notes are not proof of current production readiness.

## Upload through GitHub Desktop

1. Open this existing repository in GitHub Desktop; do not create another repository or run `git init` inside it.
2. Review **Changes**. Keep private originals (`file-saya/`), `.env` files, `node_modules/`, `dist/`, `.astro/`, local caches and `.vercel/` metadata out of the commit. The removal of the tracked PowerShell cache should be included; its local copy is retained.
3. Review intentional source/media changes and run the checks above. Public media and configured contact destinations still need the owner's disclosure review before making the repository public.
4. Commit the reviewed changes. If the remote has new commits, use **Fetch origin / Pull origin** after saving local work and resolve any conflicts before **Push origin**. The existing economic bot can update the snapshot remotely.

This is a static Astro project configured for Vercel, with `npm run build` and output directory `dist`. GitHub Pages hosting would require a separate scoped configuration review. Pushing to a repository already connected to Vercel may trigger an automatic deployment; check that connection before pushing.

## Existing economic automation

`.github/workflows/update-economic-snapshot.yml` already declares a weekday schedule at **17:37 Asia/Jakarta** plus manual dispatch. Its job can commit validated changes to `src/data/economy/snapshot.json` on the default branch using the built-in `GITHUB_TOKEN`. Runner permissions, branch rules and deployment behavior are account-level checks; the presence of this file does not prove successful remote operation.

```powershell
npm.cmd run economy:verify
npm.cmd run economy:dry-run
```

`economy:dry-run` retrieves official sources without saving observations. `economy:apply` writes the local snapshot and should only be run deliberately. Inflation remains a manual source. Source failures preserve the last known good observations; dates and freshness must remain honest. See [economic-data documentation](docs/economic-data.md) before operating the updater.

No license granting redistribution of personal documents, photographs or third-party materials is implied by this repository; retain their source and permission records.
