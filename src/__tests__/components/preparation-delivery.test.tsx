import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { PreparationDeliveryNotice } from '../../components/learning-live/PreparationDeliveryNotice';
import { StudioConductionPanel } from '../../components/learning-live/instructor/StudioConductionPanel';
import { StudioRuntimeContext, type StudioRuntime } from '../../components/learning-live/instructor/StudioRuntimeContext';
import { emptyStudioState } from '../../shared/live-studio-domain';
afterEach(cleanup);
const receipt={status:'ready' as const,source_revision:1,preparation_revision:7,prepared_at:'2026-12-11T20:00:00.000Z'};
it('muestra el mismo instante y revisiones que Academy',()=>{
  render(<PreparationDeliveryNotice delivery={receipt} refresh={vi.fn()}/>);
  expect(screen.getByRole('status')).toHaveTextContent('Preparación automática disponible');
  expect(screen.getByText('Publicación 1 · preparación 7')).toBeInTheDocument();
  expect(screen.getByText(/Carga confirmada:.*14:00.*CDMX/)).toBeInTheDocument();
});
it('una preparación ausente permite actualizar sin importar ni crear otra reunión',()=>{
  const refresh=vi.fn();render(<PreparationDeliveryNotice delivery={{...receipt,status:'missing'}} refresh={refresh}/>);
  expect(screen.getByRole('alert')).toHaveTextContent('No programes otra reunión');
  fireEvent.click(screen.getByRole('button',{name:'Actualizar preparación'}));expect(refresh).toHaveBeenCalledOnce();
});
it('el panel no oculta la ausencia al instructor ni revela un acuse al participante',()=>{
  const snapshot={can_manage:true,state:emptyStudioState(),preparation_delivery:{...receipt,status:'missing' as const}};
  const runtime={snapshot,refresh:vi.fn(),send:vi.fn()} as unknown as StudioRuntime;
  const view=render(<StudioRuntimeContext.Provider value={runtime}><StudioConductionPanel/></StudioRuntimeContext.Provider>);
  expect(screen.getByRole('alert')).toHaveTextContent('No se encontró');
  view.rerender(<StudioRuntimeContext.Provider value={{...runtime,snapshot:{...runtime.snapshot,can_manage:false}}}><StudioConductionPanel/></StudioRuntimeContext.Provider>);
  expect(screen.queryByRole('region')).not.toBeInTheDocument();expect(runtime.send).not.toHaveBeenCalled();
});
it('no inventa acuses para clientes anteriores y conserva una preparación modificada',()=>{
  const view=render(<PreparationDeliveryNotice refresh={vi.fn()}/>);expect(screen.queryByRole('region')).not.toBeInTheDocument();
  view.rerender(<PreparationDeliveryNotice delivery={{...receipt,status:'modified',prepared_at:null}} refresh={vi.fn()}/>);
  expect(screen.getByRole('status')).toHaveTextContent('no se vuelve a importar automáticamente');
  expect(screen.getByText(/Sin acuse temporal/)).toBeInTheDocument();
});
