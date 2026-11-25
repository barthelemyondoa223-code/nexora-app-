const hashtagPattern = /#([\p{L}\p{N}_]{1,40})/gu;

export function separateGeneratedHashtags(generatedText: string) {
  const hashtags: string[] = [];
  const seen = new Set<string>();
  const captionLines = generatedText.split(/\r?\n/).map((line) =>
    line.replace(hashtagPattern, (_match, tag: string) => {
      const normalized = tag.trim();
      const key = normalized.toLocaleLowerCase();
      if (normalized && !seen.has(key) && hashtags.length < 12) {
        seen.add(key);
        hashtags.push(normalized);
      }
      return '';
    }).replace(/[ \t]{2,}/g, ' ').trim(),
  );

  return {
    caption: captionLines.filter(Boolean).join('\n').trim(),
    hashtags,
  };
}
