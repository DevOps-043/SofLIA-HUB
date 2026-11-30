import { EventEmitter } from 'node:events';
import { callTelegramApi, downloadTelegramFile, ensureTelegramConfigured, sendTelegramVoice } from './api';
import { syncTelegramPolling } from './polling';
import { applyTelegramConfigUpdates, DEFAULT_TELEGRAM_STATE, loadTelegramState, saveTelegramState } from './state';
import { buildTelegramStatus } from './status';
import type { TelegramConfigUpdates, TelegramDeps, TelegramRuntimeContext, TelegramState } from './types';

export class TelegramService extends EventEmitter {
  private state: TelegramState = structuredClone(DEFAULT_TELEGRAM_STATE);
  private deps: TelegramDeps | null = null;
  private configRevision = 0;
  private polling = false;
  private stopRequested = false;

  async init(deps: TelegramDeps): Promise<void> {
    this.deps = deps;
    this.state = loadTelegramState((state) => saveTelegramState(state));
    this.configRevision++;
    await this.syncPollingState();
  }

  async getStatus(): Promise<Record<string, any>> {
    return buildTelegramStatus(this.state, this.polling);
  }

  async updateConfig(updates: TelegramConfigUpdates): Promise<Record<string, any>> {
    applyTelegramConfigUpdates(this.state, updates);
    this.configRevision++;
    this.saveState();
    await this.syncPollingState();
    return this.getStatus();
  }

  async testConnection(): Promise<Record<string, any>> {
    ensureTelegramConfigured(this.state);
    const revision = this.configRevision;
    const me = await this.callTelegram('getMe', {});
    if (revision !== this.configRevision) throw new Error('La configuración de Telegram cambió durante la prueba.');
    this.state.botInfo = me.result;
    this.state.lastError = null;
    this.saveState();
    return { success: true, bot: this.state.botInfo };
  }

  async sendMessage(chatId: string, text: string): Promise<Record<string, any>> {
    ensureTelegramConfigured(this.state);
    const response = await this.callTelegram('sendMessage', {
      chat_id: chatId,
      text,
      disable_web_page_preview: true,
    });
    return { success: true, message: response.result };
  }

  async sendVoice(chatId: string, audio: Buffer, seconds: number): Promise<Record<string, any>> {
    const response = await sendTelegramVoice(this.state, chatId, audio, seconds);
    return { success: true, message: response.result };
  }

  downloadFile(fileId: string): Promise<Buffer> {
    return downloadTelegramFile(this.state, fileId);
  }

  async listRecentChats(): Promise<Record<string, any>> {
    return { success: true, chats: this.state.recentChats.slice(0, 50) };
  }

  private saveState(): void {
    saveTelegramState(this.state);
  }

  private async callTelegram(method: string, payload: Record<string, any>): Promise<any> {
    return callTelegramApi(this.state, method, payload);
  }

  private async syncPollingState(): Promise<void> {
    await syncTelegramPolling(this.buildRuntimeContext());
  }

  private buildRuntimeContext(): TelegramRuntimeContext {
    return {
      state: this.state,
      deps: this.deps,
      callTelegram: (method, payload) => this.callTelegram(method, payload),
      sendMessage: (chatId, text) => this.sendMessage(chatId, text),
      sendVoice: (chatId, audio, seconds) => this.sendVoice(chatId, audio, seconds),
      downloadFile: (fileId) => this.downloadFile(fileId),
      saveState: () => this.saveState(),
      isPolling: () => this.polling,
      setPolling: (polling) => { this.polling = polling; },
      isStopRequested: () => this.stopRequested,
      setStopRequested: (stopRequested) => { this.stopRequested = stopRequested; },
    };
  }
}
