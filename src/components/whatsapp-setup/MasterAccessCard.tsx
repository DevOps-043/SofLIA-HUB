import { useState } from 'react';
import { Card } from '../ui/Card';
import { Button } from '../ui/Button';
import type { WhatsAppAccessPermission } from './types';

const PERMISSION_OPTIONS: Array<{ id: WhatsAppAccessPermission; label: string }> = [
  { id: 'files_read', label: 'Ver archivos' },
  { id: 'files_write', label: 'Modificar archivos' },
  { id: 'screen_view', label: 'Ver pantalla' },
  { id: 'computer_control', label: 'Control PC' },
  { id: 'shell', label: 'Terminal' },
  { id: 'clipboard', label: 'Portapapeles' },
  { id: 'google_workspace', label: 'Google' },
  { id: 'messaging', label: 'Mensajes' },
  { id: 'system_control', label: 'Sistema' },
  { id: 'automation', label: 'Automatizaciones' },
  { id: 'remote_nodes', label: 'Nodos' },
];

interface MasterAccessCardProps {
  allowedNumbers: string[];
  contactPermissions: Record<string, WhatsAppAccessPermission[]>;
  masterNumber: string;
  masterNumberInput: string;
  masterPermissions: WhatsAppAccessPermission[];
  onMasterNumberInputChange: (value: string) => void;
  onSaveMasterNumber: () => void;
  onSavePermissions: (number: string | null, permissions: WhatsAppAccessPermission[]) => Promise<void>;
}

export function MasterAccessCard(props: MasterAccessCardProps) {
  const {
    allowedNumbers,
    contactPermissions,
    masterNumber,
    masterNumberInput,
    masterPermissions,
    onMasterNumberInputChange,
    onSaveMasterNumber,
    onSavePermissions,
  } = props;
  const identityNumbers = Array.from(new Set([masterNumber, ...allowedNumbers].filter(Boolean)));

  return (
    <Card>
      <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between mb-6">
        <div>
          <h3 className="text-sm font-semibold text-gray-900 dark:text-white">Acceso Maestro</h3>
          <p className="mt-1 text-xs text-secondary">
            {masterNumber ? `Maestro activo: +${masterNumber}` : 'Sin numero maestro'}
          </p>
        </div>
        <div className="flex w-full md:w-auto gap-2">
          <input
            type="text"
            value={masterNumberInput}
            onChange={(event) => onMasterNumberInputChange(event.target.value)}
            placeholder="521..."
            className="min-w-0 flex-1 md:w-48 px-3.5 py-2.5 bg-surface-2 border border-border rounded-xl text-gray-900 dark:text-white text-sm font-mono placeholder-secondary/70 focus:outline-none focus:border-accent focus:ring-2 focus:ring-accent/15 transition-colors"
            onKeyDown={(event) => event.key === 'Enter' && onSaveMasterNumber()}
          />
          <Button variant="secondary" size="sm" onClick={onSaveMasterNumber}>
            Guardar número
          </Button>
        </div>
      </div>

      <div className="space-y-3">
        {identityNumbers.length > 0 ? (
          identityNumbers.map((number) => {
            const isMaster = Boolean(masterNumber && number.endsWith(masterNumber.slice(-10)));
            const granted = isMaster ? masterPermissions : (contactPermissions[number] || []);
            return (
              <PermissionEditor
                key={JSON.stringify([number, isMaster, [...granted].sort()])}
                number={number}
                isMaster={isMaster}
                granted={granted}
                onSave={permissions => onSavePermissions(isMaster ? null : number, permissions)}
              />
            );
          })
        ) : (
          <div className="py-6 text-center border border-dashed border-border rounded-xl">
            <p className="text-xs text-secondary">Agrega numeros a la whitelist</p>
          </div>
        )}
      </div>
    </Card>
  );
}

function PermissionEditor({ number, isMaster, granted, onSave }: {
  number: string;
  isMaster: boolean;
  granted: WhatsAppAccessPermission[];
  onSave: (permissions: WhatsAppAccessPermission[]) => Promise<void>;
}) {
  const [draft, setDraft] = useState(granted);
  const [saving, setSaving] = useState(false);
  const changed = draft.length !== granted.length || draft.some(permission => !granted.includes(permission));
  const save = async () => {
    setSaving(true);
    try { await onSave(draft); }
    finally { setSaving(false); }
  };

  return (
    <fieldset className="border-t border-border pt-4 first:border-t-0 first:pt-0" disabled={saving} aria-label={`Permisos de +${number}`}>
      <div className="flex items-center justify-between gap-3 mb-3">
        <span className="text-xs text-gray-700 dark:text-gray-300 font-mono">+{number}</span>
        <span className={`text-xs font-medium ${isMaster ? 'text-accent' : 'text-secondary'}`}>
          {isMaster ? `${draft.length} permisos maestro` : `${draft.length} permisos`}
        </span>
      </div>
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2">
        {PERMISSION_OPTIONS.map(({ id, label }) => {
          const checked = draft.includes(id);
          return (
            <button
              key={id}
              type="button"
              aria-pressed={checked}
              onClick={() => setDraft(previous => previous.includes(id) ? previous.filter(permission => permission !== id) : [...previous, id])}
              className={`min-h-9 rounded-xl border px-3 text-xs font-medium transition-colors ${
                checked
                  ? 'bg-accent/10 border-accent/30 text-accent'
                  : 'bg-surface-2 border-border text-secondary hover:text-gray-900 dark:hover:text-white hover:border-accent/20'
              }`}
            >
              {label}
            </button>
          );
        })}
      </div>
      {changed && (
        <div className="mt-3 flex justify-end gap-2">
          <Button variant="ghost" size="sm" onClick={() => setDraft(granted)}>Descartar</Button>
          <Button variant="secondary" size="sm" onClick={save}>{saving ? 'Guardando…' : 'Guardar permisos'}</Button>
        </div>
      )}
    </fieldset>
  );
}
