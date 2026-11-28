# About portrait assets

## Active authentic portraits — M7B, 27 November 2026

The active set now comes from **`file-saya/Fotoaboutme/1.JPG`, `2.JPG`, `3.jpeg`, `4.jpg`**. Upright originals measure **3456 × 5184**, **1728 × 2592**, **3024 × 4032** and **853 × 1280px**. The first two require EXIF orientation correction (6 and 8). All four originals and their full compositions were individually inspected. Photo 01 remains the neutral-wall, front-facing default. No face alteration, artificial sharpening, generated detail or enlargement was used.

Public derivatives are **`public/images/about/about-photo-01.webp` through `about-photo-04.webp`** (full, uncropped previews), with **`-480.webp`** 480 × 640 frame crops. Full dimensions are 1400 × 2100, 1400 × 2100, 1400 × 1867 and 853 × 1280. Installed Sharp uses WebP quality 86 for full previews and 84 for thumbnails, with source metadata stripped. Full images load only when requested. Photo 04 has a genuine resolution limit on large displays. Source-to-crop decisions, byte sizes and hashes are recorded in **`scripts/fixtures/m7b-assets.json`** and **[`docs/image-assets.md`](../../../../docs/image-assets.md)**.

Central references, dimensions and accurate descriptions live in **`src/data/profile.ts`**; `isDemo` is **false**. The existing 3:4 layered frame, About copy, section proportions and reveal remain. M7B replaces the prior two-photo hover with 3-second automatic rotation / 500ms crossfade, a contained four-card desktop fan, touch/keyboard selection and the shared image lightbox. Interaction/modal/hidden/offscreen states pause the single timer. Reduced motion disables autoplay and transitions; no-JS keeps the primary visible. One valid photo has no inactive controls; empty/failed sets keep the honest placeholder.

**Archived authentic M7A files:** `about-portrait.webp` and `about-portrait-hover.webp`, native 225 × 300 crops from `aboutme1.jpg` and `aboutme2.jpg` (300 × 300). Their original crop origins were (37,0) and (75,0), quality 90. They are retained unchanged but no longer imported.

The following stock files are **archived, unused demos**, not photographs of Tegar. They remain intact so their source/license records are not lost. Do not restore them with an authentic owner description or disabled demo flag.

## Sources and license

Downloaded and checked on **17 November 2026**. Photographer: **Wasin Pirom**, via Pexels.

| Local file | Original source page | Original download |
| --- | --- | --- |
| `portrait-primary.webp` | [Professional Portrait of a Businessman in Suit](https://www.pexels.com/photo/professional-portrait-of-a-businessman-in-suit-31880922/) | [Pexels image 31880922](https://images.pexels.com/photos/31880922/pexels-photo-31880922.jpeg?cs=srgb&dl=pexels-wasinpirom-31880922.jpg&fm=jpg) |
| `portrait-secondary.webp` | [Professional Portrait of Businessman in Suit](https://www.pexels.com/photo/professional-portrait-of-businessman-in-suit-31598643/) | [Pexels image 31598643](https://images.pexels.com/photos/31598643/pexels-photo-31598643.jpeg?cs=srgb&dl=pexels-wasinpirom-31598643.jpg&fm=jpg) |

Both original pages link to the [Pexels License](https://www.pexels.com/license/). It permits free download, modification and website use; attribution is optional. Restrictions include implied endorsement, offensive depiction of identifiable people, resale of unmodified copies, stock-platform redistribution and trademark use. These local copies are internally classified as demos with accessible stock/non-owner descriptions, not owner portraits or endorsements. No claim is made that the model is a finance professional or affiliated with this portfolio.

The originals measured 3312×4968 and 4512×6768. The local derivatives were orientation-corrected and cropped/resized to **900×1200 (3:4)** with the already installed Sharp service, then encoded as WebP at quality 82. File sizes: **64,748 bytes** and **23,930 bytes**. The original downloads were kept outside the source tree in the temporary download location; the web page only uses optimized local assets.

## Future replacement

1. Prefer authentic high-resolution originals. Preserve a complete, uncropped preview and prepare a separate **3:4** frame crop without altering the face.
2. Replace the corresponding `public/images/about/about-photo-0N.webp` / `about-photo-0N-480.webp` pair and update `src/data/profile.ts` with actual dimensions and descriptions. Do not delete originals or archived assets.
3. Update accurate descriptions and source/permission notes; keep `isDemo: false` only for authentic reviewed photos.
4. One valid photo works without selector controls; up to four distinct photos preserve supplied order. An empty array retains the honest placeholder. Do not add permanent switching arrows, buttons or dots.
5. Rebuild and review rotation, fan/leave, touch selection/dismissal, lightbox/scroll restoration, reduced motion, no-JS, both themes and layout stability before publishing. Desktop browser checks are partial; real-phone and motion/accessibility QA remain.

Image references/status remain centralized. `EditorialPortrait.astro` uses locally prepared WebP thumbnails, lazy loading and the fixed 3:4 frame without remote hotlinks or a photo-switch button.
