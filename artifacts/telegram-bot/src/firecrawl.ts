import FirecrawlApp from "@mendable/firecrawl-js";

if (!process.env.FIRECRAWL_API_KEY) {
  throw new Error("FIRECRAWL_API_KEY environment variable is not set.");
}

const firecrawl = new FirecrawlApp({ apiKey: process.env.FIRECRAWL_API_KEY });

export interface FirecrawlResult {
  url: string;
  title: string | null;
  description: string | null;
  markdown: string | null;
  keywords: string | string[] | null;
}

export interface CrawlStats {
  pagesFound: number;
  pagesScraped: number;
  totalWords: number;
  topKeywords: string[];
  sampleTitles: string[];
}

const RETRY_DELAY_MS = 2000;
const BATCH_SIZE = 100;
const BATCH_DELAY_MS = 2000;

async function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

// ─── Single URL scrape (with 2 retries) ────────────────────────────────────
export async function scrapeWithFirecrawl(url: string): Promise<FirecrawlResult> {
  let lastError: unknown;
  const MAX_RETRIES = 2;

  for (let attempt = 1; attempt <= MAX_RETRIES; attempt++) {
    console.log(`[Firecrawl] Single scrape attempt ${attempt}/${MAX_RETRIES} → ${url}`);
    try {
      const response = await firecrawl.scrape(url, {
        formats: ["markdown"],
        onlyMainContent: true,
      });
      console.log(`[Firecrawl] Single scrape success → ${url}`);
      return {
        url,
        title: (response.metadata?.title as string) ?? null,
        description: (response.metadata?.description as string) ?? null,
        markdown: response.markdown ?? null,
        keywords: (response.metadata?.keywords as string | string[]) ?? null,
      };
    } catch (err) {
      lastError = err;
      console.error(`[Firecrawl] Attempt ${attempt} failed: ${err instanceof Error ? err.message : err}`);
      if (attempt < MAX_RETRIES) await sleep(RETRY_DELAY_MS);
    }
  }

  throw new Error(classifyError(lastError instanceof Error ? lastError.message : String(lastError)));
}

// ─── Batch scrape: chunks of 100, 2s delay between batches ─────────────────
export async function batchScrapeWithFirecrawl(
  urls: string[],
  onProgress?: (done: number, total: number) => void
): Promise<FirecrawlResult[]> {
  const results: FirecrawlResult[] = [];
  const chunks: string[][] = [];

  for (let i = 0; i < urls.length; i += BATCH_SIZE) {
    chunks.push(urls.slice(i, i + BATCH_SIZE));
  }

  console.log(`[Firecrawl] Batch scrape: ${urls.length} URLs in ${chunks.length} chunk(s)`);

  for (let ci = 0; ci < chunks.length; ci++) {
    const chunk = chunks[ci];
    console.log(`[Firecrawl] Processing chunk ${ci + 1}/${chunks.length} (${chunk.length} URLs)`);

    try {
      const batchResult = await firecrawl.batchScrape(chunk, {
        options: { formats: ["markdown"], onlyMainContent: true },
      });

      // batchScrape returns an object with a data array
      const docs = (batchResult as unknown as { data?: unknown[] }).data ?? [];
      for (let i = 0; i < chunk.length; i++) {
        const doc = docs[i] as Record<string, unknown> | undefined;
        results.push({
          url: chunk[i],
          title: (doc?.metadata as Record<string, unknown>)?.title as string ?? null,
          description: (doc?.metadata as Record<string, unknown>)?.description as string ?? null,
          markdown: doc?.markdown as string ?? null,
          keywords: (doc?.metadata as Record<string, unknown>)?.keywords as string | string[] ?? null,
        });
      }
    } catch (err) {
      console.error(`[Firecrawl] Chunk ${ci + 1} failed: ${err instanceof Error ? err.message : err}`);
      // push nulls for failed chunk so counts stay accurate
      for (const url of chunk) {
        results.push({ url, title: null, description: null, markdown: null, keywords: null });
      }
    }

    onProgress?.(Math.min((ci + 1) * BATCH_SIZE, urls.length), urls.length);

    if (ci < chunks.length - 1) {
      console.log(`[Firecrawl] Waiting ${BATCH_DELAY_MS}ms before next chunk...`);
      await sleep(BATCH_DELAY_MS);
    }
  }

  console.log(`[Firecrawl] Batch complete: ${results.length} results`);
  return results;
}

// ─── Full site crawl ────────────────────────────────────────────────────────
export async function crawlSiteWithFirecrawl(
  url: string,
  limit: number = 100
): Promise<CrawlStats> {
  console.log(`[Firecrawl] Crawl start → ${url} (limit: ${limit})`);

  const result = await firecrawl.crawl(url, {
    scrapeOptions: { formats: ["markdown"], onlyMainContent: true },
    maxDepth: 5,
    limit,
  });

  // crawl() returns an object with a data array
  const docs = (result as unknown as { data?: unknown[] }).data ?? [];
  console.log(`[Firecrawl] Crawl complete: ${docs.length} pages`);

  let totalWords = 0;
  const allKeywords: string[] = [];
  const sampleTitles: string[] = [];
  const wordFreq = new Map<string, number>();

  for (const doc of docs) {
    const d = doc as Record<string, unknown>;
    const meta = d?.metadata as Record<string, unknown> | undefined;

    const title = meta?.title as string | undefined;
    if (title && sampleTitles.length < 5) sampleTitles.push(title);

    const markdown = d?.markdown as string | undefined;
    if (markdown) {
      const words = markdown.toLowerCase().replace(/[^a-z\s]/g, " ").split(/\s+/).filter(w => w.length > 4);
      totalWords += words.length;
      for (const w of words) wordFreq.set(w, (wordFreq.get(w) ?? 0) + 1);
    }

    const kw = meta?.keywords;
    if (typeof kw === "string") allKeywords.push(...kw.split(/[,;]+/).map(k => k.trim()));
    else if (Array.isArray(kw)) allKeywords.push(...kw);
  }

  const topKeywords = allKeywords.length > 0
    ? [...new Set(allKeywords)].slice(0, 10)
    : [...wordFreq.entries()].sort((a, b) => b[1] - a[1]).slice(0, 10).map(([w]) => w);

  return {
    pagesFound: docs.length,
    pagesScraped: docs.filter(d => !!(d as Record<string, unknown>).markdown).length,
    totalWords,
    topKeywords,
    sampleTitles,
  };
}

// ─── Error classifier ───────────────────────────────────────────────────────
function classifyError(message: string): string {
  const lower = message.toLowerCase();
  if (lower.includes("do not support this site") || lower.includes("we do not support"))
    return "This site is not supported by Firecrawl (e.g. TikTok, Instagram).";
  if (lower.includes("blocked") || lower.includes("403") || lower.includes("access denied"))
    return "Access blocked. The site requires login or blocks scrapers.";
  if (lower.includes("timeout") || lower.includes("timed out"))
    return "Request timed out. The page took too long to respond.";
  if (lower.includes("not found") || lower.includes("404"))
    return "Page not found (404). Double-check the URL.";
  return `Firecrawl error: ${message}`;
}
