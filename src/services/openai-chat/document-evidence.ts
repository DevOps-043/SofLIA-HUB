import type { ResponseInputFile } from 'openai/resources/responses/responses';
import { chatDocumentFormat } from '../../shared/chat-attachment-formats';
import type { MediaEnvelope, MediaRejection } from '../../shared/multimodal-input';

// Las imágenes tienen su propio presupuesto. Ambos dejan margen para el historial y las herramientas en IPC.
const MAX_DOCUMENT_CHARS = 12_000_000;
const MAX_DOCUMENTS = 16;
const DATA_HEADER = /^data:([\w.+-]+\/[\w.+-]+)(?:;charset=[\w.-]+)?;base64,/i;
const BASE64 = /^(?:[A-Za-z0-9+/]+={0,2})$/;

export function projectDocumentEvidence(attachments: string[]) {
  const files: ResponseInputFile[] = [];
  const visualInputs: string[] = [];
  const rejected: MediaRejection[] = [];
  const sent: MediaEnvelope['sent'] = [];
  let remaining = MAX_DOCUMENT_CHARS;

  for (const attachment of attachments) {
    const header = DATA_HEADER.exec(attachment);
    if (!header || header[1].toLowerCase().startsWith('image/')) {
      visualInputs.push(attachment);
      continue;
    }

    const format = chatDocumentFormat(header[1].toLowerCase());
    if (!format) {
      rejected.push({ reason: 'formato-no-admitido', detail: 'El formato de un documento adjunto no es compatible.' });
      continue;
    }
    if (files.length >= MAX_DOCUMENTS || attachment.length > remaining) {
      rejected.push({ reason: 'presupuesto-del-turno', detail: 'Un documento adjunto supera el máximo de 16 documentos o el presupuesto de 12 MB codificados del turno.' });
      continue;
    }
    const payload = attachment.slice(header[0].length);
    if (!payload.length) {
      rejected.push({ reason: 'medio-vacio', detail: 'Un documento adjunto está vacío.' });
      continue;
    }
    if (payload.length % 4 !== 0 || !BASE64.test(payload)) {
      rejected.push({ reason: 'formato-no-admitido', detail: 'Un documento adjunto no se pudo leer.' });
      continue;
    }

    files.push({ type: 'input_file', filename: `adjunto-${files.length + 1}.${format.extension}`, file_data: `data:${format.mimeType};base64,${payload}` });
    remaining -= attachment.length;
    sent.push({ kind: 'inline', mimeType: format.mimeType });
  }

  return { files, visualInputs, rejected, sent };
}
