#!/usr/bin/env bash
set -euo pipefail

CRON_LINE="15 3 * * * /root/backup_snapshot/run_backup.sh"
TMP_CRON_FILE="$(mktemp)"

crontab -l 2>/dev/null | grep -v "/root/backup_snapshot/run_backup.sh" > "$TMP_CRON_FILE" || true
echo "$CRON_LINE" >> "$TMP_CRON_FILE"
crontab "$TMP_CRON_FILE"
rm -f "$TMP_CRON_FILE"

crontab -l
