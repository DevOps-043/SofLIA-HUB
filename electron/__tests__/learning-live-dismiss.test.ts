import {ipcMain} from 'electron';
import {beforeEach,expect,it,vi} from 'vitest';
vi.mock('../iris/clients',()=>({getSofiaClient:()=>null}));
vi.mock('../main/sofia-session',()=>({getSofiaSessionUserId:()=>null}));
vi.mock('../learning-sso',()=>({readLearningBaseUrl:()=>''}));
import {registerLearningLiveHandlers} from '../learning-live-handlers';
type Handler=(event:unknown,input:unknown)=>Promise<unknown>;
const ipc=ipcMain as unknown as {_getHandler:(name:string)=>Handler;_clearHandlers:()=>void};
const reference={organization_slug:'acme',session_id:'00000000-0000-4000-8000-000000000031'};
beforeEach(()=>ipc._clearHandlers());
it('permite descartar solo desde un caller autorizado con una referencia estricta',async()=>{
  const processed=vi.fn(),allowed=vi.fn(()=>true);
  registerLearningLiveHandlers(vi.fn(),processed,allowed);
  const handler=ipc._getHandler('learning-live:dismiss-pending');
  expect(await handler({}, {...reference,user_id:'otro'})).toMatchObject({success:false});
  expect(processed).not.toHaveBeenCalled();
  expect(await handler({},reference)).toEqual({success:true});
  expect(processed).toHaveBeenCalledExactlyOnceWith(reference);
});
it('falla cerrado sin caller autorizado, incluso con UUID válido',async()=>{
  const processed=vi.fn();registerLearningLiveHandlers(vi.fn(),processed);
  expect(await ipc._getHandler('learning-live:dismiss-pending')({},reference)).toMatchObject({success:false});
  expect(processed).not.toHaveBeenCalled();
});
