import {cleanup,fireEvent,render,screen} from '@testing-library/react';
import {afterEach,expect,it,vi} from 'vitest';
import {Auth} from '../../components/Auth';
vi.mock('../../contexts/AuthContext',()=>({useAuth:()=>({learningSsoAvailable:false,signInWithSofia:vi.fn()})}));
vi.mock('../../components/auth/AuthChrome',()=>({AuthChrome:({children}:{children:React.ReactNode})=><main>{children}</main>}));
vi.mock('../../components/auth/AuthLogo',()=>({AuthLogo:()=>null}));
vi.mock('../../components/auth/AuthVersion',()=>({AuthVersion:()=>null}));
afterEach(cleanup);
it('explica la continuidad sin revelar datos del aula y permite descartar la solicitud',()=>{
  const dismiss=vi.fn();
  render(<Auth sessionRequest={{organization_slug:'acme',session_id:'00000000-0000-4000-8000-000000000031'}} onDismissSessionRequest={dismiss}/>);
  expect(screen.getByRole('status')).toHaveTextContent('Inicia sesión con tu cuenta de SofLIA Academy');
  expect(screen.getByText(/Organización: acme/)).toBeInTheDocument();
  expect(screen.queryByText(/00000000/)).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('button',{name:'Descartar aula solicitada'}));
  expect(dismiss).toHaveBeenCalledOnce();
});
it('conserva el acceso habitual cuando no se solicitó aula',()=>{
  render(<Auth/>);
  expect(screen.queryByRole('region',{name:'Continuar al aula de Academy'})).not.toBeInTheDocument();
  expect(screen.queryByRole('button',{name:'Descartar aula solicitada'})).not.toBeInTheDocument();
});
