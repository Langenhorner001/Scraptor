import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DATA_DIR = path.join(__dirname, "..", "data");
const STATS_FILE = path.join(DATA_DIR, "stats.json");
const HISTORY_FILE = path.join(DATA_DIR, "history.json");

const MAX_HISTORY_PER_USER = 15;

interface GlobalStats {
  totalAnalyses: number;
  totalBatches: number;
  totalCrawls: number;
  totalUrlsProcessed: number;
  uniqueUsers: string[];
  dailyCounts: Record<string, number>; // "YYYY-MM-DD" -> count
}

interface UserHistory {
  [userId: string]: HistoryEntry[];
}

export interface HistoryEntry {
  url: string;
  mode: "single" | "batch" | "crawl";
  timestamp: string;
  result: string; // short summary like "wordCount: 220, keywords: react, node"
}

function ensureDataDir() {
  if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
}

function readStats(): GlobalStats {
  ensureDataDir();
  try {
    return JSON.parse(fs.readFileSync(STATS_FILE, "utf8"));
  } catch {
    return {
      totalAnalyses: 0,
      totalBatches: 0,
      totalCrawls: 0,
      totalUrlsProcessed: 0,
      uniqueUsers: [],
      dailyCounts: {},
    };
  }
}

function writeStats(stats: GlobalStats) {
  ensureDataDir();
  fs.writeFileSync(STATS_FILE, JSON.stringify(stats, null, 2));
}

function readHistory(): UserHistory {
  ensureDataDir();
  try {
    return JSON.parse(fs.readFileSync(HISTORY_FILE, "utf8"));
  } catch {
    return {};
  }
}

function writeHistory(history: UserHistory) {
  ensureDataDir();
  fs.writeFileSync(HISTORY_FILE, JSON.stringify(history, null, 2));
}

function todayKey(): string {
  return new Date().toISOString().slice(0, 10);
}

// ─── Public API ───────────────────────────────────────────────────────────────

export function recordAnalysis(
  userId: string | number,
  url: string,
  mode: "single" | "batch" | "crawl",
  urlCount: number,
  resultSummary: string
) {
  const uid = String(userId);
  const stats = readStats();

  if (!stats.uniqueUsers.includes(uid)) stats.uniqueUsers.push(uid);

  if (mode === "single") stats.totalAnalyses++;
  else if (mode === "batch") stats.totalBatches++;
  else if (mode === "crawl") stats.totalCrawls++;

  stats.totalUrlsProcessed += urlCount;

  const today = todayKey();
  stats.dailyCounts[today] = (stats.dailyCounts[today] ?? 0) + urlCount;

  writeStats(stats);

  // history
  const history = readHistory();
  if (!history[uid]) history[uid] = [];
  history[uid].unshift({
    url,
    mode,
    timestamp: new Date().toISOString(),
    result: resultSummary,
  });
  history[uid] = history[uid].slice(0, MAX_HISTORY_PER_USER);
  writeHistory(history);
}

export function getGlobalStats() {
  const stats = readStats();
  const today = todayKey();
  return {
    totalAnalyses: stats.totalAnalyses,
    totalBatches: stats.totalBatches,
    totalCrawls: stats.totalCrawls,
    totalUrlsProcessed: stats.totalUrlsProcessed,
    uniqueUsers: stats.uniqueUsers.length,
    todayCount: stats.dailyCounts[today] ?? 0,
  };
}

export function getUserHistory(userId: string | number): HistoryEntry[] {
  const history = readHistory();
  return history[String(userId)] ?? [];
}
