const fs = require('node:fs');
const path = require('node:path');
const { signingConfiguration, runSigning, unsignedWindowsRelease } = require('./scripts/windows-signing.cjs');
const { version } = require('./package.json');
const base = './electron-builder.json5';

function descriptorFor(file) {
  const descriptor = JSON.parse(fs.readFileSync(path.join(__dirname, 'voice-engine', file), 'utf8'));
  if (descriptor.version !== version) throw new Error('El motor preparado no corresponde a esta versión. Ejecuta voice:prepare.');
  return descriptor;
}

if (unsignedWindowsRelease(version)) {
  const { sha256 } = descriptorFor('unsigned-release.json');
  if (typeof sha256 !== 'string' || !/^[a-f0-9]{64}$/u.test(sha256)) throw new Error('Huella del motor de voz inválida.');
  module.exports = {
    extends: base,
    extraMetadata: { sofliaVoiceEngine: { version, sha256 } },
    win: { signExecutable: false, forceCodeSigning: false },
  };
} else {
  const { publisher } = signingConfiguration();
  descriptorFor('descriptor.json');
  const verified = runSigning('VerifyFile', path.join(__dirname, 'voice-engine/Soflia-Voice-Engine.exe'), { requirePublisher: true });
  module.exports = {
    extends: base,
    extraMetadata: { sofliaVoiceEngine: { version, subject: verified.subject } },
    win: {
      signtoolOptions: { publisherName: publisher },
      extraResources: [{ from: 'voice-engine', to: 'voice-engine', filter: ['Soflia-Voice-Engine.exe'] }],
    },
  };
}
