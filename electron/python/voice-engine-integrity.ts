import { createHash } from 'node:crypto';
import { createReadStream, lstatSync, readdirSync } from 'node:fs';
import path from 'node:path';

const basicModel = 'models/vosk-model-small-es-0.42';
const resources = [
  ['python', 'python-runtime'],
  ['python-sidecar', 'python/sidecar'],
  [basicModel, basicModel],
] as const;

function excludedSource(root: string, entry: string): boolean {
  const name = path.posix.basename(entry);
  return root === 'python' && entry === '.setup-lock.json'
    || root === 'python-sidecar' && (name === '__pycache__' || name.endsWith('.pyc'));
}

/** La raíz de origen usa los filtros de extraResources. La empaquetada exige el inventario completo. */
export async function hashVoiceEngine(root: string, fromSource = false): Promise<string> {
  const hash = createHash('sha256');

  async function addDirectory(directory: string, resource: string, relative = ''): Promise<void> {
    if (!lstatSync(directory).isDirectory()) throw new Error('Directorio de voz no válido.');
    for (const name of readdirSync(directory).sort()) {
      const entry = relative ? `${relative}/${name}` : name;
      if (fromSource && excludedSource(resource, entry)) continue;
      const file = path.join(directory, name);
      const stat = lstatSync(file);
      if (stat.isDirectory()) {
        await addDirectory(file, resource, entry);
        continue;
      }
      if (!stat.isFile()) throw new Error('El motor de voz contiene una entrada no regular.');
      const fileHash = createHash('sha256');
      for await (const chunk of createReadStream(file)) fileHash.update(chunk);
      hash.update(JSON.stringify([`${resource}/${entry}`, fileHash.digest('hex')]));
    }
  }

  for (const [resource, source] of resources) {
    await addDirectory(path.join(root, fromSource ? source : resource), resource);
  }
  return hash.digest('hex');
}
