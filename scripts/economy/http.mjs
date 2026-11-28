import { requireValid } from '../../src/data/economy/policy.mjs';

export class SourceError extends Error {
  constructor(code) { super(code); this.name = 'SourceError'; this.code = code; }
}
export async function fetchOfficial(url, { fetchImpl = fetch, timeoutMs = 15000, maxBytes = 2_000_000, binary = false } = {}) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    let target = url;
    for (let redirect = 0; redirect <= 3; redirect++) {
      const parsed = new URL(target);
      requireValid(parsed.protocol === 'https:' && parsed.hostname === 'www.bi.go.id' && !parsed.username && !parsed.password && !parsed.port, 'Unapproved retrieval origin');
      const response = await fetchImpl(target, { signal: controller.signal, redirect: 'manual', headers: { 'User-Agent': 'TEGAR-Portfolio-EconomicSnapshot/1.0 (limited public-data retrieval)', Accept: binary ? 'application/zip, application/x-zip-compressed' : 'text/html' } });
      if ([301, 302, 303, 307, 308].includes(response.status)) {
        await response.body?.cancel();
        requireValid(response.headers.get('location'), 'Redirect destination missing');
        target = new URL(response.headers.get('location'), target).href;
        continue;
      }
      if (!response.ok) { await response.body?.cancel(); throw new SourceError(`HTTP_${response.status}`); }
      requireValid(binary ? /application\/(?:zip|x-zip-compressed|octet-stream)/i.test(response.headers.get('content-type') ?? '') : /text\/html/i.test(response.headers.get('content-type') ?? ''), 'Unexpected source content type');
      const chunks = []; let size = 0;
      requireValid(response.body, 'Empty source response');
      for await (const chunk of response.body) {
        size += chunk.length;
        if (size > maxBytes) { controller.abort(); throw new SourceError('RESPONSE_TOO_LARGE'); }
        chunks.push(chunk);
      }
      const bytes = Buffer.concat(chunks);
      return binary ? new Uint8Array(bytes) : bytes.toString('utf8');
    }
    throw new SourceError('TOO_MANY_REDIRECTS');
  } catch (error) {
    if (error.name === 'ValidationError' || error instanceof SourceError) throw error;
    throw new SourceError(controller.signal.aborted ? 'TIMEOUT' : 'NETWORK_ERROR');
  } finally { clearTimeout(timer); }
}
