import FirecrawlApp from "@mendable/firecrawl-js";
import { logger } from "./logger";

if (!process.env.FIRECRAWL_API_KEY) {
  throw new Error("FIRECRAWL_API_KEY must be set.");
}

export const firecrawl = new FirecrawlApp({ apiKey: process.env.FIRECRAWL_API_KEY });

export interface ScrapeResult {
  markdown: string | null;
  html: string | null;
  metadata: {
    title?: string;
    description?: string;
    favicon?: string;
    screenshot?: string;
    ogImage?: string;
    keywords?: string | string[];
    [key: string]: unknown;
  };
  links: string[];
}

export async function scrapeUrl(url: string): Promise<ScrapeResult> {
  logger.info({ url }, "Firecrawl: starting scrape");

  const response = await firecrawl.scrape(url, {
    formats: ["markdown", "html", "links"],
    includeTags: ["title", "meta", "h1", "h2", "h3", "p", "a", "img"],
    onlyMainContent: false,
  });

  logger.info({ url, hasMarkdown: !!response.markdown }, "Firecrawl: scrape complete");

  return {
    markdown: response.markdown ?? null,
    html: response.html ?? null,
    metadata: (response.metadata ?? {}) as ScrapeResult["metadata"],
    links: (response.links ?? []) as string[],
  };
}
