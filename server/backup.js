// Automatic backups of the JSON store (DATA_DIR/db.json) — JSON mode only; Postgres has its own backups.
// A minute after start and then every 6 hours the file is copied to DATA_DIR/backups/db-YYYY-MM-DD.json
// (one file per day, mode 600) and only the newest BACKUP_KEEP_DAYS files are kept (default 14).
// Backups live on the same Railway Volume, so they protect against bad writes and accidental deletes,
// not against losing the Volume itself. Set BACKUPS=off to disable.
// Restore: stop the service, copy a backup over DATA_DIR/db.json, start it again.
import fs from 'fs';
import path from 'path';

const NAME_RE = /^db-\d{4}-\d{2}-\d{2}\.json$/;

export function backupNow(dataDir, keep = 14) {
  const src = path.join(dataDir, 'db.json');
  if (!fs.existsSync(src)) return null;   // nothing saved yet
  const dir = path.join(dataDir, 'backups');
  fs.mkdirSync(dir, { recursive: true, mode: 0o700 });
  const file = path.join(dir, `db-${new Date().toISOString().slice(0, 10)}.json`);
  // db.json is replaced atomically (write tmp + rename), so a plain copy always sees a complete file.
  // Copy to a temp name first so a failed copy never replaces a good backup.
  const tmp = file + '.tmp';
  fs.copyFileSync(src, tmp);
  fs.chmodSync(tmp, 0o600);
  fs.renameSync(tmp, file);
  const files = fs.readdirSync(dir).filter((f) => NAME_RE.test(f)).sort();
  for (const f of files.slice(0, Math.max(0, files.length - keep))) fs.unlinkSync(path.join(dir, f));
  return file;
}

export function scheduleBackups(dataDir) {
  if (process.env.BACKUPS === 'off') return;
  const keep = Math.max(1, parseInt(process.env.BACKUP_KEEP_DAYS || '14', 10) || 14);
  const tick = () => {
    try { const f = backupNow(dataDir, keep); if (f) console.log('[backup] saved', path.basename(f)); }
    catch (e) { console.error('[backup] failed:', e.message); }
  };
  setTimeout(tick, 60 * 1000).unref();
  setInterval(tick, 6 * 60 * 60 * 1000).unref();
}
