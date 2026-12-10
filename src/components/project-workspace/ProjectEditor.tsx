import { useState, type FormEvent } from 'react';
import { projectHubApi, type ProjectHubProject } from '../../services/project-hub-api';
import { projectHubProjectUpdate } from '../../shared/project-hub';
import { Button } from '../ui/Button';
import { TextField } from '../ui/TextField';
import { Choice, Field, fieldClass } from './ManagementControls';
import { ProjectDialog } from './ProjectDialog';
import { useProjectMutation } from './management-state';

const statuses = [
  { id: 'planning', name: 'Planeación' }, { id: 'active', name: 'En curso' },
  { id: 'on_hold', name: 'En pausa' }, { id: 'completed', name: 'Completado' },
  { id: 'cancelled', name: 'Cancelado' },
];
const priorities = [
  { id: 'urgent', name: 'Urgente' }, { id: 'high', name: 'Alta' }, { id: 'medium', name: 'Media' },
  { id: 'low', name: 'Baja' }, { id: 'none', name: 'Sin prioridad' },
];

export function ProjectEditor({ project, onClose, onSaved }: {
  project: ProjectHubProject;
  onClose(): void;
  onSaved(): void;
}) {
  const [original] = useState(project);
  const [name, setName] = useState(original.project_name);
  const [description, setDescription] = useState(original.project_description ?? '');
  const [start, setStart] = useState(original.start_date ?? '');
  const [target, setTarget] = useState(original.target_date ?? '');
  const [status, setStatus] = useState(original.project_status);
  const [priority, setPriority] = useState(original.priority_level);
  const [validation, setValidation] = useState('');
  const mutation = useProjectMutation();
  const fields = {
    ...(name.trim() !== original.project_name.trim() ? { name } : {}),
    ...(description.trim() !== (original.project_description ?? '').trim() ? { description: description.trim() || null } : {}),
    ...(start !== (original.start_date ?? '') ? { start_date: start || null } : {}),
    ...(target !== (original.target_date ?? '') ? { target_date: target || null } : {}),
    ...(status && status !== original.project_status ? { status } : {}),
    ...(priority && priority !== original.priority_level ? { priority } : {}),
  };
  const busy = mutation.busy && !mutation.uncertain;

  const save = (event: FormEvent) => {
    event.preventDefault();
    if (!Object.keys(fields).length || mutation.busy) return;
    const result = projectHubProjectUpdate.safeParse({ ...fields, expected_updated_at: original.updated_at });
    if (!result.success || start && target && start > target) {
      setValidation('Revisa el nombre, la revisión y que la fecha objetivo sea igual o posterior al inicio.');
      return;
    }
    setValidation('');
    void mutation.run(() => projectHubApi.updateProject(original.workspace_id, original.project_id, result.data), onSaved);
  };

  return <ProjectDialog title="Editar proyecto" onClose={onClose} closeDisabled={busy}>
    <form className="space-y-4" onSubmit={save}>
      <Field label="Nombre del proyecto"><TextField required maxLength={255} data-dialog-autofocus value={name} onChange={event => setName(event.target.value)} className={fieldClass} disabled={busy} /></Field>
      <Field label="Descripción del proyecto"><textarea maxLength={20000} rows={4} value={description} onChange={event => setDescription(event.target.value)} className={fieldClass} disabled={busy} /></Field>
      <div className="grid grid-cols-2 gap-3">
        <Choice label="Estado del proyecto" value={status} onChange={setStatus} id="id" rows={statuses} empty="Elige un estado" disabled={busy} />
        <Choice label="Prioridad del proyecto" value={priority} onChange={setPriority} id="id" rows={priorities} empty="Elige una prioridad" disabled={busy} />
        <Field label="Fecha de inicio"><TextField type="date" value={start} max={target || undefined} onChange={event => setStart(event.target.value)} className={fieldClass} disabled={busy} /></Field>
        <Field label="Fecha objetivo"><TextField type="date" value={target} min={start || undefined} onChange={event => setTarget(event.target.value)} className={fieldClass} disabled={busy} /></Field>
      </div>
      {(validation || mutation.message) && <p role="alert" className="project-resource-notice">{validation || mutation.message}</p>}
      <div className="flex justify-end gap-2">
        <Button type="button" variant="ghost" size="sm" onClick={onClose} disabled={busy}>Cerrar</Button>
        <Button type="submit" size="sm" disabled={mutation.busy || !Object.keys(fields).length}>Guardar cambios</Button>
      </div>
    </form>
  </ProjectDialog>;
}
