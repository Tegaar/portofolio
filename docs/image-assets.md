# Authentic image assets — M7A / M7B

Updated **28 November 2026**. This internal guide moved from `public/images/README.md` during M8B so it is no longer copied into the public build. Only reviewed WebP derivatives are used by the site. Originals in **`file-saya/` are private**, ignored by Git, and must not be copied wholesale to `public/`. No original PDF is linked or downloadable. M7A inspected 21 sources; M7B inspected eleven additional sources (four portraits, four project collages and three PDFs). Original bytes are preserved. The current M7B mapping below supersedes the earlier two-photo interaction and placeholder-only Other Projects collection.

## Current M7B mapping

Exact dimensions, byte sizes, source hashes, crops and opaque mask coordinates are recorded in **`scripts/fixtures/m7b-assets.json`** (repository verification data, not a browser dependency). M7B adds **20 WebPs**: eight portrait files, six award files and six project covers. No package or React island was added.

### About: four authentic photographs

| Original in `file-saya/Fotoaboutme/` | Stored pixels / orientation | Upright pixels | Full preview under `public/images/about/` |
| --- | --- | --- | --- |
| `1.JPG` | 5184 × 3456, EXIF 6 | 3456 × 5184 | `about-photo-01.webp`, 1400 × 2100 |
| `2.JPG` | 2592 × 1728, EXIF 8 | 1728 × 2592 | `about-photo-02.webp`, 1400 × 2100 |
| `3.jpeg` | 3024 × 4032, upright | 3024 × 4032 | `about-photo-03.webp`, 1400 × 1867 |
| `4.jpg` | 853 × 1280, upright | 853 × 1280 | `about-photo-04.webp`, 853 × 1280 |

Photo 01 is the default front-facing portrait. Each has a separate **`-480.webp`**, **480 × 640 (3:4)** frame thumbnail. Upright-source crops: photo 01 `(400,1050,2640,3520)`, photo 02 `(70,400,1500,2000)`, photo 03 the complete image, photo 04 `(7,120,840,1120)`. Prepared crops fill the unchanged frame with centered object positioning; the lightbox shows the complete, uncropped photograph. Installed Sharp corrected orientation, downsampled only, stripped EXIF/GPS/ICC/XMP, and encoded full images at quality **86** and thumbnails at **84**. No sharpening, face alteration or generation. Photo 04 is the lowest-resolution source and has limited detail for very large screens; it was not enlarged. The four thumbnails total approximately **162 KB**; full previews range from **87–547 KB** and load on demand.

References, dimensions, authentic `isDemo: false` status and descriptions live in **`src/data/profile.ts`**. Replace the full/thumbnail pair and update that record together. The old 300px M7A portraits and archived stock photos remain intact but are inactive.

The approved About copy/layout/reveal are unchanged. One portrait rotates every **3000ms**, with a **500ms** crossfade over an opaque previous layer. Fine hover opens a bounded four-card fan using **450ms** transforms; selecting any card opens the shared lightbox. Touch opens a 2×2 selector inside the frame; keyboard activation accesses the same four choices. Close photos, Escape, outside press and focus departure dismiss it. No persistent switch button, arrows or pagination dots. Autoplay pauses during hover, selector/modal display, hidden tabs and insufficient intersection (15%); resumption uses a fresh interval. One timeout, prepared thumbnails and lifecycle cleanup prevent duplicate work; no permanent animation loop. Reduced motion disables autoplay/transitions and retains manual selection. Without JavaScript the primary remains a normal image link. One valid photo has no selector controls; an empty/failed set has an honest placeholder.

### Other Projects: authentic source mapping

