import { app } from 'electron';
import { readFileSync, renameSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { createLogger } from '../utils/logger';

export const DESKTOP_SESSION_IDLE_MS = 7 * 24 * 60 * 60 * 1_000;
const ACTIVITY_WRITE_INTERVAL_MS = 60_000;
const log = createLogger('desktop-session-activity');

export function createDesktopSessionActivity({ read, write, now, expire }: {
  read: () => number | null;
  write: (stamp: number) => void;
  now: () => number;
  expire: () => void;
}) {
  let lastActivity = read();
  let lastSaved = lastActivity;
  let expired = false;
  let timer: ReturnType<typeof setTimeout> | undefined;

  function check(): boolean {
    if (!expired && lastActivity !== null && now() - lastActivity >= DESKTOP_SESSION_IDLE_MS) {
      expired = true;
      expire();
    }
    return expired;
  }

  function schedule(): void {
    clearTimeout(timer);
    if (expired || lastActivity === null) return;
    timer = setTimeout(() => { if (!check()) schedule(); },
      Math.min(DESKTOP_SESSION_IDLE_MS, Math.max(1, lastActivity + DESKTOP_SESSION_IDLE_MS - now())));
    timer.unref();
  }

  function save(): void {
    if (lastActivity === null || lastActivity === lastSaved) return;
    try {
      write(lastActivity);
      lastSaved = lastActivity;
    } catch {
      log.warn('No se pudo guardar la última actividad.');
    }
  }

  return {
    start() { if (!check()) schedule(); },
    check,
    authenticated(restarted = false) {
      if (!restarted && !expired && lastActivity !== null) return;
      expired = false;
      lastActivity = now();
      save();
      schedule();
    },
    record() {
      if (check() || lastActivity === null) return;
      lastActivity = now();
      if (lastSaved === null || lastActivity - lastSaved >= ACTIVITY_WRITE_INTERVAL_MS) save();
    },
    flush() { if (!check()) save(); },
    dispose() { clearTimeout(timer); },
  };
}

export function createPersistedDesktopSessionActivity(expire: () => void) {
  const file = path.join(app.getPath('userData'), 'desktop-session-activity');
  return createDesktopSessionActivity({
    now: Date.now,
    expire,
    read() {
      try {
        const stamp = Number(readFileSync(file, 'utf8'));
        return Number.isSafeInteger(stamp) && stamp > 0 ? stamp : 0;
      } catch (error) {
        if ((error as NodeJS.ErrnoException).code === 'ENOENT') return null;
        log.warn('No se pudo leer la última actividad.');
        return 0;
      }
    },
    write(stamp) {
      const temporary = `${file}.tmp`;
      writeFileSync(temporary, String(stamp), { mode: 0o600 });
      renameSync(temporary, file);
    },
  });
}
