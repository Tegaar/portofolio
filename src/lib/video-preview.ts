interface VideoPlayer { destroy(): void }
interface YouTubeAPI {
  Player: new (iframe: HTMLIFrameElement, options: { events: {
    onReady(): void;
    onError(): void;
    onStateChange(event: { data: number }): void;
    onAutoplayBlocked(): void;
  } }) => VideoPlayer;
}
type VideoWindow = Window & { YT?: YouTubeAPI; onYouTubeIframeAPIReady?: () => void };
let apiPromise: Promise<YouTubeAPI> | undefined;

function loadYouTubeAPI(): Promise<YouTubeAPI> {
  const host = window as VideoWindow;
  if (host.YT?.Player) return Promise.resolve(host.YT);
  if (apiPromise) return apiPromise;
  apiPromise = new Promise((resolve, reject) => {
    const previous = host.onYouTubeIframeAPIReady;
    const script = document.createElement('script');
    script.src = 'https://www.youtube.com/iframe_api';
    script.async = true;
    const clean = () => {
      clearTimeout(timeout);
      if (host.onYouTubeIframeAPIReady === onReady) host.onYouTubeIframeAPIReady = previous;
    };
    const fail = () => { clean(); script.remove(); apiPromise = undefined; reject(new Error('YouTube preview unavailable')); };
    const onReady = () => {
      clean();
      try { previous?.(); } finally {
        if (host.YT?.Player) resolve(host.YT);
        else { apiPromise = undefined; reject(new Error('YouTube player unavailable')); }
      }
    };
    const timeout = setTimeout(fail, 8000);
    host.onYouTubeIframeAPIReady = onReady;
    script.addEventListener('error', fail, { once: true });
    document.head.append(script);
  });
  return apiPromise;
}

export function initializeVideoPreviews() {
  document.querySelectorAll<HTMLElement>('[data-video-preview]').forEach((root) => {
    if (root.dataset.videoInitialized === 'true') return;
    const videoId = root.dataset.videoId;
    const play = root.querySelector<HTMLButtonElement>('[data-video-play]');
    const stop = root.querySelector<HTMLButtonElement>('[data-video-stop]');
    const container = root.querySelector<HTMLElement>('[data-video-player]');
    const status = root.querySelector<HTMLElement>('[data-video-status]');
    if (!videoId || !/^[\w-]{11}$/.test(videoId) || !play || !stop || !container || !status) return;
    root.dataset.videoInitialized = 'true';
    root.dataset.videoState = 'idle';
    play.hidden = false;
    let player: VideoPlayer | undefined;
    let version = 0;
    let readyTimeout: ReturnType<typeof setTimeout> | undefined;

    const finish = (message = '', restoreFocus = true) => {
      version++;
      if (readyTimeout !== undefined) clearTimeout(readyTimeout);
      readyTimeout = undefined;
      const hadFocus = root.contains(document.activeElement);
      try { player?.destroy(); } catch { /* Removing the iframe also stops playback. */ }
      player = undefined;
      container.replaceChildren();
      container.hidden = true;
      stop.hidden = true;
      play.hidden = false;
      status.textContent = message;
      status.hidden = !message;
      root.dataset.videoState = 'idle';
      if (restoreFocus && hadFocus) play.focus({ preventScroll: true });
    };
    play.addEventListener('click', async () => {
      if (root.dataset.videoState !== 'idle') return;
      const token = ++version;
      root.dataset.videoState = 'loading';
      play.hidden = true;
      stop.hidden = false;
      status.hidden = true;
      container.hidden = false;
      const iframe = document.createElement('iframe');
      const url = new URL(`https://www.youtube-nocookie.com/embed/${videoId}`);
      Object.entries({ autoplay: '1', playsinline: '1', rel: '0', start: '0', end: '25', enablejsapi: '1', origin: window.location.origin }).forEach(([key, value]) => url.searchParams.set(key, value));
      iframe.src = url.href;
      iframe.title = `${root.dataset.videoTitle ?? 'Podcast'} — 25-second preview`;
      iframe.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen';
      iframe.allowFullscreen = true;
      iframe.referrerPolicy = 'strict-origin-when-cross-origin';
      container.replaceChildren(iframe);
      stop.focus({ preventScroll: true });
      const unavailable = () => {
        if (token === version) finish('Preview unavailable. Use Watch Full Video below.');
      };
      iframe.addEventListener('error', unavailable, { once: true });
      readyTimeout = setTimeout(unavailable, 12000);
      try {
        const api = await loadYouTubeAPI();
        if (token !== version) return;
        player = new api.Player(iframe, { events: {
          onReady: () => {
            if (token !== version) return;
            if (readyTimeout !== undefined) clearTimeout(readyTimeout);
            readyTimeout = undefined;
            root.dataset.videoState = 'ready';
          },
          onError: unavailable,
          onStateChange: ({ data }) => {
            if (token === version && data === 0) finish('Preview finished. Watch the full conversation below.');
          },
          onAutoplayBlocked: () => {
            if (token !== version) return;
            status.textContent = 'Select Play in the video, or Watch Full Video below.';
            status.hidden = false;
          },
        } });
      } catch { unavailable(); }
    });
    stop.addEventListener('click', () => finish());
    document.addEventListener('visibilitychange', () => { if (document.hidden) finish('', false); });
    window.addEventListener('pagehide', () => finish('', false));
  });
}
