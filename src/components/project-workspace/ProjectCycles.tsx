import { useState, type FormEvent } from 'react';
import { projectHubApi } from '../../services/project-hub-api';
import { cycleFields } from '../../shared/project-management';
import { Button } from '../ui/Button';
import { Card } from '../ui/Card';
import { TextField } from '../ui/TextField';
import { Field, fieldClass } from './ManagementControls';
import { ProjectDialog } from './ProjectDialog';
import { dateLabel, text, type DataRecord, type DataState } from './dashboard-data';
import { rows, useProjectMutation } from './management-state';

const cycleStatus: Record<string, string> = {
  upcoming: 'Próximo', current: 'Activo', active: 'Activo', completed: 'Completado', cancelled: 'Cancelado',
};

export function ProjectCycles({ workspaceId, projectId, hasTeam, canManage, options, onRefresh }: {
  workspaceId: string;
  projectId: string;
  hasTeam: boolean;
  canManage: boolean;
  options: DataState<DataRecord>;
  onRefresh(): void;
}) {
  const [editing, setEditing] = useState(false);
  const cycles = rows(options.data?.cycles);

  return <Card>
    <div className="flex flex-wrap items-center justify-between gap-3">
      <h2 className="text-lg font-semibold">Ciclos de trabajo del equipo</h2>
      {hasTeam && canManage && options.data?.can_manage_statuses === true &&
        <Button size="sm" onClick={() => setEditing(true)}>Nuevo ciclo</Button>}
    </div>
    <p className="my-3 text-xs text-secondary">Los ciclos pertenecen al equipo principal. Asigna las tareas del proyecto desde su detalle.</p>
    {options.loading && <p role="status">Cargando ciclos…</p>}
    {options.error && <p role="alert">{options.error}</p>}
    {!options.loading && !options.error && !cycles.length && <p className="text-sm text-secondary">
      {hasTeam ? 'El equipo no tiene ciclos disponibles.' : 'Asigna un equipo principal en Equipos para crear ciclos.'}
    </p>}
    {cycles.map(cycle => <div key={text(cycle.cycle_id)} className="border-b border-border py-3">
      <h3 className="font-medium">{text(cycle.name)}</h3>
      <p className="mt-1 text-xs text-secondary">
        {dateLabel(cycle.start_date)} — {dateLabel(cycle.end_date)} · {cycleStatus[text(cycle.status)] ?? 'Sin estado'}
      </p>
    </div>)}
    {editing && <CycleEditor workspaceId={workspaceId} projectId={projectId} onClose={() => setEditing(false)} onSaved={() => {
      setEditing(false);
      onRefresh();
    }} />}
  </Card>;
}

function CycleEditor({ workspaceId, projectId, onClose, onSaved }: {
  workspaceId: string;
  projectId: string;
  onClose(): void;
  onSaved(): void;
}) {
  const [name, setName] = useState('');
  const [start, setStart] = useState('');
  const [end, setEnd] = useState('');
  const [error, setError] = useState('');
  const mutation = useProjectMutation();
  const saving = mutation.busy && !mutation.uncertain;
  const save = (event: FormEvent) => {
    event.preventDefault();
    const result = cycleFields.safeParse({ name, start_date: start, end_date: end });
    if (!result.success) {
      setError('Revisa el nombre y las fechas. La fecha de fin debe ser igual o posterior al inicio.');
      return;
    }
    setError('');
    void mutation.run(() => projectHubApi.createProjectCycle({ workspaceId, projectId, cycle: result.data }), onSaved);
  };
  return <ProjectDialog title="Nuevo ciclo" onClose={onClose} closeDisabled={saving}>
    <form className="space-y-4" onSubmit={save}>
      <Field label="Nombre del ciclo"><TextField data-dialog-autofocus required maxLength={255} value={name} onChange={event => setName(event.target.value)} className={fieldClass} disabled={saving} /></Field>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Fecha de inicio"><TextField type="date" required max={end || undefined} value={start} onChange={event => setStart(event.target.value)} className={fieldClass} disabled={saving} /></Field>
        <Field label="Fecha de fin"><TextField type="date" required min={start || undefined} value={end} onChange={event => setEnd(event.target.value)} className={fieldClass} disabled={saving} /></Field>
      </div>
      {(error || mutation.message) && <p role="alert" className="project-resource-notice">{error || mutation.message}</p>}
      <div className="flex justify-end gap-2">
        <Button type="button" variant="ghost" size="sm" onClick={onClose} disabled={saving}>Cerrar</Button>
        <Button type="submit" size="sm" disabled={mutation.busy}>Guardar ciclo</Button>
      </div>
    </form>
  </ProjectDialog>;
}
