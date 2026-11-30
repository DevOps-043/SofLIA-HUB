import { formatWhatsAppPermissionList } from '../whatsapp/access-control';
import {
  applyWhatsAppAccessConfigUpdate,
  normalizeWhatsAppConfig,
  type WhatsAppAccessConfigUpdate,
} from '../whatsapp/personalization';
import type { WhatsAppConfig } from '../whatsapp/types';

type GroupUpdate = Partial<Pick<WhatsAppConfig, 'groupPolicy' | 'groupActivation' | 'groupPrefix' | 'allowedGroups' | 'groupAllowFrom'>>;

function expandsList(current: string[], next: string[]): boolean {
  return current.length > 0 && (next.length === 0 || next.some(item => !current.includes(item)));
}

export function reviewWhatsAppAllowedNumbers(current: WhatsAppConfig, numbers: string[]): string | undefined {
  if (current.whitelistEnabled && numbers.length === 0) {
    return 'Quitar el último número desactivará la lista de contactos permitidos.';
  }
  const added = numbers.filter(number => !current.allowedNumbers.includes(number));
  const changes: string[] = [];
  // Esta lista también selecciona destinatarios de avisos cuando el filtro está apagado.
  if (added.length) {
    const shown = added.slice(0, 4).map(number => `+${number}`).join(', ');
    const other = added.length > 4 ? ` y ${added.length - 4} más` : '';
    changes.push(`Añadir ${shown}${other} a la lista de contactos permitidos de WhatsApp.`);
  }
  const first = numbers[0];
  if (!current.masterNumber && first && first !== current.allowedNumbers[0]) {
    changes.push(`Establecer +${first} como destino del resumen diario.`);
  }
  return changes.length ? changes.join('\n') : undefined;
}

export function reviewWhatsAppGroups(current: WhatsAppConfig, update: GroupUpdate): string | undefined {
  const next = normalizeWhatsAppConfig({ ...current, ...update });
  if (next.groupPolicy === 'disabled') return;
  if (
    current.groupPolicy === 'disabled' ||
    (current.groupPolicy !== 'open' && next.groupPolicy === 'open') ||
    expandsList(current.allowedGroups, next.allowedGroups) ||
    (current.groupPolicy === 'allowlist' && next.groupPolicy === 'allowlist' &&
      expandsList(current.groupAllowFrom, next.groupAllowFrom)) ||
    (next.groupActivation === 'always' && next.groupActivation !== current.groupActivation) ||
    (next.groupActivation === 'mention' && next.groupPrefix !== current.groupPrefix)
  ) return 'Cambiar en qué grupos, o ante qué mensajes, puede responder SofLIA por WhatsApp.';
}

export function reviewWhatsAppAccess(current: WhatsAppConfig, update: WhatsAppAccessConfigUpdate): string | undefined {
  const before = normalizeWhatsAppConfig(current);
  const next = applyWhatsAppAccessConfigUpdate(before, update);
  const changes: string[] = [];
  if (next.masterNumber !== before.masterNumber) {
    changes.push(next.masterNumber
      ? `Asignar el acceso maestro a +${next.masterNumber} con estos permisos: ${formatWhatsAppPermissionList(next.masterPermissions)}.`
      : 'Quitar el número maestro desactiva los límites de herramientas por número.');
  } else {
    const added = next.masterPermissions.filter(permission => !before.masterPermissions.includes(permission));
    if (added.length) changes.push(`Añadir al acceso maestro: ${formatWhatsAppPermissionList(added)}.`);
  }
  for (const [number, permissions] of Object.entries(next.contactPermissions)) {
    const added = permissions.filter(permission => !before.contactPermissions[number]?.includes(permission));
    if (added.length) changes.push(`Añadir a +${number}: ${formatWhatsAppPermissionList(added)}.`);
  }
  for (const [number, permissions] of Object.entries(before.contactPermissions)) {
    if (next.contactPermissions[number]) continue;
    // Dos entradas que comparten un sufijo pueden coincidir con el mismo remitente.
    const hasFallback = Object.entries(next.contactPermissions).some(([candidate, fallback]) =>
      candidate.endsWith(number.slice(-1)) && fallback.some(permission => !permissions.includes(permission)));
    if (hasFallback) changes.push(`Al retirar +${number}, otra entrada con un sufijo coincidente podría conceder permisos.`);
  }
  if (changes.length > 3) changes.splice(3, changes.length - 3, `Y ${changes.length - 3} cambios de acceso adicionales.`);
  return changes.length ? changes.join('\n') : undefined;
}
