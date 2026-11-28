import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const root = new URL('../', import.meta.url);
const file = (path) => new URL(path, root);
const read = (path) => readFileSync(file(path), 'utf8');
const html = read('dist/index.html');
let checks = 0;
async function check(name, run) { await run(); checks++; console.log(`PASS ${name}`); }

const assets = [
  ['src/assets/images/about/about-portrait.webp', 225, 300],
  ['src/assets/images/about/about-portrait-hover.webp', 225, 300],
  ['src/assets/images/education/education-photo.webp', 1600, 1000],
  ['public/images/projects/garudafood-cover.webp', 300, 300],
  ['public/images/projects/estika-cover.webp', 300, 300],
  ['public/images/research/research-preview.webp', 300, 300],
];
const documents = [
  { folder: 'certifications', name: 'mappi-pdp1', width: 1592, height: 1030, smallHeight: 515,
    masks: [[1320, 80, 125, 120], [610, 369, 445, 40], [620, 505, 435, 36], [100, 825, 615, 220], [940, 825, 560, 220]] },
  { folder: 'certifications', name: 'afsi-fintech', width: 1754, height: 1019, smallHeight: 509,
    masks: [[780, 850, 215, 245], [40, 1144, 535, 40]] },
  ...['excel-intermediate', 'corporate-finance', 'cost-of-capital', 'analysis-of-financial-statement'].map((name) => ({
    folder: 'courses', name, width: 1800, height: 810, smallHeight: 405,
    masks: [[245, 735, 310, 155], [1040, 932, 465, 42]],
  })),
  { folder: 'courses', name: 'excel-for-accounting', width: 1775, height: 1014, smallHeight: 507,
    masks: [[300, 880, 195, 40], [755, 742, 275, 185]] },
];
for (const doc of documents) {
  assets.push([`public/images/${doc.folder}/${doc.name}.webp`, 1440, doc.height]);
  assets.push([`public/images/${doc.folder}/${doc.name}-720.webp`, 720, doc.smallHeight]);
}

await check('all 20 reviewed derivatives decode as actual WebP with correct dimensions and no embedded source metadata', async () => {
  assert.equal(assets.length, 20);
  for (const [path, width, height] of assets) {
    const buffer = readFileSync(file(path));
    assert.equal(buffer.toString('ascii', 0, 4), 'RIFF'); assert.equal(buffer.toString('ascii', 8, 12), 'WEBP');
    const metadata = await sharp(buffer).metadata();
    assert.equal(metadata.format, 'webp', path); assert.equal(metadata.width, width, path); assert.equal(metadata.height, height, path);
    assert.equal(metadata.exif, undefined, path); assert.equal(metadata.xmp, undefined, path); assert.equal(metadata.icc, undefined, path);
    assert.ok(buffer.length < 300_000, `${path} stays a bounded web derivative`);
    await sharp(buffer).raw().toBuffer(); // Decode the pixels, not only a magic header.
  }
});

for (const doc of documents) {
  await check(`${doc.name}: sensitive regions are irreversibly opaque in both responsive raster versions`, async () => {
    for (const width of [720, 1440]) {
      const path = `public/images/${doc.folder}/${doc.name}${width === 720 ? '-720' : ''}.webp`;
      const scale = width / doc.width;
      for (const [x, y, w, h] of doc.masks) {
        // Inspect the mask interior, clear of resize/compression edge blending.
        const inset = Math.min(5, Math.floor(Math.min(w, h) * scale / 4));
        const rect = { left: Math.ceil(x * scale) + inset, top: Math.ceil(y * scale) + inset,
          width: Math.floor(w * scale) - inset * 2, height: Math.floor(h * scale) - inset * 2 };
        // stats() reads its input pixels; materialize the extraction first.
        const region = await sharp(fileURLToPath(file(path))).extract(rect).png().toBuffer();
        const stats = await sharp(region).stats();
        stats.channels.slice(0, 3).forEach((channel, index) => {
          assert.ok(channel.stdev < 4, `${path}: redaction is an opaque uniform fill`);
          assert.ok(Math.abs(channel.mean - [226, 230, 236][index]) < 5, `${path}: expected redaction colour`);
        });
      }
    }
  });
}

await check('four higher-resolution authentic portraits replace small M7A imports within the unchanged frame', () => {
  const profile = read('src/data/profile.ts');
  assert.match(profile, /\/images\/about\/about-photo-01.webp/);
  assert.match(profile, /\/images\/about\/about-photo-04.webp/);
  assert.doesNotMatch(profile, /portrait-primary.webp|portrait-secondary.webp|Demo stock portrait/);
  const about = html.match(/<section\b[^>]*id="about"[\s\S]*?<\/section>/)?.[0]; assert.ok(about);
  assert.match(about, /data-portrait-demo="false"/);
  assert.equal((about.match(/<img\b/g) ?? []).length, 4);
  for (const [, tag] of about.matchAll(/(<img\b[^>]*>)/g)) {
    assert.match(tag, /width="480" height="640"/);
    assert.match(tag, /loading="lazy"/); assert.match(tag, /about-photo-0[1-4]-480.webp/);
  }
  const portrait = read('src/components/ui/EditorialPortrait.astro');
  assert.match(portrait, /opacity 500ms/); assert.match(portrait, /aspect-ratio: 3 \/ 4/);
  assert.doesNotMatch(about, /data-portrait-switch|pagination|carousel-arrow/);
});

