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

/**
 * Memecah string sumber/referensi menjadi daftar per item:
 * mendukung pemisah baris baru (\n), titik koma (; ), atau koma antar URL.
 */
export function splitSources(raw?: string): string[] {
  if (!raw || !raw.trim()) return [];
  const normalized = raw.replace(/\r\n/g, "\n");
  // Jika sudah dipisah manual dengan Enter (\n), ikuti persis barisnya tanpa memecah otomatis
  if (normalized.includes("\n")) {
    return normalized.split("\n");
  }
  return normalized
    .split(/;\s+|\s+,\s+(?=https?:\/\/)/)
    .map((item) => item.trim())
    .filter(Boolean);
}
