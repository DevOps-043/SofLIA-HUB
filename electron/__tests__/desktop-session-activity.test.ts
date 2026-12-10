import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createDesktopSessionActivity, DESKTOP_SESSION_IDLE_MS } from '../main/desktop-session-activity';

const start = Date.UTC(2026, 11, 1);

function profile(saved: number | null = null) {
  const expire = vi.fn();
  const write = vi.fn((stamp: number) => { saved = stamp; });
  const reopen = () => {
    const activity = createDesktopSessionActivity({ read: () => saved, write, expire, now: Date.now });
    activity.start();
    return activity;
  };
  return { expire, write, reopen };
}

beforeEach(() => { vi.useFakeTimers(); vi.setSystemTime(start); });
afterEach(() => vi.useRealTimers());

describe('Inactividad del perfil de escritorio', () => {
  it('restaura después de varios días y conserva la actividad al salir', () => {
    const { reopen, expire, write } = profile();
    let activity = reopen();
    activity.authenticated();
    // Esta entrada cae dentro del intervalo de escritura y se guarda al salir.
    vi.setSystemTime(start + 1_000);
    activity.record();
    activity.flush();
    expect(write).toHaveBeenLastCalledWith(start + 1_000);
    activity.dispose();

    vi.setSystemTime(start + DESKTOP_SESSION_IDLE_MS);
    activity = reopen();
    expect(activity.check()).toBe(false);
    expect(expire).not.toHaveBeenCalled();
    vi.setSystemTime(start + 1_000 + DESKTOP_SESSION_IDLE_MS);
    activity.record();
    expect(activity.check()).toBe(true);
    expect(expire).toHaveBeenCalledOnce();
    expect(write).toHaveBeenLastCalledWith(start + 1_000);
    activity.dispose();
  });

  it('caduca al cumplir siete días aunque se publiquen renovaciones automáticas', () => {
    const { reopen, expire, write } = profile(start);
    const activity = reopen();
    vi.advanceTimersByTime(DESKTOP_SESSION_IDLE_MS - 1);
    activity.authenticated();
    expect(write).not.toHaveBeenCalled();
    expect(activity.check()).toBe(false);
    vi.advanceTimersByTime(1);
    expect(activity.check()).toBe(true);
    expect(expire).toHaveBeenCalledOnce();

    activity.authenticated();
    expect(activity.check()).toBe(false);
    expect(write).toHaveBeenCalledWith(start + DESKTOP_SESSION_IDLE_MS);
    activity.dispose();
  });

  it('descarta al arrancar un perfil que superó el plazo durante el apagado', () => {
    const { reopen, expire, write } = profile(start);
    vi.setSystemTime(start + DESKTOP_SESSION_IDLE_MS + 1);
    const activity = reopen();
    expect(activity.check()).toBe(true);
    activity.record();
    expect(expire).toHaveBeenCalledOnce();
    expect(write).not.toHaveBeenCalled();
    activity.dispose();
  });
});
