#!/bin/bash
# ╔══════════════════════════════════════════════════╗
# ║      Scraptor Bot — AWS EC2 Setup Script         ║
# ║   Ubuntu 22.04 / 24.04 LTS                       ║
# ╚══════════════════════════════════════════════════╝
set -e

RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
CYAN='\033[0;36m'
NC='\033[0m'

info()    { echo -e "${CYAN}[INFO]${NC}  $1"; }
success() { echo -e "${GREEN}[OK]${NC}    $1"; }
warn()    { echo -e "${YELLOW}[WARN]${NC}  $1"; }
error()   { echo -e "${RED}[ERROR]${NC} $1"; exit 1; }

echo -e "${BLUE}"
echo "╔══════════════════════════════════════════════════╗"
echo "║        Scraptor — EC2 Setup                      ║"
echo "║        Powered by Firecrawl.dev 🔥               ║"
echo "╚══════════════════════════════════════════════════╝"
echo -e "${NC}"

# ── 0. Root check ─────────────────────────────────────
if [[ $EUID -ne 0 ]]; then
  error "Run this script as root: sudo bash setup.sh"
fi

# ── 1. System update ──────────────────────────────────
info "Updating system packages..."
apt-get update -qq && apt-get upgrade -y -qq
success "System updated"

# ── 2. Install dependencies ───────────────────────────
info "Installing build tools and git..."
apt-get install -y -qq git curl wget build-essential ca-certificates gnupg
success "Dependencies installed"

# ── 3. Install Node.js 20 LTS ─────────────────────────
info "Installing Node.js 20 LTS..."
curl -fsSL https://deb.nodesource.com/setup_20.x | bash - > /dev/null 2>&1
apt-get install -y -qq nodejs
NODE_VER=$(node --version)
success "Node.js installed: $NODE_VER"

# ── 4. Install pnpm ───────────────────────────────────
info "Installing pnpm..."
npm install -g pnpm --silent
PNPM_VER=$(pnpm --version)
success "pnpm installed: $PNPM_VER"

# ── 5. Clone / update repo ────────────────────────────
REPO_DIR="/opt/scraptor"
REPO_URL="https://github.com/hiaistudent-jpg/ST-CHECKER-BOT.git"

if [ -d "$REPO_DIR/.git" ]; then
  info "Repo already exists — pulling latest..."
  git -C "$REPO_DIR" pull --rebase
else
  info "Cloning repository to $REPO_DIR..."
  git clone "$REPO_URL" "$REPO_DIR"
fi
success "Repository ready at $REPO_DIR"

# ── 6. Install Node dependencies ──────────────────────
info "Installing project dependencies..."
cd "$REPO_DIR"
pnpm install --frozen-lockfile --silent
success "Dependencies installed"

# ── 7. Environment variables ──────────────────────────
echo ""
echo -e "${YELLOW}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${NC}"
echo -e "${YELLOW}  CONFIGURATION — enter your credentials below      ${NC}"
echo -e "${YELLOW}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${NC}"

read -rp "$(echo -e "${CYAN}Enter TELEGRAM_BOT_TOKEN:${NC} ")" BOT_TOKEN
read -rp "$(echo -e "${CYAN}Enter FIRECRAWL_API_KEY:${NC}  ")" FIRECRAWL_KEY

if [[ -z "$BOT_TOKEN" || -z "$FIRECRAWL_KEY" ]]; then
  error "Both TELEGRAM_BOT_TOKEN and FIRECRAWL_API_KEY are required."
fi

# Write .env
cat > "$REPO_DIR/.env" <<EOF
TELEGRAM_BOT_TOKEN=$BOT_TOKEN
FIRECRAWL_API_KEY=$FIRECRAWL_KEY
NODE_ENV=production
EOF
chmod 600 "$REPO_DIR/.env"
success ".env file created (chmod 600)"

# ── 8. Create systemd service ─────────────────────────
info "Creating systemd service..."

cat > /etc/systemd/system/scraptor.service <<EOF
[Unit]
Description=Scraptor Telegram Bot
After=network.target
Wants=network-online.target

[Service]
Type=simple
User=ubuntu
WorkingDirectory=$REPO_DIR/artifacts/telegram-bot
EnvironmentFile=$REPO_DIR/.env
ExecStart=$(which pnpm) run start
Restart=always
RestartSec=10
StandardOutput=journal
StandardError=journal
SyslogIdentifier=url-intel-bot

[Install]
WantedBy=multi-user.target
EOF

# ── 9. Enable & start ─────────────────────────────────
systemctl daemon-reload
systemctl enable scraptor
systemctl start scraptor
sleep 3

STATUS=$(systemctl is-active scraptor)
if [[ "$STATUS" == "active" ]]; then
  success "Service is running!"
else
  warn "Service status: $STATUS — check logs below"
fi

# ── 10. Final summary ─────────────────────────────────
echo ""
echo -e "${GREEN}╔══════════════════════════════════════════════════╗${NC}"
echo -e "${GREEN}║            ✅ SETUP COMPLETE!                     ║${NC}"
echo -e "${GREEN}╚══════════════════════════════════════════════════╝${NC}"
echo ""
echo -e "  ${CYAN}Useful commands:${NC}"
echo -e "  systemctl status  scraptor   # check status"
echo -e "  systemctl restart scraptor   # restart bot"
echo -e "  systemctl stop    scraptor   # stop bot"
echo -e "  journalctl -u scraptor -f   # live logs"
echo ""
echo -e "  ${YELLOW}Bot starts automatically on reboot.${NC}"
echo -e "  ${YELLOW}Logs: journalctl -u scraptor${NC}"
echo ""
