import TelegramBot from "node-telegram-bot-api";
import {
  scrapeWithFirecrawl,
  batchScrapeWithFirecrawl,
  crawlSiteWithFirecrawl,
} from "./firecrawl.js";
import {
  isValidUrl,
  normalizeUrl,
  truncate,
  formatAnalysisMessage,
  escapeMarkdown,
} from "./utils.js";
import {
  recordAnalysis,
  getGlobalStats,
  getUserHistory,
} from "./store.js";

const token = process.env.TELEGRAM_BOT_TOKEN;
if (!token) throw new Error("TELEGRAM_BOT_TOKEN environment variable is not set.");

const bot = new TelegramBot(token, { polling: true });
const BOT_START_TIME = Date.now();

console.log("[Scraptor] Starting Scraptor Telegram Bot...");

// ─── Uptime formatter ─────────────────────────────────────────────────────────
function formatUptime(ms: number): string {
  const s = Math.floor(ms / 1000);
  const m = Math.floor(s / 60);
  const h = Math.floor(m / 60);
  const d = Math.floor(h / 24);
  if (d > 0) return `${d}d ${h % 24}h ${m % 60}m`;
  if (h > 0) return `${h}h ${m % 60}m ${s % 60}s`;
  if (m > 0) return `${m}m ${s % 60}s`;
  return `${s}s`;
}

// ─── /start ──────────────────────────────────────────────────────────────────
bot.onText(/\/start/, async (msg) => {
  await bot.sendMessage(
    msg.chat.id,
    `🦅 *Welcome to Scraptor!*\n\n` +
    `*Scraping Commands:*\n` +
    `• Send a URL → single page analysis\n` +
    `• Send multiple URLs (one per line) → batch mode\n` +
    `• /crawl <url> [limit] → full site crawl\n\n` +
    `*Utility Commands:*\n` +
    `/ping — bot latency check\n` +
    `/status — uptime & system info\n` +
    `/stats — global usage statistics\n` +
    `/history — your last 15 analyzed URLs\n` +
    `/credits — Firecrawl plan limits\n` +
    `/help — detailed usage guide\n\n` +
    `Powered by Firecrawl.dev 🔥`,
    { parse_mode: "Markdown" }
  );
});

// ─── /help ────────────────────────────────────────────────────────────────────
bot.onText(/\/help/, async (msg) => {
  await bot.sendMessage(
    msg.chat.id,
    `ℹ️ *Usage Guide*\n\n` +
    `*Single URL:*\n\`https://example.com\`\n\n` +
    `*Batch (multiple URLs):*\n` +
    `Paste multiple URLs one per line.\n` +
    `Processes in 100-URL chunks with 2s cooldown.\n\n` +
    `*Full site crawl:*\n\`/crawl https://site.com 200\`\n` +
    `Follows internal links up to your limit (default 100, max 1000).\n\n` +
    `*Utility:*\n` +
    `/ping — measure round-trip latency\n` +
    `/status — uptime, memory, mode\n` +
    `/stats — total URLs, users, today's count\n` +
    `/history — your recent analyses\n` +
    `/credits — Hobby plan limits\n\n` +
    `*Not supported:* TikTok, Instagram (blocked by providers)`,
    { parse_mode: "Markdown" }
  );
});

// ─── /ping ────────────────────────────────────────────────────────────────────
bot.onText(/\/ping/, async (msg) => {
  const chatId = msg.chat.id;
  const t1 = Date.now();
  const sent = await bot.sendMessage(chatId, "🏓 Pinging...");
  const latency = Date.now() - t1;
  const now = new Date().toLocaleTimeString("en-US", { hour12: false });
  const quality = latency < 100 ? "🟢 Excellent" : latency < 300 ? "🟡 Good" : "🔴 Slow";

  await bot.editMessageText(
    `🏓 *PONG\\!*\n\n` +
    `\`\`\`\n` +
    `⚡ Latency  │ ${latency}ms\n` +
    `📶 Quality  │ ${quality.replace(/[🟢🟡🔴]/g, "").trim()}\n` +
    `⏰ Time     │ ${now}\n` +
    `━━━━━━━━━━━━━━━━━━━\n` +
    `✅ Bot is alive & responding\n` +
    `\`\`\``,
    { chat_id: chatId, message_id: sent.message_id, parse_mode: "MarkdownV2" }
  );
});