| Record | Cover under `public/images/other-projects/` | Source / limitation |
| --- | --- | --- |
| Bitcoin as a Medium of Exchange: Islamic Perspectives | `bitcoin-publication.webp`, 1005 × 370 | Actual PDF title/author header, cropped from a 1273px page-one render; no abstract, email, invented cover or SINTA claim. |
| Karblox × BANOVA | `karblox-banova.webp`, 582 × 185 | Complete supplied `file-saya/Banova.png`. |
| Financial Technology Podcast | `fintech-podcast.webp`, 480 × 360 | Actual YouTube thumbnail of `fvbErOrfH_4`, including original letterboxing. |
| SmartSphere | `smartsphere.webp`, 438 × 152 | Complete supplied `file-saya/Smartsphere.png`. |
| Tembello — Entrepreneurship Project | `tembello.webp`, 418 × 163 | Complete supplied `file-saya/Tembello.png`, with private telephone number irreversibly masked. |
| Personal Website Projects | `personal-website-projects.webp`, 416 × 175 | Complete supplied `file-saya/PErsonal website project.png`. |

Covers use lossless WebP. Small collages are not enlarged or reconstructed; provide larger original exports for readable small text. All previously missing screenshots were found on the owner's requested second inventory; none of these six records currently needs an image placeholder. Content, optional galleries, public links, publication metadata and separate link-verification status live in **`src/data/projects.ts`**.