await check('the owner graduation photograph uses complete-face containment and reserved responsive dimensions', () => {
  const education = html.match(/<section\b[^>]*id="education"[\s\S]*?<\/section>/)?.[0]; assert.ok(education);
  assert.match(education, /data-education-photo-demo="false"/);
  const tag = education.match(/<img\b[^>]*class="campus-image"[^>]*>/)?.[0]; assert.ok(tag);
  assert.match(tag, /education-photo/); assert.match(tag, /width="1600" height="1000"/);
  assert.match(tag, /1040w/); assert.match(tag, /loading="lazy"/);
  assert.doesNotMatch(education, /uin-jakarta-campus|Wikimedia|Nida ilmi/);
  assert.match(read('src/components/sections/Education.astro'), /object-fit: contain; object-position: center/);
});

await check('small original project screenshots are shared intact by homepage/details and research stays detail-only', () => {
  for (const [slug, name] of [['garudafood', 'garudafood'], ['estika-tata-tiara', 'estika']]) {
    const src = `/images/projects/${name}-cover.webp`;
    assert.ok(html.includes(`src="${src}"`));
    assert.ok(read(`dist/projects/${slug}/index.html`).includes(`src="${src}"`));
  }
  assert.ok(!html.includes('/images/research/research-preview.webp'));
  const research = read('dist/research/firm-value-esg/index.html');
  assert.match(research, /src="\/images\/research\/research-preview.webp"/);
  assert.match(research, /undergraduate thesis excerpt/);
  assert.match(research, /not a journal publication/);
});

await check('five courses, two certificates and three awards use responsive images with no original PDF/download link', () => {
  const section = html.slice(html.indexOf('<section class="professional-development"'), html.indexOf('<section class="contact"'));
  assert.equal((section.match(/data-image-status="authentic"/g) ?? []).length, 10);
  assert.equal((section.match(/720w,[^"]+(?:1440|1343)w/g) ?? []).length, 10);
  assert.match(section, /course-grid has-four-courses/);
  assert.match(section, />Cost of Capital<\/h4>/); assert.match(section, />Analysis of Financial Statement<\/h4>/);
  assert.doesNotMatch(section, /Illustrative cover|\.svg"|\.pdf"|\sdownload[\s=>]/);
  const component = read('src/components/ui/DevelopmentCard.astro');
  assert.match(component, /aspect-ratio: 5 \/ 2/); assert.match(component, /aspect-ratio: 16 \/ 10/);
  assert.match(component, /object-fit: contain/);
});

function walk(path) {
  return readdirSync(file(path), { withFileTypes: true }).flatMap((entry) => entry.isDirectory() ? walk(`${path}/${entry.name}`) : [`${path}/${entry.name}`]);
}
await check('private source folder is ignored and no source PDF/original photo is copied to public or dist', () => {
  assert.match(read('.gitignore'), /^\/file-saya\/$/m);
  for (const path of [...walk('public'), ...walk('dist')]) {
    assert.doesNotMatch(path, /(?:^|\/)file-saya\//i);
    assert.doesNotMatch(path, /(?:Corporate Finance - Tegar|Cost Of Capaital|Excel Akutansi|Excel Intermediate|FINANCIAL STATEMENT).*\.pdf$/i);
    assert.doesNotMatch(path, /\/(?:aboutme[12]|education|projectgarudafood|projectestikatata tiara|skripsi|sertif mappi|sertif fintech)\.jpg$/i);
  }
  assert.doesNotMatch(html, /(?:src|href)="[^"]*file-saya\//);
});

if (existsSync(file('file-saya'))) {
  await check('lossless project/research WebPs preserve all decoded source pixels with no cropping or fabricated data', async () => {
    for (const [source, output] of [
      ['projectgarudafood.jpg', 'projects/garudafood-cover.webp'],
      ['projectestikatata tiara.jpg', 'projects/estika-cover.webp'],
      ['skripsi.jpg', 'research/research-preview.webp'],
    ]) {
      const original = await sharp(fileURLToPath(file(`file-saya/${source}`))).rotate().raw().toBuffer();
      const derivative = await sharp(fileURLToPath(file(`public/images/${output}`))).raw().toBuffer();
      assert.ok(original.equals(derivative), source);
    }
  });
} else console.log('SKIP optional original-pixel comparison: private file-saya/ is absent; public asset checks still run.');

console.log(`${checks} authentic asset checks passed. Raster previews were inspected separately; browser layout/contrast/hover/overflow and owner privacy approval remain manual QA.`);
