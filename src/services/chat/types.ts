/**
 * Tipos de dominio del chat.
 * Sin lógica — solo contratos. Permite que el resto de módulos del paquete
 * dependan de tipos sin importar implementación.
 */

import type { ShareAccessLevel } from '../share-service';
import type { ChatTurnActivity } from '../../shared/chat-turn-activity';

export interface Conversation {
  id: string;
  user_id: string;
  title: string;
  folder_id?: string;
  org_id?: string;
  is_pinned?: boolean;
  created_at: string;
  updated_at: string;
  /** Marca de borrado logico: con valor, la conversacion no se muestra. */
  deleted_at?: string | null;
  is_shared?: boolean;
  share_permission?: ShareAccessLevel;
  can_edit?: boolean;
  can_share?: boolean;
  shared_by_user_id?: string;
  share_token?: string | null;
  shared_at?: string;
}

export interface ChatMessage {
  /** Referencia opaca al trabajo local; su acceso sigue validándose en main. */
  backgroundJobId?: string;
  id: string;
  role: 'user' | 'model';
  text: string;
  timestamp: number;
  sources?: Array<{ uri: string; title: string; snippet?: string; kind?: 'browser'; citationId?: string; capturedAt?: string }>;
  images?: string[];
  feedback?: 'like' | 'dislike';
  activity?: ChatTurnActivity[];
  /** Identifica una edición o regeneración y los mensajes conocidos que reemplaza. */
  revision?: { editedAt: number; supersedes: string[] };
}

/** Actualización de un origen; los acuses tardíos sólo parchean su mensaje. */
export type ChatMessagesChange = ((messages: ChatMessage[]) => void) & {
  patchMessage?: (messageId: string, patch: Partial<ChatMessage>) => void;
  ensurePersisted?: () => Promise<void>;
};

/**
 * Estado pendiente de sincronización con Supabase.
 * Persiste en localStorage para sobrevivir cierres de la app.
 */
export interface PendingChatState {
  conversationUpserts: Record<string, Conversation>;
  messageSnapshots: Record<string, ChatMessage[]>;
  deletedConversationIds: string[];
}

export const MAX_CONVERSATIONS = 500;
export const ACTIVE_MODEL_PLACEHOLDER = '...';