// ─── /status ─────────────────────────────────────────────────────────────────
bot.onText(/\/status/, async (msg) => {
  const uptime = formatUptime(Date.now() - BOT_START_TIME);
  const mem = process.memoryUsage();
  const heapMB = (mem.heapUsed / 1024 / 1024).toFixed(1);
  const rssMB  = (mem.rss       / 1024 / 1024).toFixed(1);
  const s = getGlobalStats();

  await bot.sendMessage(
    msg.chat.id,
    `*╔══════════════════════╗*\n` +
    `*║   🦅 SCRAPTOR STATUS  ║*\n` +
    `*╚══════════════════════╝*\n\n` +
    `\`\`\`\n` +
    `✅ Status    │ Online\n` +
    `⚙️ Mode      │ Polling\n` +
    `⏱ Uptime    │ ${uptime}\n` +
    `💾 Heap      │ ${heapMB} MB\n` +
    `📦 RSS       │ ${rssMB} MB\n` +
    `━━━━━━━━━━━━━━━━━━━━━━\n` +
    `📊 URLs Total │ ${s.totalUrlsProcessed.toLocaleString()}\n` +
    `👥 Users      │ ${s.uniqueUsers}\n` +
    `📅 Today      │ ${s.todayCount.toLocaleString()} URLs\n` +
    `━━━━━━━━━━━━━━━━━━━━━━\n` +
    `🔥 Engine: Firecrawl.dev\n` +
    `\`\`\``,
    { parse_mode: "Markdown" }
  );
});

// ─── /stats ───────────────────────────────────────────────────────────────────
bot.onText(/\/stats/, async (msg) => {
  const s = getGlobalStats();
  const total = s.totalAnalyses + s.totalBatches + s.totalCrawls;

  await bot.sendMessage(
    msg.chat.id,
    `*╔══════════════════════╗*\n` +
    `*║    📊 GLOBAL STATS   ║*\n` +
    `*╚══════════════════════╝*\n\n` +
    `\`\`\`\n` +
    `🔗 Single Analyses  │ ${s.totalAnalyses.toLocaleString()}\n` +
    `📦 Batch Jobs       │ ${s.totalBatches.toLocaleString()}\n` +
    `🌐 Site Crawls      │ ${s.totalCrawls.toLocaleString()}\n` +
    `📋 Total Jobs       │ ${total.toLocaleString()}\n` +
    `━━━━━━━━━━━━━━━━━━━━━━\n` +
    `📄 URLs Processed   │ ${s.totalUrlsProcessed.toLocaleString()}\n` +
    `👥 Unique Users     │ ${s.uniqueUsers}\n` +
    `📅 Today's Count    │ ${s.todayCount.toLocaleString()}\n` +
    `━━━━━━━━━━━━━━━━━━━━━━\n` +
    `🔥 Powered by Firecrawl.dev\n` +
    `\`\`\``,
    { parse_mode: "Markdown" }
  );
});

// ─── /history ─────────────────────────────────────────────────────────────────
bot.onText(/\/history/, async (msg) => {
  const chatId = msg.chat.id;
  const entries = getUserHistory(msg.from?.id ?? chatId);

  if (entries.length === 0) {
    await bot.sendMessage(chatId, "📭 No history yet. Analyze a URL first!");
    return;
  }

  const lines = [`📋 *Your Last ${entries.length} Analyses*\n`];
  entries.forEach((e, i) => {
    const date = new Date(e.timestamp).toLocaleString("en-US", {
      month: "short", day: "numeric", hour: "2-digit", minute: "2-digit",
    });
    const modeIcon = e.mode === "single" ? "🔹" : e.mode === "batch" ? "🔸" : "🌐";
    lines.push(
      `${i + 1}\\. ${modeIcon} \`${escapeMarkdown(truncate(e.url, 50))}\`` +
      `\n   📅 ${escapeMarkdown(date)}` +
      (e.result ? `\n   💡 ${escapeMarkdown(truncate(e.result, 80))}` : "")
    );
  });

  await bot.sendMessage(chatId, lines.join("\n"), { parse_mode: "MarkdownV2" });
});

// ─── /credits ─────────────────────────────────────────────────────────────────
bot.onText(/\/credits/, async (msg) => {
  await bot.sendMessage(
    msg.chat.id,
    `💳 *Firecrawl Hobby Plan Limits*\n\n` +
    `• Total pages: *3,000 / month*\n` +
    `• Concurrent: *~5 at a time*\n` +
    `• Rate limit: *~20 req / min*\n\n` +
    `1,000 pages = *33%* of monthly quota\n` +
    `Batch: 100 URLs/chunk with 2s cooldown\n` +
    `Crawl: auto follows internal links`,
    { parse_mode: "Markdown" }
  );
});

