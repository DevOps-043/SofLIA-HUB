import fs from 'node:fs/promises';

export async function localProjectRoot(root: string | undefined): Promise<string | null> {
  if (!root) return null;
  try {
    const stat = await fs.lstat(root);
    return stat.isDirectory() && !stat.isSymbolicLink() && await fs.realpath(root) === root ? root : null;
  } catch (error) {
    if (['ENOENT', 'ENOTDIR'].includes((error as NodeJS.ErrnoException).code ?? '')) return null;
    throw error;
  }
}
