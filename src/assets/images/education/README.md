# Education images

## Active owner-supplied graduation photo — M7A, 27 November 2026

`education-photo.webp` comes from **`file-saya/education.jpg`** (3000×2400). The photographer is not identified; this is an owner-supplied asset, not a Wikimedia work. A top-aligned 3000×1875 crop retains both faces/headwear and the diploma folder, removes the lower decorative event banner, and is downsampled to **1600×1000 (16:10)** WebP at quality 90, with metadata removed. The original is unchanged and remains private.

The single import/alt/source/modification record is in `src/data/education.ts`. Existing section/frame dimensions, rounded corners, hover/reveal and academic information remain; `object-fit: contain` prevents a second crop of the subjects. Astro generates local responsive variants. Review the personal photo's disclosure, framing and actual rendering before production; no attribution to an unknown photographer is invented. Complete inventory: [`docs/image-assets.md`](../../../../docs/image-assets.md).

## Archived campus photograph — no longer referenced

`uin-jakarta-campus.webp` is retained unchanged. Its license/source record below applies exclusively to that historical asset, not to the new owner photo. Do not publish it without the required attribution.

## Source and license

- Work: **Kampus uin jakarta.jpg**, photographed **6 May 2019**.
- Creator: **[Nida ilmi](https://commons.wikimedia.org/wiki/User:Nida_ilmi)**, own work.
- Source: [Wikimedia Commons file page](https://commons.wikimedia.org/wiki/File:Kampus_uin_jakarta.jpg).
- License: **[Creative Commons Attribution-ShareAlike 4.0 International](https://creativecommons.org/licenses/by-sa/4.0/)**, verified 18 November 2026 on the file page and the Creative Commons deed.
- The source identifies the campus as UIN Jakarta; it is a genuine campus context photograph, not the owner's photograph, graduation evidence, or an institutional endorsement. The owner explicitly requested this reusable UIN campus photograph for M4B. `isDemo: false` describes its authentic subject; it does not assert ownership by the portfolio owner.
- Original listed by Commons: 720 × 396 JPEG, 63,562 bytes: <https://upload.wikimedia.org/wikipedia/commons/7/76/Kampus_uin_jakarta.jpg>.
- The original endpoint returned HTTP 429. Successful download via Wikimedia's thumbnail service: <https://thumb.wikimedia.org/wikipedia/commons/thumb/7/76/Kampus_uin_jakarta.jpg/960px-Kampus_uin_jakarta.jpg> (960 × 528 rendition; no additional source detail).
- Local asset: `uin-jakarta-campus.webp`, **720 × 396**, **42,820 bytes**. Returned rendition resized back to the source's dimensions and converted to WebP, quality 88, with the already installed Sharp library. No AI alteration, compositing, fictional credentials or person replacement.
- Display: 16:10 frame with a CSS crop and restrained hover zoom. Astro generates responsive local WebPs. Both the local derivative and the generated/cropped image adaptations are available under **CC BY-SA 4.0**. This statement applies to the photograph, not unrelated site code.
- The owner requested removing the visible caption during M4B. M7A replaced the active image with the authentic graduation photograph; the old creator/source/license/download/modification records remain here, rather than incorrectly attaching the campus credit to the new image.
- This visual-preview choice does not waive the photograph's CC BY-SA attribution requirements. Before public publication, replace it with the owner's approved photograph as planned, or restore attribution appropriate to the licensed image. Internal records alone are not presented as clearance for attribution-free public reuse. No endorsement is implied.

## Replacement

1. Put an authentic approved UIN campus or personal graduation landscape photograph in this folder, using a predictable filename. Keep its source, creator, permissions/license and any modifications documented here.
2. Update the single image import and `education.photo` object in `src/data/education.ts`: image, descriptive alt text, source file and modification record. `Education.astro` reads image/alt/demo status directly; keep any third-party rights/source records beside the replacement asset rather than attaching obsolete credits.
3. Set `isDemo: true` for any future non-authentic demo; it shows a **DEMO PHOTO** indicator. Disable it only for an authentic approved replacement. Never describe an unrelated campus or stock graduate as UIN Jakarta or the owner.
4. Keep attribution required by the replacement's license. For an owner-supplied original, use an honest creator/source record and the actual approved licensing terms; do not reuse the Wikimedia author or CC claim.
5. Run `npm.cmd run check` and `npm.cmd run build`. Review the crop/alt, caption-free spacing and any attribution required for publication in both themes and phone/desktop layouts. Astro reserves dimensions; the frame preserves its aspect ratio while loading.

M7A has replaced the active campus image. The archived 720px campus source and its CC BY-SA obligations are preserved solely for history; they do not apply to `education-photo.webp`.
