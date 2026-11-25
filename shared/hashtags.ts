const boundaryPunctuation = /^[^\p{L}\p{N}_]+|[^\p{L}\p{N}_]+$/gu;
const validHashtag = /^[\p{L}\p{N}_]{1,40}$/u;

export function normalizeHashtag(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const normalized = value
    .trim()
    .replace(/^#+/u, '')
    .replace(boundaryPunctuation, '');
  return validHashtag.test(normalized) ? normalized : null;
}
