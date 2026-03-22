#!/usr/bin/env bash
set -euo pipefail

export NVM_DIR="/root/.nvm"
if [ -s "$NVM_DIR/nvm.sh" ]; then
  . "$NVM_DIR/nvm.sh"
fi

BACKUP_SCRIPT_DIR="/root/backup_snapshot"
BACKUP_ROOT="/root/wechat_backup"
LOG_DIR="$BACKUP_ROOT/logs"
LOG_FILE="$LOG_DIR/backup-$(date +%F).log"

mkdir -p "$LOG_DIR"

{
  echo "[$(date '+%Y-%m-%d %H:%M:%S')] backup start"
  cd "$BACKUP_SCRIPT_DIR"
  npm run backup:all
  npm run backup:cleanup
  echo "[$(date '+%Y-%m-%d %H:%M:%S')] backup done"
} >> "$LOG_FILE" 2>&1
