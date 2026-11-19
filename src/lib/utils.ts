export function getReadingTime(text: string): number {
  if (!text) return 1;
  const wordsPerMinute = 200;
  const wordCount = text.trim().split(/\s+/).length;
  const readingTime = Math.ceil(wordCount / wordsPerMinute);
  return Math.max(1, readingTime);
}

export function cleanExcerpt(text: string): string {
  if (!text) return "";
  const cleaned = text
    .replace(/!\[[^\]]*\]\([^)]+\)/g, "")
    .replace(/#+\s+/g, "")
    .replace(/>\s+/g, "")
    .replace(/[*_~`]/g, "")
    .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
    .replace(/\s+/g, " ")
    .trim();

  if (cleaned.length <= 160) return cleaned;
  return cleaned.substring(0, 160).trim() + "...";
}
