# 🦅 Scraptor

<div align="center">

[![Node.js](https://img.shields.io/badge/Node.js-20_LTS-339933?style=for-the-badge&logo=node.js&logoColor=white)](https://nodejs.org)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.x-3178C6?style=for-the-badge&logo=typescript&logoColor=white)](https://typescriptlang.org)
[![Telegram](https://img.shields.io/badge/Telegram-Bot-26A5E4?style=for-the-badge&logo=telegram&logoColor=white)](https://core.telegram.org/bots)
[![Firecrawl](https://img.shields.io/badge/Firecrawl.dev-Powered-FF6B35?style=for-the-badge)](https://firecrawl.dev)
[![Platform](https://img.shields.io/badge/Platform-Replit_%7C_AWS_EC2-orange?style=for-the-badge)](https://replit.com)
[![License](https://img.shields.io/badge/License-MIT-green?style=for-the-badge)](LICENSE)

**Hunt any URL. Extract SEO metadata, readability scores, keywords, and deep page insights — right inside Telegram.**

*Powered by [Firecrawl.dev](https://firecrawl.dev) 🔥*

</div>

---

## ✨ Features

| Feature | Description |
|--------|-------------|
| 🦅 **Single URL Analysis** | Paste any URL → get title, summary, top keywords, word count |
| 📦 **Batch Mode** | Send 100s of URLs at once — processed in 100-URL chunks with rate-limit safety |
| 🌐 **Full Site Crawl** | `/crawl <url> [limit]` — follows all internal links, aggregates keywords |
| 🏓 **Ping** | Real-time latency check with quality indicator |
| 🤖 **Status** | Uptime, memory, mode, and live usage stats |
| 📊 **Stats** | Global breakdown — single, batch, crawl counts + total URLs |
| 📋 **History** | Your last 15 hunted URLs with timestamps |
| 💳 **Credits** | Firecrawl Hobby plan limits at a glance |
| 🔄 **Auto-restart** | systemd service keeps Scraptor alive on AWS EC2 |

---

## 📸 Preview

```
/start
  🦅 Welcome to Scraptor!

  Scraping Commands:
  • Send a URL → single page analysis
  • Send multiple URLs (one per line) → batch mode
  • /crawl <url> [limit] → full site crawl

  Utility Commands:
  /ping /status /stats /history /credits /help

  Powered by Firecrawl.dev 🔥

/ping
  ⚡ Latency  │ 38ms
  📶 Quality  │ Excellent
  ✅ Scraptor is alive & responding

/status
  ╔══════════════════════╗
  ║  🦅 SCRAPTOR STATUS  ║
  ╚══════════════════════╝
  ✅ Status    │ Online
  ⚙️ Mode      │ Polling
  ⏱ Uptime    │ 2h 15m 30s
  💾 Heap      │ 48.2 MB
  ━━━━━━━━━━━━━━━━━━━━━━
  📊 URLs Total │ 1,240
  👥 Users      │ 12
  📅 Today      │ 54 URLs

/stats
  ╔══════════════════════╗
  ║   📊 GLOBAL STATS    ║
  ╚══════════════════════╝
  🔗 Single Analyses  │ 45
  📦 Batch Jobs       │ 8
  🌐 Site Crawls      │ 3
  ━━━━━━━━━━━━━━━━━━━━━━
  📄 URLs Processed   │ 1,240
  👥 Unique Users     │ 12
  📅 Today's Count    │ 54
```

---

## 🚀 Quick Start (Replit)

1. Fork this Replit project
2. Go to **Secrets** tab and add:
   - `TELEGRAM_BOT_TOKEN` — get from [@BotFather](https://t.me/botfather)
   - `FIRECRAWL_API_KEY` — get from [firecrawl.dev](https://firecrawl.dev)
3. The **Telegram Bot** workflow starts automatically

---

## ☁️ AWS EC2 Deployment

### Prerequisites
- Ubuntu 22.04 or 24.04 LTS instance (t3.micro is enough)
- Ports: no inbound ports needed (polling mode)
- Your `TELEGRAM_BOT_TOKEN` and `FIRECRAWL_API_KEY` ready

### One-command setup

```bash
# SSH into your EC2 instance, then:
curl -fsSL https://raw.githubusercontent.com/hiaistudent-jpg/ST-CHECKER-BOT/main/artifacts/telegram-bot/setup.sh | sudo bash
```

Or download and run manually:

```bash
wget https://raw.githubusercontent.com/hiaistudent-jpg/ST-CHECKER-BOT/main/artifacts/telegram-bot/setup.sh
chmod +x setup.sh
sudo bash setup.sh
```

The script will:
- Install Node.js 20 LTS + pnpm
- Clone the repository to `/opt/scraptor`
- Prompt for your credentials and create a secure `.env` (chmod 600)
- Register and start a **systemd service** (`scraptor`) that auto-restarts on crash or reboot

### Useful commands after setup

```bash
# Check status
systemctl status scraptor

# View live logs
journalctl -u scraptor -f

# Restart
systemctl restart scraptor

# Stop
systemctl stop scraptor

# Update to latest version
cd /opt/scraptor && git pull && pnpm install && systemctl restart scraptor
```

---

## 📖 Bot Commands

| Command | Description |
|---------|-------------|
| `/start` | Welcome message + full command list |
| `/help` | Detailed usage guide |
| `/ping` | Measure bot round-trip latency |
| `/status` | Uptime, memory, mode, live stats |
| `/stats` | Global usage breakdown |
| `/history` | Your last 15 hunted URLs |
| `/credits` | Firecrawl Hobby plan limits |
| `/crawl <url> [limit]` | Crawl an entire website |
| *(any URL)* | Analyze a single page |
| *(multiple URLs, one per line)* | Batch analyze up to 1000 URLs |

---

## ⚙️ How Batch Mode Works

```
User sends 300 URLs
       │
       ▼
Split into 3 chunks of 100
       │
  ┌────▼────┐    2s wait    ┌────▼────┐    2s wait    ┌────▼────┐
  │ Chunk 1 │ ──────────── │ Chunk 2 │ ──────────── │ Chunk 3 │
  │ 100 URLs│              │ 100 URLs│              │ 100 URLs│
  └─────────┘              └─────────┘              └─────────┘
       │
       ▼
Summary: 287/300 scraped, 142,000 words, top keywords: react, node...
```

---

## 💳 Firecrawl Hobby Plan Limits

| Metric | Limit |
|--------|-------|
| Pages / month | 3,000 |
| Concurrent requests | ~5 |
| Rate limit | ~20 req / min |

> Scraping 1,000 pages uses ~33% of your monthly quota.

---

## 🛠️ Tech Stack

- **Runtime:** Node.js 20 LTS + TypeScript
- **Bot library:** node-telegram-bot-api
- **Scraping engine:** Firecrawl.dev SDK v4
- **Package manager:** pnpm (monorepo workspace)
- **Persistence:** JSON file store (stats + history)
- **Process manager:** systemd (EC2) / Replit Workflows

---

## 📁 Project Structure

```
artifacts/telegram-bot/
├── src/
│   ├── index.ts       # Main bot — all commands & handlers
│   ├── firecrawl.ts   # Single / Batch / Crawl Firecrawl wrappers
│   ├── utils.ts       # URL validation, formatting, escaping
│   └── store.ts       # JSON persistence for stats & history
├── data/              # Auto-created at runtime
│   ├── stats.json     # Global usage counters
│   └── history.json   # Per-user URL history
├── setup.sh           # AWS EC2 one-command setup
├── package.json
└── README.md
```

---

## 🔐 Security

- Secrets stored in environment variables only — never hardcoded
- `.env` file created with `chmod 600` on EC2
- No inbound ports required (polling mode)

---

<div align="center">

Made with ❤️ · **Scraptor** · Powered by [Firecrawl.dev](https://firecrawl.dev) 🔥

</div>