// ─── /crawl <url> [limit] ─────────────────────────────────────────────────────
bot.onText(/\/crawl (.+)/, async (msg, match) => {
  const chatId = msg.chat.id;
  const userId = msg.from?.id ?? chatId;
  const parts = (match?.[1] ?? "").trim().split(/\s+/);
  const rawUrl = parts[0];
  const limit = Math.min(parseInt(parts[1] ?? "100", 10) || 100, 1000);

  const normalized = normalizeUrl(rawUrl);
  if (!isValidUrl(normalized)) {
    await bot.sendMessage(chatId, "⚠️ Invalid URL. Usage: `/crawl https://site.com 200`", { parse_mode: "Markdown" });
    return;
  }

  const statusMsg = await bot.sendMessage(
    chatId,
    `🕷️ *Crawling* \`${truncate(normalized, 50)}\`\nLimit: ${limit} pages — please wait...`,
    { parse_mode: "Markdown" }
  );

  try {
    const stats = await crawlSiteWithFirecrawl(normalized, limit);

    const lines = [
      `🌐 *Crawl Complete*`,
      ``,
      `🔗 URL: \`${truncate(normalized, 50)}\``,
      `📄 Pages found: \`${stats.pagesFound}\``,
      `✅ Pages scraped: \`${stats.pagesScraped}\``,
      `📝 Total words: \`${stats.totalWords.toLocaleString()}\``,
    ];

    if (stats.sampleTitles.length > 0) {
      lines.push(``, `*Sample pages:*`);
      stats.sampleTitles.forEach((t, i) => lines.push(`${i + 1}. ${truncate(t, 60)}`));
    }

    if (stats.topKeywords.length > 0) {
      lines.push(``, `*Top keywords:*`);
      lines.push(stats.topKeywords.join(", "));
    }

    await bot.editMessageText(lines.join("\n"), {
      chat_id: chatId,
      message_id: statusMsg.message_id,
      parse_mode: "Markdown",
    });

    recordAnalysis(
      userId, normalized, "crawl", stats.pagesFound,
      `${stats.pagesFound} pages, ${stats.totalWords.toLocaleString()} words`
    );
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unexpected error.";
    console.error(`[Bot] Crawl failed for ${normalized}:`, message);
    await bot.editMessageText(`❌ *Crawl failed*\n\n${message}`, {
      chat_id: chatId,
      message_id: statusMsg.message_id,
      parse_mode: "Markdown",
    });
  }
});

