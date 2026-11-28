import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { browserHarness, loadModule, flush } from './helpers/browser-harness.mjs';

let checks = 0;
async function check(name, run) { await run(); checks++; console.log(`PASS ${name}`); }
function session({ id = 'fvbErOrfH_4', readyAPI = true } = {}) {
  const h = browserHarness(); const root = new h.Element('div', { videoPreview: '', videoId: id, videoTitle: 'Financial Technology Podcast' });
  const play = new h.Element('button', { videoPlay: '' }); play.hidden = true;
  const stop = new h.Element('button', { videoStop: '' }); stop.hidden = true;
  const container = new h.Element('div', { videoPlayer: '' }); container.hidden = true;
  const status = new h.Element('p', { videoStatus: '' }); status.hidden = true;
  root.append(play, stop, container, status); h.document.body.append(root);
  const players = [];
  class Player { constructor(iframe, { events }) { this.iframe = iframe; this.events = events; this.destroyed = false; players.push(this); } destroy() { this.destroyed = true; } }
  if (readyAPI) h.window.YT = { Player };
  const { initializeVideoPreviews: init } = loadModule('src/lib/video-preview.ts', h.globals); init();
  return { ...h, root, play, stop, container, status, players, Player, init, async start() { play.bubble('click'); await flush(); } };
}
await check('no iframe, third-party script or request timer exists before explicit Play', () => {
  const s = session({ readyAPI: false }); assert.equal(s.container.children.length, 0); assert.equal(s.document.head.children.length, 0); assert.equal(s.clock.count(), 0); assert.equal(s.play.hidden, false);
});
await check('Play builds one privacy-enhanced iframe with an approximately 25-second preview', async () => {
  const s = session(); await s.start(); const frame = s.container.children[0]; const url = new URL(frame.src);
  assert.equal(url.origin, 'https://www.youtube-nocookie.com'); assert.equal(url.pathname, '/embed/fvbErOrfH_4');
  assert.equal(url.searchParams.get('start'), '0'); assert.equal(url.searchParams.get('end'), '25'); assert.equal(url.searchParams.get('autoplay'), '1'); assert.equal(url.searchParams.get('origin'), 'http://localhost:4321');
  assert.match(frame.title, /25-second preview/); assert.equal(frame.referrerPolicy, 'strict-origin-when-cross-origin'); assert.equal(s.document.activeElement, s.stop);
});
await check('the official player API is fetched only after Play and initialized on its ready callback', async () => {
  const s = session({ readyAPI: false }); await s.start(); assert.equal(s.document.head.children.length, 1); assert.equal(s.players.length, 0);
  assert.equal(s.document.head.children[0].src, 'https://www.youtube.com/iframe_api'); s.window.YT = { Player: s.Player }; s.window.onYouTubeIframeAPIReady(); await flush();
  assert.equal(s.players.length, 1); s.players[0].events.onReady(); assert.equal(s.root.dataset.videoState, 'ready'); assert.equal(s.clock.count(), 0);
});
await check('repeated Play and duplicate initialization create no duplicate player or listener', async () => {
  const s = session(); const bindings = s.play.bindingCount(); s.init(); await s.start(); await s.start(); assert.equal(s.players.length, 1); assert.equal(s.play.bindingCount(), bindings);
});
await check('embedded restrictions/errors restore the thumbnail and a clear external-link fallback', async () => {
  const s = session(); await s.start(); s.players[0].events.onError(); assert.equal(s.root.dataset.videoState, 'idle'); assert.equal(s.container.hidden, true); assert.equal(s.container.children.length, 0);
  assert.equal(s.play.hidden, false); assert.match(s.status.textContent, /Watch Full Video/); assert.equal(s.players[0].destroyed, true); assert.equal(s.document.activeElement, s.play);
});
await check('a failed player API restores the static cover without an unhandled rejection', async () => {
  const s = session({ readyAPI: false }); await s.start(); s.document.head.children[0].fire('error'); await flush();
  assert.equal(s.root.dataset.videoState, 'idle'); assert.equal(s.container.children.length, 0); assert.match(s.status.textContent, /Preview unavailable/); assert.equal(s.clock.count(), 0);
});
await check('a player that never becomes ready reaches a bounded timeout fallback', async () => {
  const s = session(); await s.start(); s.clock.tick(12000); assert.equal(s.root.dataset.videoState, 'idle'); assert.match(s.status.textContent, /Preview unavailable/);
});
await check('preview completion tears down playback and keeps the full-video action available', async () => {
  const s = session(); await s.start(); s.players[0].events.onReady(); s.players[0].events.onStateChange({ data: 0 });
  assert.equal(s.container.children.length, 0); assert.match(s.status.textContent, /Preview finished/); assert.equal(s.clock.count(), 0);
});
await check('browser autoplay blocking keeps native controls and an explanatory fallback', async () => {
  const s = session(); await s.start(); s.players[0].events.onAutoplayBlocked(); assert.equal(s.container.hidden, false); assert.match(s.status.textContent, /Select Play in the video/);
});
await check('closing while the API loads prevents a stale player from appearing later', async () => {
  const s = session({ readyAPI: false }); await s.start(); s.stop.bubble('click'); s.window.YT = { Player: s.Player }; s.window.onYouTubeIframeAPIReady(); await flush();
  assert.equal(s.players.length, 0); assert.equal(s.container.children.length, 0); assert.equal(s.root.dataset.videoState, 'idle');
});
await check('hidden tabs and page exit stop active video and clear readiness timers', async () => {
  for (const exit of ['visibilitychange', 'pagehide']) {
    const s = session(); await s.start();
    if (exit === 'visibilitychange') { s.document.hidden = true; s.document.fire(exit); } else s.window.fire(exit);
    assert.equal(s.container.children.length, 0); assert.equal(s.clock.count(), 0); assert.equal(s.players[0].destroyed, true);
  }
});
await check('invalid IDs leave a useful static fallback without a Play control', async () => {
  const s = session({ id: 'invalid' }); assert.equal(s.play.hidden, true); assert.equal(s.play.bindingCount(), 0); assert.equal(s.document.head.children.length, 0);
});
await check('built collection has one local podcast cover, a full-video link and no preloaded YouTube iframe/API', () => {
  const html = readFileSync('dist/projects/other/index.html', 'utf8'); assert.match(html, /data-video-id="fvbErOrfH_4"/); assert.match(html, /fintech-podcast\.webp/);
  assert.match(html, /href="https:\/\/www.youtube.com\/watch\?v=fvbErOrfH_4"/); assert.match(html, /Watch Full Video/);
  assert.doesNotMatch(html, /<iframe\b|<script[^>]*src="https:\/\/www.youtube|i\.ytimg\.com/);
});
console.log(`${checks} video preview checks passed. Real YouTube playback, embedding permission and the 25-second endpoint remain browser QA.`);
