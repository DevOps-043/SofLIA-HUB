import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { app } from 'electron';
import { ensurePackagedVoiceEngine } from '../python/signed-engine';
import { hashVoiceEngine } from '../python/voice-engine-integrity';

const { execute } = vi.hoisted(() => ({ execute: vi.fn() }));
vi.mock('node:child_process', () => ({ execFile: execute }));
const { unsignedWindowsRelease } = createRequire(import.meta.url)(path.resolve('scripts/windows-signing.cjs'));

const platform = Object.getOwnPropertyDescriptor(process, 'platform')!;
const resources = Object.getOwnPropertyDescriptor(process, 'resourcesPath');
const packaged = Object.getOwnPropertyDescriptor(app, 'isPackaged')!;
let root: string;

beforeEach(() => {
  root = fs.mkdtempSync(path.join(os.tmpdir(), 'soflia-voice-integrity-'));
  Object.defineProperty(process, 'platform', { ...platform, value: 'win32' });
  Object.defineProperty(process, 'resourcesPath', { configurable: true, value: root });
  Object.defineProperty(app, 'isPackaged', { ...packaged, value: true });
  vi.mocked(app.getAppPath).mockReturnValue(root);
  vi.mocked(app.getVersion).mockReturnValue('1.0.0');
  execute.mockImplementation((_file, _args, _options, callback) => callback(null, 'voice-engine-ready', ''));
});

afterEach(() => {
  Object.defineProperty(process, 'platform', platform);
  Object.defineProperty(app, 'isPackaged', packaged);
  if (resources) Object.defineProperty(process, 'resourcesPath', resources);
  else Reflect.deleteProperty(process, 'resourcesPath');
  vi.restoreAllMocks();
  execute.mockReset();
  fs.rmSync(root, { recursive: true });
});

function write(relative: string, content: string): void {
  const destination = path.join(root, relative);
  fs.mkdirSync(path.dirname(destination), { recursive: true });
  fs.writeFileSync(destination, content);
}

async function packageEngine(): Promise<void> {
  write('python/python.exe', 'intérprete de prueba');
  write('python/Lib/dependencia.py', 'módulo local');
  write('python-sidecar/main.py', 'sidecar local');
  write('models/vosk-model-small-es-0.42/am/final.mdl', 'modelo local');
  const sha256 = await hashVoiceEngine(root);
  write('package.json', JSON.stringify({ sofliaVoiceEngine: { version: '1.0.0', sha256 } }));
}

describe('excepción de distribución Windows 1.0.0', () => {
  it('exige la versión y el destino exactos con opción explícita de distribución', () => {
    const explicit = { SOFLIA_UNSIGNED_WINDOWS_RELEASE: '1.0.0' };
    expect(unsignedWindowsRelease('1.0.0', {}, 'win32')).toBe(false);
    expect(unsignedWindowsRelease('1.0.0', explicit, 'win32')).toBe(true);
    expect(() => unsignedWindowsRelease('1.0.1', explicit, 'win32')).toThrow();
    expect(() => unsignedWindowsRelease('1.0.0', explicit, 'linux')).toThrow();
    expect(() => unsignedWindowsRelease('1.0.0', { ...explicit, SOFLIA_UNSIGNED_QA: '1' }, 'win32')).toThrow();
  });

  it('utiliza únicamente el intérprete empaquetado con una huella válida', async () => {
    await packageEngine();
    await expect(ensurePackagedVoiceEngine()).resolves.toBe(root);
    expect(execute).toHaveBeenCalledOnce();
    expect(execute.mock.calls[0][0]).toBe(path.join(root, 'python/python.exe'));
    expect(execute.mock.calls[0][1]).toEqual(['-I', '-B', '-c', expect.any(String)]);
  });

  it.each([
    ['python/Lib/dependencia.py', 'módulo alterado'],
    ['python/Lib/ajeno.py', 'módulo nuevo'],
    ['python-sidecar/main.py', 'sidecar alterado'],
  ])('rechaza %s fuera de la huella sin ejecutar Python ni el reparador', async (file, content) => {
    await packageEngine();
    write(file, content);
    await expect(ensurePackagedVoiceEngine()).rejects.toThrow('voice_engine_untrusted');
    expect(execute).not.toHaveBeenCalled();
  });

  it('rechaza una huella de 1.0.0 en una compilación posterior', async () => {
    await packageEngine();
    vi.mocked(app.getVersion).mockReturnValue('1.0.1');
    await expect(ensurePackagedVoiceEngine()).rejects.toThrow('voice_engine_untrusted');
    expect(execute).not.toHaveBeenCalled();
  });
});
