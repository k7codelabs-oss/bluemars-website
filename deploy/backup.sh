#!/usr/bin/env bash
# Nightly backup: consistent SQLite snapshot + uploads + private files (resumes, sample PDFs), keeps 14 days.
# Install: sudo cp deploy/backup.sh /usr/local/bin/bluemars-backup && sudo chmod +x /usr/local/bin/bluemars-backup
# Cron:    echo "30 2 * * * bluemars /usr/local/bin/bluemars-backup" | sudo tee /etc/cron.d/bluemars-backup
set -euo pipefail
APP=/srv/bluemars/app
DEST=/srv/bluemars/backups
STAMP=$(date +%Y%m%d-%H%M%S)
mkdir -p "$DEST"
# VACUUM INTO makes a consistent copy even while the site is running
node -e "const {DatabaseSync}=require('node:sqlite');new DatabaseSync('$APP/storage/database/app.db').exec(\"VACUUM INTO '$DEST/app-$STAMP.db'\")" 2>/dev/null
tar -czf "$DEST/files-$STAMP.tar.gz" -C "$APP" public/uploads storage/private storage/secret.key
find "$DEST" -type f -mtime +14 -delete
echo "Backup complete: $DEST/*-$STAMP.*"
