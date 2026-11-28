import type { PortraitAsset } from '../data/profile';

export function selectPortraits(candidates: readonly PortraitAsset[]): PortraitAsset[] {
  const seen = new Set<string>();
  return candidates.filter((candidate) => {
    const image = candidate?.image;
    if (!image || typeof image.src !== 'string' || !image.src.trim()
      || !Number.isFinite(image.width) || image.width <= 0
      || !Number.isFinite(image.height) || image.height <= 0
      || typeof candidate.alt !== 'string' || !candidate.alt.trim()
      || seen.has(image.src)) return false;
    seen.add(image.src);
    return true;
  }).slice(0, 4);
}
