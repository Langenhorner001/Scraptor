export function isValidUrl(text: string): boolean {
  try {
    const url = new URL(text);
    return url.protocol === "http:" || url.protocol === "https:";
  } catch {
    return false;
  }
}

export function normalizeUrl(text: string): string {
  const trimmed = text.trim();
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  return "https://" + trimmed;
}

export function truncate(text: string, maxLen: number): string {
  if (text.length <= maxLen) return text;
  return text.slice(0, maxLen - 3) + "...";
}

export function escapeMarkdown(text: string): string {
  return text.replace(/[_*[\]()~`>#+\-=|{}.!\\]/g, "\\$&");
}

export function formatAnalysisMessage(data: {
  title: string | null;
  url: string;
  description: string | null;
  summary: string | null;
  keywords: string[];
  wordCount?: number;
  readabilityScore?: number;
}): string {
  const lines: string[] = [];

  lines.push(`*${escapeMarkdown(data.title || "Untitled Page")}*`);
  lines.push(`🔗 ${escapeMarkdown(data.url)}`);
  lines.push("");

  if (data.description) {
    lines.push(`📝 *Description*`);
    lines.push(escapeMarkdown(truncate(data.description, 200)));
    lines.push("");
  }

  if (data.summary) {
    lines.push(`💡 *Summary*`);
    lines.push(escapeMarkdown(truncate(data.summary, 400)));
    lines.push("");
  }

  const stats: string[] = [];
  if (data.wordCount) stats.push(`Words: ${data.wordCount}`);
  if (data.readabilityScore !== undefined) stats.push(`Readability: ${data.readabilityScore}/100`);
  if (stats.length > 0) {
    lines.push(`📊 ${escapeMarkdown(stats.join(" · "))}`);
    lines.push("");
  }

  if (data.keywords.length > 0) {
    lines.push(`🏷️ *Keywords*`);
    lines.push(escapeMarkdown(data.keywords.slice(0, 8).join(", ")));
  }

  return lines.join("\n");
}
