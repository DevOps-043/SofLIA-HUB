const DOCUMENT_TYPES = new Map([
  ['txt', 'text/plain'],
  ['md', 'text/markdown'],
  ['csv', 'text/csv'],
  ['tsv', 'text/tsv'],
  ['json', 'application/json'],
  ['pdf', 'application/pdf'],
  ['doc', 'application/msword'],
  ['docx', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'],
  ['xls', 'application/vnd.ms-excel'],
  ['xlsx', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'],
]);
const DOCUMENT_EXTENSIONS = new Map([...DOCUMENT_TYPES].map(([extension, mimeType]) => [mimeType, extension]));

export function resolveChatAttachmentMime(file: Pick<File, 'name' | 'type'>): string {
  if (file.type && file.type !== 'application/octet-stream') return file.type;
  const extension = /\.([a-z0-9]+)$/i.exec(file.name)?.[1]?.toLowerCase();
  return (extension && DOCUMENT_TYPES.get(extension)) || file.type;
}

export function chatDocumentFormat(mimeType: string): { mimeType: string; extension: string } | undefined {
  if (mimeType === 'application/csv') return { mimeType: 'text/csv', extension: 'csv' };
  if (mimeType === 'text/tab-separated-values') return { mimeType: 'text/tsv', extension: 'tsv' };
  const extension = DOCUMENT_EXTENSIONS.get(mimeType);
  if (extension) return { mimeType, extension };
  if (mimeType.startsWith('text/')) return { mimeType: 'text/plain', extension: 'txt' };
}