// ─── Message handler: single URL or batch ────────────────────────────────────
bot.on("message", async (msg) => {
  const chatId = msg.chat.id;
  const userId = msg.from?.id ?? chatId;
  const text = msg.text?.trim();

  if (!text || text.startsWith("/")) return;

  const lines = text.split(/[\n,]+/).map(l => l.trim()).filter(Boolean);
  const urls = lines.map(normalizeUrl).filter(isValidUrl);

  if (urls.length === 0) {
    await bot.sendMessage(
      chatId,
      "⚠️ No valid URL found. Send a URL like `https://example.com` or multiple URLs on separate lines.",
      { parse_mode: "Markdown" }
    );
    return;
  }

  // ── Single URL ──
  if (urls.length === 1) {
    const processingMsg = await bot.sendMessage(chatId, "⏳ Analyzing URL, please wait...");
    try {
      const result = await scrapeWithFirecrawl(urls[0]);
      const keywords = extractKeywords(result);
      const wordCount = result.markdown ? result.markdown.split(/\s+/).length : undefined;
      const summary = result.markdown ? generateSummary(result.markdown) : null;

      const reply = formatAnalysisMessage({
        title: result.title,
        url: urls[0],
        description: result.description,
        summary,
        keywords,
        wordCount,
      });

      await bot.editMessageText(reply, {
        chat_id: chatId,
        message_id: processingMsg.message_id,
        parse_mode: "MarkdownV2",
      });

      const summary2 = [
        wordCount ? `${wordCount} words` : null,
        keywords.length ? `keywords: ${keywords.slice(0, 3).join(", ")}` : null,
      ].filter(Boolean).join(", ");

      recordAnalysis(userId, urls[0], "single", 1, summary2);
    } catch (err) {
      const message = err instanceof Error ? err.message : "Unexpected error.";
      console.error(`[Bot] Single scrape failed:`, message);
      await bot.editMessageText(`❌ *Analysis failed*\n\n${message}`, {
        chat_id: chatId,
        message_id: processingMsg.message_id,
        parse_mode: "Markdown",
      });
    }
    return;
  }

  // ── Batch mode ──
  const totalChunks = Math.ceil(urls.length / 100);
  const statusMsg = await bot.sendMessage(
    chatId,
    `📦 *Batch mode: ${urls.length} URLs*\n${totalChunks} chunk(s) — starting...`,
    { parse_mode: "Markdown" }
  );

  try {
    let lastUpdate = "";
    const results = await batchScrapeWithFirecrawl(urls, async (done, total) => {
      const text = `📦 *Batch progress: ${done}/${total} URLs processed*`;
      if (text !== lastUpdate) {
        lastUpdate = text;
        await bot.editMessageText(text, {
          chat_id: chatId,
          message_id: statusMsg.message_id,
          parse_mode: "Markdown",
        }).catch(() => {});
      }
    });

    const successful = results.filter(r => r.markdown);
    const failed = results.length - successful.length;
    let totalWords = 0;
    const allKeywords: string[] = [];

    for (const r of successful) {
      if (r.markdown) totalWords += r.markdown.split(/\s+/).length;
      allKeywords.push(...extractKeywords(r));
    }

    const topKeywords = [...new Map(
      allKeywords.map(k => [k, allKeywords.filter(x => x === k).length])
    ).entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 10)
      .map(([k]) => k);

    const sampleLines = successful.slice(0, 3).map(
      r => `• *${truncate(r.title || "Untitled", 40)}*\n  \`${truncate(r.url, 55)}\``
    );

    const lines = [
      `✅ *Batch Complete*`,
      ``,
      `📄 Total: \`${urls.length}\`  ✅ Scraped: \`${successful.length}\`` +
        (failed > 0 ? `  ❌ Failed: \`${failed}\`` : ""),
      `📝 Total words: \`${totalWords.toLocaleString()}\``,
      sampleLines.length > 0 ? `\n*Sample results:*\n${sampleLines.join("\n")}` : "",
      topKeywords.length > 0 ? `\n*Top keywords:*\n${topKeywords.join(", ")}` : "",
    ].filter(l => l !== "").join("\n");

    await bot.editMessageText(lines, {
      chat_id: chatId,
      message_id: statusMsg.message_id,
      parse_mode: "Markdown",
    });

    recordAnalysis(
      userId, urls[0], "batch", urls.length,
      `${successful.length}/${urls.length} scraped, ${totalWords.toLocaleString()} words`
    );
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unexpected error.";
    console.error(`[Bot] Batch failed:`, message);
    await bot.editMessageText(`❌ *Batch failed*\n\n${message}`, {
      chat_id: chatId,
      message_id: statusMsg.message_id,
      parse_mode: "Markdown",
    });
  }
});

// ─── Polling error ────────────────────────────────────────────────────────────
bot.on("polling_error", (err) => {
  console.error("[Bot] Polling error:", err.message);
});

console.log("[Bot] Ready — Single / Batch / Crawl / Ping / Status / Stats / History active.");

// ─── Helpers ──────────────────────────────────────────────────────────────────
function extractKeywords(result: { markdown: string | null; keywords: string | string[] | null }): string[] {
  if (result.keywords) {
    const kw = result.keywords;
    if (Array.isArray(kw)) return kw.slice(0, 8);
    if (typeof kw === "string") return kw.split(/[,;]+/).map(k => k.trim()).filter(Boolean).slice(0, 8);
  }
  if (!result.markdown) return [];
  const words = result.markdown
    .toLowerCase()
    .replace(/[^a-z\s]/g, " ")
    .split(/\s+/)
    .filter(w => w.length > 4);
  const freq = new Map<string, number>();
  for (const w of words) freq.set(w, (freq.get(w) ?? 0) + 1);
  return [...freq.entries()].sort((a, b) => b[1] - a[1]).slice(0, 8).map(([w]) => w);
}

function generateSummary(markdown: string): string {
  const sentences = markdown
    .replace(/#+\s/g, "")
    .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
    .split(/(?<=[.!?])\s+/)
    .map(s => s.trim())
    .filter(s => s.length > 20);
  return truncate(sentences.slice(0, 3).join(" "), 400);
}