The official [Sosio e-Kons article](https://journal.lppmunindra.ac.id/index.php/sosio_ekons/article/view/21707), its PDF and the [Tegaar GitHub profile](https://github.com/Tegaar) were reachable. The article confirms DOI **10.30998/sosioekons.v16i1.21707**; its redirect was not separately verified. Authors: Tegar Ardiyansyah, Izak Saputra, Tembang Kinanti, Kaela Alifta Rahmanda and Asyari Hasan, 2024. The PDF prints **CC BY 4.0**, while the landing page lists **CC BY-NC 4.0**; retain both source records and attribution. The local derivative is a crop of the actual header.

YouTube oEmbed and thumbnail requests returned HTTP 200: **Saatnya Gen Z Pegang Kendali Finansial! | FINVEST#1**, author **Muhammad Arkaan Satria Utama**. Its thumbnail identifies/links the owner-supplied collaborative video; no general reuse license or channel ownership is asserted. Instagram project/production URLs remain owner-supplied and were not independently verified. Editor, permission-unknown Drive and old website-demo URLs are excluded from public CTAs/browser bundles. Private references and the unimplemented writing/shop/design backlog live only in ignored **`file-saya/M7B-reference-notes.md`**.

Podcast: no iframe, remote thumbnail or YouTube API loads before Play. Explicit playback creates one `youtube-nocookie.com` iframe with `start=0&end=25`, loading the official IFrame API once for readiness, completion and errors. Close, hidden tabs and page exit stop playback. A bounded timeout/embed failure restores the authentic cover and **Watch Full Video** link; autoplay blocking keeps native controls usable. Implementation references: official [parameters](https://developers.google.com/youtube/player_parameters) and [IFrame API](https://developers.google.com/youtube/iframe_api_reference). Desktop Chrome showed the unavailable-preview fallback working; successful playback through 25 seconds still requires manual verification.

### Awards: separate public-safe copies

| Private original | Actual format / reviewed pages | Files under `public/images/awards/` | Accurate public record |
| --- | --- | --- | --- |
| `SKL Tegar Ardiyansyah.pdf` | One portrait scanned PDF, 595 × 842pt | `cum-laude-graduate.webp`, 1343 × 1900; `-720.webp`, 720 × 1019 | Cum Laude Graduate, UIN Syarif Hidayatullah Jakarta, 2026. Graduation confirmation, not a separate award certificate. |
| `KSE - Tegar Ardiyansyah.pdf` | One landscape PDF, 842.25 × 595.5pt | `kse-recognition.webp`, 1440 × 1019; `-720.webp`, 720 × 509 | RISTEK department staff recognition, Paguyuban KSE UIN Jakarta, 2024/2025; recorded year 2025. Owner expressly selected this recognition, not scholarship evidence. |
| `DUTA HUKUM & HAM (Tegar Ardiyansyah)_compressed.pdf` | Two scanned landscape pages, 842 × 595pt; page 1 displayed, assessment page 2 stays private | `west-java-human-rights.webp`, 1440 × 1018; `-720.webp`, 720 × 509 | West Java Law & Human Rights Ambassador for 2020, issued 16 August 2021 by the provincial Education Office. |

Poppler rendered complete relevant pages; Sharp created opaque, flattened privacy copies at quality **90**. No typography or evidence was redrawn. Masks remove document/credential numbers, SKL student number and birth details, institutional contact block, signatures/seal and signatory identifiers as recorded in the fixture. Titles, recipient, issuers and dates remain. All three copies and the Tembello mask were inspected as images; owner review is still required before production. No original PDF, assessment page, QR payload or recoverable text layer is published. Awards is the fourth development control; three compact 5:2 cover cards use three wide-desktop columns, two tablet columns and one mobile column.

### Shared image preview and QA

`ImagePreviewLink.astro`, one `ImageLightbox.astro` per `BaseLayout`, and delegated **`src/lib/image-preview.ts`** serve About, Education, homepage/detail financial screenshots, the thesis detail excerpt, all six Other Projects covers, five Courses, two Certifications and three Awards. Image preview links are separate from project/navigation controls; no nested buttons/links. Skill tags remain non-interactive. Native links open images without enhancement. The dialog supplies Close/Escape/backdrop dismissal, native modal focus containment, focus restoration, body scroll lock and exact saved position restoration. Images retain their aspect ratio; landscape documents fit the viewport and portrait documents can scroll inside the preview.

Desktop Chrome at **1366px window width** was inspected in dark and light themes: About/fan remained inside its column, selected-photo preview and Escape returned to the same position, Awards showed three columns, SKL scrolled in the modal with opaque masks, and the podcast fallback restored its cover. The browser adapter was unavailable; native Chrome was recovered from a minimized window. The owner then stopped Computer Use with physical Escape; no further UI actions were performed. Phone/touch, reduced-motion/no-JS rendering, native focus cycling, measured viewport/CLS and real YouTube playback remain manual QA. Automated simulations do not certify those paints.

## M7A inventory and retained asset history

JPEG dimensions below are the actual source pixels. PDF dimensions are page sizes in points, not invented image resolution. Sources named approximately in the brief were matched to the real filenames below.

| Source in `file-saya/` | Actual type / dimensions | Use and optimized destination |
| --- | --- | --- |
| `aboutme1.jpg` | JPEG, 300 × 300, square | Archived M7A primary; `src/assets/images/about/about-portrait.webp`, 225 × 300 |
| `aboutme2.jpg` | JPEG, 300 × 300, square | Archived M7A secondary; `src/assets/images/about/about-portrait-hover.webp`, 225 × 300 |
| `education.jpg` | JPEG, 3000 × 2400, 5:4 landscape | `src/assets/images/education/education-photo.webp`, 1600 × 1000 |
| `projectgarudafood.jpg` | JPEG, 300 × 300, square | `public/images/projects/garudafood-cover.webp`, 300 × 300; shared by homepage/detail |
| `projectestikatata tiara.jpg` | JPEG, 300 × 300, square | `public/images/projects/estika-cover.webp`, 300 × 300; shared by homepage/detail |
| `skripsi.jpg` | JPEG, 300 × 300, square | `public/images/research/research-preview.webp`, 300 × 300; research detail only |
| `sertif mappi.jpg` | JPEG, 1592 × 1139, landscape | `public/images/certifications/mappi-pdp1.webp`, 1440 × 1030 |
| `sertif fintech.jpg` | JPEG, 1754 × 1241, landscape | `public/images/certifications/afsi-fintech.webp`, 1440 × 1019 |
| `Excel Intermediate.pdf` | PDF, 1 landscape page, 720 × 405.07 pt | MySkill Microsoft Excel Intermediate specialization, 9 September 2026; `public/images/courses/excel-intermediate.webp`, 1440 × 810 |
| `Corporate Finance - Tegar Ardiyansyah.pdf` | PDF, 1 landscape page, 720 × 405.07 pt | MySkill Corporate Finance specialization, 26 August 2026; `public/images/courses/corporate-finance.webp`, 1440 × 810 |
| `Excel Akutansi - Tegar Ardiyansyah.pdf` | PDF, 2 landscape pages, 841.92 × 594.96 pt | YEC Microsoft Excel untuk Laporan Keuangan Akuntansi completion, 1 September 2026; page **2** → `public/images/courses/excel-for-accounting.webp`, 1440 × 1014 |
| `Cost Of Capaital Tegar.pdf` | PDF, 1 landscape page, 720 × 405.07 pt | MySkill Cost of Capital course completion within Corporate Finance, 26 August 2026; `public/images/courses/cost-of-capital.webp`, 1440 × 810 |
| `FINANCIAL STATEMENT - Tegar Ardiyansyah.pdf` | PDF, 1 landscape page, 720 × 405.07 pt | MySkill Analysis of Financial Statement course completion within Corporate Finance, 26 August 2026; `public/images/courses/analysis-of-financial-statement.webp`, 1440 × 810 |
| `pc1.jpg` | JPEG, 300 × 300, square | Unused alternate portrait; keep private, no extra gallery |
| `pc2.jpg` | JPEG, 300 × 300, square | Unused alternate portrait; keep private |
| `pc3.jpg` | JPEG, 300 × 300, square | Unused alternate portrait; keep private |
| `p3.jpg` | JPEG, 300 × 300, square | Unused alternate portrait; keep private |
| `h3.jpg` | JPEG, 300 × 300, square | Unassigned activity/location collage; keep private; no Experience gallery |
| `h5.jpg` | JPEG, 300 × 300, square | Unassigned spreadsheet screenshot, potentially private work data; not used |
| `h6.jpg` | JPEG, 300 × 300, square | Unassigned organization/activity collage; keep private; no Experience gallery |
| `icon.jpg` | JPEG, 32 × 32, square | Too small for section imagery; favicon/identity redesign is out of scope |

All five PDFs are completion/specialization evidence, not merely course notes. The owner explicitly selected **five Courses cards**, including the two Corporate Finance modules. They are not five independent professional licenses. MAPPI remains basic property-valuation training; the AFSI image identifies Basic Level competency certification. Existing public training descriptions/2025 years remain accurate and unchanged. No credential ID, QR payload, signature or new professional claim is transcribed into site data.

## Processing and limitations

- Archived M7A portraits: **225 × 300 (3:4)** crops from the 300px originals, primary at x=37 and secondary at x=75, y=0. Bytes are retained; current About uses the higher-resolution four-photo M7B set. `aboutProfile.portrait.isDemo` remains **false**.
- Education: crop original x=0/y=0/3000×1875, retaining both faces, headwear and the diploma folder; resize to **1600 × 1000px (16:10)** WebP. The existing section/frame proportions remain; **contain** avoids another browser crop of the people. Academic copy/claims are unchanged. This owner-supplied photo has no invented photographer credit or Wikimedia license. Archived campus licensing remains in `src/assets/images/education/README.md`.
- Main screenshots and thesis excerpt: **lossless WebP**, no crop, no enlargement and no redrawn chart/text. The supplied 300px sources cannot support genuinely readable full-size spreadsheets; higher-resolution originals remain a visual-quality input. Homepage project frames retain 16:10 with **contain**. The same file is reused on each detail page rather than creating a fake larger detail export. Research remains a compact text card on the homepage; only its existing detail page gains the supplied thesis excerpt, with no extracted findings or journal-publication claim.
- PDFs: selected pages rendered locally to 1800px width, then resized to 1440px WebP. Excel Accounting uses page 2 (duplicate certificate without page 1's QR), with only its captured scrollbar/bottom edge removed (1775×1250 crop from the 1800px render). Titles, recipient, issuer and completion text remain. MySkill pages keep their full page composition.
- All seven course/certification previews have a **`-720.webp`** responsive copy; `srcSet` and dimensions live in `src/data/professional-development.ts`. M7A generated **20 WebPs**, retained unchanged. Its encoding used Sharp quality 90; current Astro processing generates Education variants. EXIF/GPS/ICC/XMP metadata is omitted. No sharpening, saturation or generative editing.
- Existing card dimensions, compact **5:2** certification cover slots, **16:10** course/project slots, rounded borders, lazy loading, hover/reveal and themes remain. M7B extends the same tab controller to four controls. Documents keep their own aspect ratios without stretching/cropping. Five Courses retain the four-column desktop/two-column tablet/one-column mobile grid.

## Privacy copies — review before production

Only redacted, flattened raster copies are integrated. The original documents are untouched and stay outside public assets. Opaque blocks remove information; hiding with CSS/HTML is not used.

- MAPPI: participant/member identifier, certificate number, QR code and signatory/signature regions removed. The institution, recipient, training title and dates remain.
- AFSI: certificate-number row and handwritten signature removed; issuer, recipient, Basic Level completion and date remain.
- MySkill (four PDFs): certificate identifiers and handwritten signature areas removed; titles, recipient, issuer appearance and dates remain.
- YEC: page 2 selected without the QR, then certificate-number and signature/seal regions removed. No provider contact page or original PDF is exposed.

The photo and document derivatives have been visually inspected as files. The owner must still review the redaction appearance, graduation-photo disclosure and actual card legibility before production. Private originals/certificate metadata are not automatically cleared for publication. Do not replace a redacted file with an unreviewed original.

## Change image references

- About: full/thumbnail URLs, dimensions and alt text in **`src/data/profile.ts`**. Replace reviewed pairs in `public/images/about/`, keeping a 3:4 thumbnail and complete full preview. Up to four distinct photos are supported; one valid photo has no selector controls.
- Education: import and `education.photo` in **`src/data/education.ts`**. Keep source/permission notes and both subjects in the crop.
- Projects: shared `authenticProjectPreviews` / **`preview.src`** and **`detailPreview`** in **`src/data/projects.ts`**; **`authentic-screenshot`** describes supplied pixels, not verification of every displayed financial number. Prefer future real exports around **1600 × 1000px** or larger, retaining complete information. Update source/alt/dimensions together.
- Research: `selectedWork.research.preview` in the same module; optional and displayed only on the detail page.
- Courses/certifications/awards: records plus `documentImage()` in **`src/data/professional-development.ts`**. Update both responsive files and actual dimensions. Keep `status: 'authentic'` only for reviewed documents; future illustrations retain the visible **Illustrative cover** indicator. No `url` is provided for private originals.

Old SVG learning/project covers and old stock/campus images are retained for history, with no active references from replaced cards. Original Pexels/CC BY-SA source/license records remain beside those archived photos. No asset was deleted or untracked. `/file-saya/` is ignored; this does not remove an already tracked original, so verify GitHub Desktop's file list before any future publication.

## Unrelated placeholders and remaining release work

Other Projects now uses six approved M7B records and is no longer a placeholder-only noindex collection. Archived `project-slot-01.svg` through `project-slot-06.svg`, **1200 × 750px**, are retained without active references. Never use activity photos to fill Experience.

M8C replaces the six financial finding placeholders using the original workbooks and completes the research case study using the original 123-page undergraduate thesis. The existing safe regression excerpt matches its Table 4.9; no administrative page or private thesis PDF is published. Public full-project URLs are still unavailable: both **`fileUrl`** fields are **`null`**, and no misleading full-project action is rendered. Evidence locations, source discrepancies, read-only checks and publication limits are recorded in **[`financial-case-studies.md`](./financial-case-studies.md)**. Actual Contact/CV destinations remain shared; external access, document privacy, economic freshness and high-resolution analysis exports remain release checks. No economic-data automation is included.

Verify with `npm.cmd run check`, `npm.cmd run build` and all `scripts/verify-*.mjs`, including M7B assets, portraits, image preview and video preview. Review `/#about`, `/#education`, `/#projects`, `/#skills`, `/projects/other` and the three detail routes in both themes. Keep automated simulations, HTTP checks, observed browser results and remaining manual checks separate.
