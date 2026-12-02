import { resolveChatAttachmentMime } from '../../../shared/chat-attachment-formats';

export function readAttachmentAsDataUrl(
  file: File,
  onLoaded: (dataUrl: string) => void,
): void {
  const reader = new FileReader();
  reader.onload = () => {
    onLoaded(String(reader.result || ''));
  };
  const mimeType = resolveChatAttachmentMime(file);
  reader.readAsDataURL(mimeType === file.type ? file : file.slice(0, file.size, mimeType));
}
