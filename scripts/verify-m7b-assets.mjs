import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { createHash } from 'node:crypto';
import sharp from 'sharp';
import { loadModule } from './helpers/browser-harness.mjs';

const { assets } = JSON.parse(readFileSync('scripts/fixtures/m7b-assets.json', 'utf8'));
const { professionalDevelopment: development } = loadModule('src/data/professional-development.ts');
const { otherProjects } = loadModule('src/data/projects.ts');
const html = readFileSync('dist/index.html', 'utf8');
let checks = 0;
async function check(name, run) { await run(); checks++; console.log(`PASS ${name}`); }
await check('all 20 new assets decode with exact dimensions, bounded sizes and no source metadata', async () => {
  assert.equal(assets.length, 20); assert.equal(new Set(assets.map((asset) => asset.path)).size, 20);
  for (const asset of assets) {
    const buffer = readFileSync(asset.path); const meta = await sharp(buffer).metadata();
    assert.equal(meta.format, 'webp', asset.path); assert.equal(meta.width, asset.width); assert.equal(meta.height, asset.height);
    assert.equal(meta.exif, undefined); assert.equal(meta.xmp, undefined); assert.equal(meta.icc, undefined); assert.equal(meta.orientation, undefined);
    assert.equal(buffer.length, asset.bytes); assert.ok(buffer.length < 600_000, asset.path); await sharp(buffer).raw().toBuffer();
  }
});
await check('four distinct portrait thumbnails and full images are centralized and reserved without carousel navigation', () => {
  const about = html.match(/<section\b[^>]*id="about"[\s\S]*?<\/section>/)?.[0]; assert.ok(about);
  assert.equal((about.match(/data-portrait-layer(?:\s|>)/g) ?? []).length, 4); assert.equal((about.match(/data-portrait-state="current"/g) ?? []).length, 1);
  for (const number of ['01','02','03','04']) {
    assert.match(about, new RegExp(`data-preview-src="/images/about/about-photo-${number}\\.webp"`));
    assert.match(about, new RegExp(`src="/images/about/about-photo-${number}-480\\.webp"`));
  }
  assert.equal((about.match(/width="480" height="640"/g) ?? []).length, 4);
  assert.doesNotMatch(about, /DEMO PHOTO|photo-switch|pagination|carousel-arrow|aria-live/);
  const controller = readFileSync('src/lib/portrait-interactions.ts', 'utf8'); assert.doesNotMatch(controller, /requestAnimationFrame|setInterval|fetch\(/);
});

for (const name of ['cum-laude-graduate', 'kse-recognition', 'west-java-human-rights', 'tembello']) {
  await check(`${name}: every recorded private region is opaque in every public size`, async () => {
    const records = assets.filter((asset) => asset.path.match(new RegExp(`/${name}(?:-720)?\\.webp$`)));
    assert.ok(records.length > 0);
    for (const asset of records) {
      const scale = asset.width / (asset.renderWidth ?? asset.width);
      for (const [left, top, width, height] of asset.masks) {
        const inset = Math.min(5, Math.floor(Math.min(width, height) * scale / 4));
        const cropped = await sharp(asset.path).extract({ left: Math.ceil(left * scale) + inset, top: Math.ceil(top * scale) + inset,
          width: Math.floor(width * scale) - inset * 2, height: Math.floor(height * scale) - inset * 2 }).png().toBuffer();
        const stats = await sharp(cropped).stats(); const expected = name === 'tembello' ? [32,39,42] : [226,230,236];
        stats.channels.slice(0,3).forEach((channel, index) => { assert.ok(channel.stdev < 4, asset.path); assert.ok(Math.abs(channel.mean - expected[index]) < 5, asset.path); });
      }
    }
  });
}
await check('Awards uses accurate document categories, issuers and years without a scholarship claim', () => {
  assert.deepEqual(Array.from(development.awards, ({ id, issuer, year }) => [id, issuer, year]), [
    ['cum-laude-graduate', 'UIN Syarif Hidayatullah Jakarta', 2026],
    ['kse-ristek-recognition', 'Paguyuban KSE UIN Jakarta', 2025],
    ['west-java-law-human-rights', 'West Java Provincial Education Office', 2020],
  ]);
  assert.match(development.awards[0].description, /Graduation confirmation letter; not an award certificate/);
  assert.match(development.awards[1].description, /RISTEK.*2024\/2025/); assert.doesNotMatch(JSON.stringify(development.awards[1]), /scholarship|foundation|yayasan/i);
  assert.match(development.awards[2].description, /2020.*2021/);
  assert.match(html, /data-development-tab="awards"/); assert.equal((html.match(/data-preview-kind="document"/g) ?? []).length, 10);
});
await check('six projects use actual local imagery with truthful link verification metadata', () => {
  assert.equal(otherProjects.items.length, 6);
  assert.equal(otherProjects.items[0].verification.content, 'publication-verified');
  assert.equal(otherProjects.items[1].link, undefined); assert.equal(otherProjects.items[2].videoId, 'fvbErOrfH_4');
  for (const index of [3,4]) assert.equal(otherProjects.items[index].link.verification.status, 'owner-supplied');
  for (const index of [0,2,5]) assert.equal(otherProjects.items[index].link.verification.status, 'reachable');
  for (const item of otherProjects.items) assert.ok(existsSync(`public${item.preview.src}`));
});
function walk(path) { return readdirSync(path, { withFileTypes: true }).flatMap((entry) => entry.isDirectory() ? walk(`${path}/${entry.name}`) : [`${path}/${entry.name}`]); }
await check('no original award PDF, private folder, Canva editor or permission-unknown Drive destination is published', () => {
  for (const file of [...walk('public'), ...walk('dist')]) {
    assert.doesNotMatch(file, /(?:^|\/)file-saya\/|(?:SKL Tegar|KSE - Tegar|DUTA HUKUM).*\.pdf$/i);
    if (!/\.(?:html|js|json)$/.test(file)) continue;
    const content = readFileSync(file, 'utf8');
    assert.doesNotMatch(content, /canva\.com\/design\/[^"\s]+\/edit|drive\.google\.com\/drive\/folders|tegaar\.github\.io\/(?:bantu|landingpage)/i);
    assert.doesNotMatch(content, /(?:src|href)="[^"]*(?:file-saya\/|\.pdf")/i);
  }
});

const originals = [...new Map(assets.filter((asset) => asset.sourceSha256).map((asset) => [asset.source, asset.sourceSha256]))];
if (originals.every(([source]) => existsSync(source))) {
  await check('all eleven relevant private originals remain byte-for-byte unchanged', () => {
    assert.equal(originals.length, 11);
    for (const [source, hash] of originals) assert.equal(createHash('sha256').update(readFileSync(source)).digest('hex'), hash, source);
  });
  await check('full portraits exactly match orientation correction, downsampling and WebP encoding without retouching', async () => {
    for (const asset of assets.filter((item) => /about-photo-0[1-4]\.webp$/.test(item.path))) {
      const upright = await sharp(asset.source).rotate().toBuffer();
      const expected = await sharp(upright).resize({ width: 1400, withoutEnlargement: true }).webp({ quality: 86 }).toBuffer();
      assert.ok(expected.equals(readFileSync(asset.path)), asset.path);
    }
  });
  await check('portrait crops match recorded source regions and preserve native facial appearance', async () => {
    for (const asset of assets.filter((item) => /about-photo-0[1-4]-480\.webp$/.test(item.path))) {
      const upright = await sharp(asset.source).rotate().toBuffer(); let pipeline = sharp(upright);
      if (typeof asset.crop === 'object') pipeline = pipeline.extract(asset.crop);
      const expected = await pipeline.resize(480, 640, { fit: 'cover', withoutEnlargement: true }).webp({ quality: 84 }).toBuffer();
      assert.ok(expected.equals(readFileSync(asset.path)), asset.path);
    }
  });
  await check('all four supplied project collages preserve decoded pixels except the explicit phone redaction', async () => {
    for (const asset of assets.filter((item) => item.source?.endsWith('.png'))) {
      let pipeline = sharp(asset.source);
      if (asset.masks.length) {
        const layers = await Promise.all(asset.masks.map(async ([left, top, width, height]) => ({ left, top, input: await sharp({ create: { width, height, channels: 3, background: '#20272a' } }).png().toBuffer() })));
        pipeline = pipeline.composite(layers);
      }
      const expected = await pipeline.removeAlpha().raw().toBuffer(); const actual = await sharp(asset.path).removeAlpha().raw().toBuffer(); assert.ok(expected.equals(actual), asset.path);
    }
  });
} else console.log('SKIP optional source-byte/pixel comparisons: private file-saya/ is absent; public asset/privacy checks still run.');
console.log(`${checks} M7B asset/content checks passed. Privacy masks were also inspected as images; owner approval and browser presentation remain pending.`);
