import { Router, type IRouter, type Request, type Response } from "express";
import { db } from "@workspace/db";
import { analysesTable } from "@workspace/db/schema";
import { eq, desc, count } from "drizzle-orm";
import {
  CreateAnalysisBody,
  ListAnalysesQueryParams,
  GetAnalysisParams,
  DeleteAnalysisParams,
} from "@workspace/api-zod";
import { scrapeUrl } from "../lib/firecrawl";
import { extractSeoMetrics, extractKeywords, generateSummary } from "../lib/analyzer";
import { validateAnalysisUrl, isSafeHttpUrl } from "../lib/url-guard";

const router: IRouter = Router();

router.get("/analyses", async (req: Request, res: Response) => {
  const query = ListAnalysesQueryParams.safeParse(req.query);
  if (!query.success) {
    res.status(400).json({ error: "bad_request", message: "Invalid query parameters" });
    return;
  }

  const { limit = 20, offset = 0 } = query.data;

  const [items, totalResult] = await Promise.all([
    db
      .select()
      .from(analysesTable)
      .orderBy(desc(analysesTable.createdAt))
      .limit(limit)
      .offset(offset),
    db.select({ count: count() }).from(analysesTable),
  ]);

  res.json({
    items: items.map(serializeAnalysis),
    total: Number(totalResult[0]?.count ?? 0),
    limit,
    offset,
  });
});

router.post("/analyses", async (req: Request, res: Response) => {
  const body = CreateAnalysisBody.safeParse(req.body);
  if (!body.success) {
    res.status(400).json({ error: "bad_request", message: "A valid URL is required" });
    return;
  }

  const guard = validateAnalysisUrl(body.data.url);
  if (!guard.ok) {
    res.status(400).json({ error: "bad_request", message: guard.message });
    return;
  }

  const url = guard.url.toString();

  let inserted: typeof analysesTable.$inferSelect;
  try {
    const rows = await db
      .insert(analysesTable)
      .values({ url, status: "pending", keywords: [] })
      .returning();
    inserted = rows[0];
  } catch (err) {
    req.log.error({ url, err }, "Failed to insert analysis record");
    res.status(500).json({ error: "internal_error", message: "Failed to create analysis record" });
    return;
  }

  req.log.info({ url, id: inserted.id }, "Analysis created, starting Firecrawl");

  try {
    const scrape = await scrapeUrl(url);

    const seoMetrics = extractSeoMetrics(scrape);
    const keywords = extractKeywords(scrape.markdown ?? "");
    const summary = generateSummary(scrape.markdown ?? "");

    const rawFavicon = (scrape.metadata.favicon as string | undefined) ?? null;
    const rawScreenshot = (scrape.metadata.screenshot as string | undefined) ?? null;

    const [updated] = await db
      .update(analysesTable)
      .set({
        status: "completed",
        title: scrape.metadata.title ?? seoMetrics.title ?? null,
        description: scrape.metadata.description ?? seoMetrics.description ?? null,
        favicon: isSafeHttpUrl(rawFavicon) ? rawFavicon : null,
        screenshot: isSafeHttpUrl(rawScreenshot) ? rawScreenshot : null,
        summary,
        keywords,
        seoMetrics,
        firecrawlRawMarkdown: scrape.markdown ? scrape.markdown.slice(0, 50000) : null,
        updatedAt: new Date(),
      })
      .where(eq(analysesTable.id, inserted.id))
      .returning();

    res.status(201).json(serializeAnalysis(updated));
  } catch (err) {
    const rawMessage = err instanceof Error ? err.message : String(err);
    const errorMessage = classifyFirecrawlError(rawMessage);
    req.log.error({ url, id: inserted.id, err }, "Analysis failed");

    await db
      .update(analysesTable)
      .set({ status: "failed", errorMessage, updatedAt: new Date() })
      .where(eq(analysesTable.id, inserted.id));

    res.status(422).json({ error: "analysis_failed", message: errorMessage });
  }
});

router.get("/analyses/:id", async (req: Request, res: Response) => {
  const params = GetAnalysisParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: "bad_request", message: "Invalid ID" });
    return;
  }

  const [analysis] = await db
    .select()
    .from(analysesTable)
    .where(eq(analysesTable.id, params.data.id));

  if (!analysis) {
    res.status(404).json({ error: "not_found", message: "Analysis not found" });
    return;
  }

  res.json(serializeAnalysis(analysis));
});

router.delete("/analyses/:id", async (req: Request, res: Response) => {
  const params = DeleteAnalysisParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: "bad_request", message: "Invalid ID" });
    return;
  }

  const [deleted] = await db
    .delete(analysesTable)
    .where(eq(analysesTable.id, params.data.id))
    .returning();

  if (!deleted) {
    res.status(404).json({ error: "not_found", message: "Analysis not found" });
    return;
  }

  res.status(204).send();
});

function classifyFirecrawlError(message: string): string {
  const lower = message.toLowerCase();
  if (lower.includes("do not support this site") || lower.includes("we do not support")) {
    return "This site cannot be analyzed. Firecrawl does not support scraping this domain (e.g. TikTok, Instagram, and similar social platforms are blocked by their providers).";
  }
  if (lower.includes("blocked") || lower.includes("403") || lower.includes("access denied")) {
    return "Access to this page was blocked. The site may require login or actively blocks scrapers.";
  }
  if (lower.includes("timeout") || lower.includes("timed out")) {
    return "The request timed out. The page took too long to respond — try again or try a different URL.";
  }
  if (lower.includes("not found") || lower.includes("404")) {
    return "Page not found (404). Double-check the URL and try again.";
  }
  return message;
}

function serializeAnalysis(a: typeof analysesTable.$inferSelect) {
  return {
    id: a.id,
    url: a.url,
    status: a.status,
    title: a.title ?? null,
    description: a.description ?? null,
    favicon: a.favicon ?? null,
    screenshot: a.screenshot ?? null,
    summary: a.summary ?? null,
    keywords: a.keywords ?? [],
    seoMetrics: a.seoMetrics ?? null,
    firecrawlRawMarkdown: a.firecrawlRawMarkdown ?? null,
    errorMessage: a.errorMessage ?? null,
    createdAt: a.createdAt.toISOString(),
    updatedAt: a.updatedAt.toISOString(),
  };
}

export default router;
