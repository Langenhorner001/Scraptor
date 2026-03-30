import type { ScrapeResult } from "./firecrawl";

export interface SeoMetrics {
  title: string | null;
  description: string | null;
  h1Count: number;
  h2Count: number;
  imageCount: number;
  linkCount: number;
  wordCount: number;
  hasCanonical: boolean;
  hasOpenGraph: boolean;
  hasTwitterCard: boolean;
  readabilityScore: number;
}

export function extractSeoMetrics(scrape: ScrapeResult): SeoMetrics {
  const html = scrape.html ?? "";
  const markdown = scrape.markdown ?? "";
  const meta = scrape.metadata;

  const h1Count = (html.match(/<h1[\s>]/gi) ?? []).length;
  const h2Count = (html.match(/<h2[\s>]/gi) ?? []).length;
  const imageCount = (html.match(/<img[\s>]/gi) ?? []).length;
  const linkCount = scrape.links.length;

  const words = markdown.replace(/[#*`\[\]()!>-]/g, " ").trim().split(/\s+/).filter(Boolean);
  const wordCount = words.length;

  const hasCanonical = html.toLowerCase().includes('rel="canonical"') || html.toLowerCase().includes("rel='canonical'");
  const hasOpenGraph = html.toLowerCase().includes('property="og:') || html.toLowerCase().includes("property='og:");
  const hasTwitterCard = html.toLowerCase().includes('name="twitter:') || html.toLowerCase().includes("name='twitter:");

  const readabilityScore = computeReadabilityScore(markdown);

  return {
    title: meta.title ?? null,
    description: meta.description ?? null,
    h1Count,
    h2Count,
    imageCount,
    linkCount,
    wordCount,
    hasCanonical,
    hasOpenGraph,
    hasTwitterCard,
    readabilityScore,
  };
}

function computeReadabilityScore(markdown: string): number {
  const text = markdown.replace(/[#*`\[\]()!>-]/g, " ").trim();
  const sentences = text.split(/[.!?]+/).filter((s) => s.trim().length > 0);
  const words = text.split(/\s+/).filter(Boolean);
  const syllables = words.reduce((total, word) => total + countSyllables(word), 0);

  if (sentences.length === 0 || words.length === 0) return 50;

  const avgSentenceLength = words.length / sentences.length;
  const avgSyllablesPerWord = syllables / words.length;

  const score = 206.835 - 1.015 * avgSentenceLength - 84.6 * avgSyllablesPerWord;
  return Math.min(100, Math.max(0, Math.round(score)));
}

function countSyllables(word: string): number {
  word = word.toLowerCase().replace(/[^a-z]/g, "");
  if (word.length <= 3) return 1;
  const matches = word.replace(/(?:[^laeiouy]es|ed|[^laeiouy]e)$/, "").replace(/^y/, "").match(/[aeiouy]{1,2}/g);
  return matches ? matches.length : 1;
}

export function extractKeywords(markdown: string): string[] {
  const text = markdown.replace(/[#*`\[\]()!>_\-=|]/g, " ").toLowerCase();
  const stopWords = new Set([
    "the", "a", "an", "and", "or", "but", "in", "on", "at", "to", "for",
    "of", "with", "by", "from", "is", "are", "was", "were", "be", "been",
    "being", "have", "has", "had", "do", "does", "did", "will", "would",
    "could", "should", "may", "might", "this", "that", "these", "those",
    "it", "its", "we", "our", "you", "your", "he", "she", "they", "their",
    "i", "my", "me", "us", "as", "if", "not", "no", "so", "than", "then",
    "when", "where", "which", "who", "what", "how", "all", "more", "also",
    "can", "about", "up", "into", "such", "other", "new", "get", "use",
  ]);

  const words = text.split(/\s+/).filter((w) => w.length >= 4 && !stopWords.has(w) && /^[a-z]+$/.test(w));
  const freq: Record<string, number> = {};
  for (const w of words) {
    freq[w] = (freq[w] ?? 0) + 1;
  }

  return Object.entries(freq)
    .filter(([, count]) => count >= 2)
    .sort(([, a], [, b]) => b - a)
    .slice(0, 20)
    .map(([word]) => word);
}

export function generateSummary(markdown: string): string {
  const lines = markdown
    .split("\n")
    .map((l) => l.replace(/^[#*>\-=|`]+\s*/g, "").trim())
    .filter((l) => l.length > 40 && !l.startsWith("http"));

  const sentences = lines
    .join(" ")
    .split(/(?<=[.!?])\s+/)
    .filter((s) => s.length > 30)
    .slice(0, 4);

  return sentences.join(" ").slice(0, 600) || "No summary available.";
}
