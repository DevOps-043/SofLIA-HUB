const fs = require('node:fs');
const path = require('node:path');
const { TOOLS_RUNTIME_FILES, pythonExecutable, validateRuntime } = require('./python-runtime-support.cjs');
const { unsignedWindowsRelease } = require('./windows-signing.cjs');

module.exports = async function verifyPackagedPython(context) {
  const platform = context.electronPlatformName;
  const productFilename = context.packager.appInfo.productFilename;
  const resourcesDir = platform === 'darwin'
    ? path.join(context.appOutDir, `${productFilename}.app`, 'Contents', 'Resources')
    : path.join(context.appOutDir, 'resources');
  const runtimeDir = path.join(resourcesDir, 'python');
  const executable = pythonExecutable(runtimeDir, platform);
  const sidecar = path.join(resourcesDir, 'python-sidecar', 'main.py');
  const toolsSidecar = path.join(resourcesDir, 'python-tools', 'main.py');
  const model = path.join(resourcesDir, 'models', 'vosk-model-small-es-0.42');

  for (const requiredPath of [executable, sidecar, ...TOOLS_RUNTIME_FILES.map(file => path.join(path.dirname(toolsSidecar), file)),
    ...['conf/model.conf', 'am/final.mdl', 'graph/HCLr.fst'].map(file => path.join(model, file))]) {
    const stat = fs.existsSync(requiredPath) ? fs.statSync(requiredPath) : null;
    if (!stat?.isFile() || stat.size === 0) {
      throw new Error(`[Instalador] Recurso Python ausente o incompleto: ${requiredPath}`);
    }
  }

  if (platform === 'win32' && unsignedWindowsRelease(context.packager.appInfo.version)) {
    const { hashVoiceEngine } = await import('../electron/python/voice-engine-integrity.ts');
    const expected = context.packager.config.extraMetadata?.sofliaVoiceEngine?.sha256;
    if (await hashVoiceEngine(resourcesDir) !== expected) throw new Error('[Instalador] La huella del motor de voz empaquetado no coincide.');
    console.log('[Instalador] SHA-256 del motor de voz empaquetado verificado.');
  }

  // La misma compuerta de preparación comprueba versión, pip, voz y documentos.
  validateRuntime(runtimeDir, platform, path.dirname(toolsSidecar));
  console.log(`[Instalador] Runtime Python y ambos sidecars verificados: ${executable}`);
};
