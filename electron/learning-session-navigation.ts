import { parseAppProtocolCommand } from './app-protocol';
import { learningLiveEndpoint } from './learning-live-http';
import type { LearningLiveSessionReference } from '../src/shared/learning-live-session';

/** Derivación de aula, no una ampliación de protocolos permitidos al navegador. */
export function academySessionNavigation(target: string, source: string, base: string): LearningLiveSessionReference | null {
  if (target.length > 2048 || source.length > 8192) return null;
  const endpoint = learningLiveEndpoint(base, 'studio');
  if (!endpoint) return null;
  try {
    const origin = new URL(source);
    if (origin.username || origin.password || origin.origin !== new URL(endpoint).origin) return null;
    const command = parseAppProtocolCommand(target);
    return command?.type === 'learning-session' ? command.payload : null;
  } catch { return null; }
}
