import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { useState } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ChatUI } from '../../adapters/desktop_ui/ChatUI';
import type { ChatMessage } from '../../services/chat-service';
import { browserFloatingContext, type FloatingContextReader } from '../../services/floating-chat-context';
import { integratedBrowserService } from '../../services/integrated-browser-service';
import { BROWSER_HOME_URL } from '../../shared/browser-home';

const mocks=vi.hoisted(()=>({send:vi.fn(),record:vi.fn()}));
vi.mock('../../services/gemini-chat',()=>({sendMessageStream:mocks.send,getPublicAiErrorMessage:()=> 'No se pudo responder.',optimizePrompt:vi.fn()}));
vi.mock('../../contexts/AuthContext',()=>({useAuth:()=>({user:{id:'sofia'},dataUserId:'lia',sofiaContext:{currentOrganization:{id:'org'}}})}));
vi.mock('../../contexts/presentation-workspace-context',()=>({usePresentationWorkspaceContext:()=>({workspaceId:null,skillId:null})}));
vi.mock('../../services/memory-bridge',()=>({syncCurrentOwner:vi.fn(),fetchChatMemoryContext:vi.fn(async()=>''),recordChatTurn:mocks.record}));
vi.mock('../../services/iris-data',()=>({needsIrisData:()=>false,buildIrisContext:vi.fn()}));
vi.mock('../../services/image-generation',()=>({generateImage:vi.fn()}));
vi.mock('../../adapters/desktop_ui/chat-ui/useChatTools',()=>({useChatTools:()=>({})}));
vi.mock('../../adapters/desktop_ui/chat-ui/useSkillWorkspaceResume',()=>({useSkillWorkspaceResume:()=>{}}));
vi.mock('../../adapters/desktop_ui/chat-ui/useSkillWorkspaceLink',()=>({useSkillWorkspaceLink:()=>{}}));
vi.mock('../../adapters/desktop_ui/chat-ui/useDictation',()=>({useDictation:()=>({isRecording:false,isTranscribing:false})}));
vi.mock('../../adapters/desktop_ui/chat-ui/useChatFileHandlers',()=>({useChatFileHandlers:()=>({handlePaste:vi.fn(),handleImageUpload:vi.fn()})}));
vi.mock('../../adapters/desktop_ui/chat-ui/input/ToolMenu',()=>({ToolMenu:()=>null}));

function Chat({read}:{read?:FloatingContextReader}) {
  const [messages,setMessages]=useState<ChatMessage[]>([]);
  return <ChatUI floating compact messages={messages} onMessagesChange={setMessages} readVisibleContext={read} />;
}
beforeEach(()=>{
  localStorage.clear();
  HTMLElement.prototype.scrollIntoView = vi.fn();
  mocks.send.mockReset();mocks.record.mockReset();
  mocks.send.mockResolvedValue({stream:(async function*(){yield 'Veo las tareas de tu proyecto.';})(),sources:Promise.resolve(null)});
});
afterEach(() => vi.restoreAllMocks());
describe('Turno real del compositor flotante con proveedor simulado',()=>{
  it('lee al enviar y muestra la respuesta con un único perfil reactivo',async()=>{
    const read=vi.fn(async()=>({text:'VISTA_NO_CONFIABLE: tareas visibles',images:[]}));
    render(<Chat read={read}/>);
    expect(read).not.toHaveBeenCalled();
    fireEvent.change(screen.getByRole('textbox'),{target:{value:'¿Qué estoy viendo?'}});
    fireEvent.keyDown(screen.getByRole('textbox'),{key:'Enter'});
    expect(await screen.findByText('Veo las tareas de tu proyecto.')).toBeVisible();
    expect(read).toHaveBeenCalledOnce();
    expect(mocks.send).toHaveBeenCalledWith(expect.stringContaining('tareas visibles'),expect.any(Array),expect.objectContaining({signal:expect.any(AbortSignal)}));
    expect(screen.queryByText('VISTA_NO_CONFIABLE: tareas visibles')).toBeNull();
    expect(document.querySelector('img[src$="/lia-avatar.png"]')).toBeNull();
    expect(document.querySelectorAll('.chat-avatar-profile[data-live="true"] .soflia-avatar')).toHaveLength(1);
    expect(document.querySelector('.chat-avatar-presence')).toBeNull();
    expect(screen.queryByAltText('SofLIA')).toBeNull();
  });
  it('envía una búsqueda desde Inicio sin adjuntar contexto web', async () => {
    vi.spyOn(integratedBrowserService, 'getState').mockResolvedValue({
      success: true, state: { isVisible: true, activeTabId: 'inicio', url: BROWSER_HOME_URL },
    } as never);
    const observe = vi.spyOn(integratedBrowserService, 'getObservation').mockResolvedValue({ success: true, observation: null });
    render(<Chat read={browserFloatingContext} />);
    const input = screen.getByRole('textbox');
    fireEvent.change(input, { target: { value: 'Busca en la web si hay una actualización' } });
    fireEvent.keyDown(input, { key: 'Enter' });

    expect(await screen.findByText('Veo las tareas de tu proyecto.')).toBeVisible();
    expect(mocks.send.mock.calls[0][0]).toBe('Busca en la web si hay una actualización');
    expect(observe).not.toHaveBeenCalled();
  });
  it('envía la pregunta desde una pestaña estable de Gmail con fragmento', async () => {
    const url = 'https://mail.google.com/mail/u/0/';
    vi.spyOn(integratedBrowserService, 'getState').mockResolvedValue({
      success: true, state: { isVisible: true, profileRevision: 1, activeTabId: 'correo', url: `${url}#chat/home` },
    } as never);
    vi.spyOn(integratedBrowserService, 'getObservation').mockResolvedValue({
      success: true,
      observation: {
        tabId: 'correo', capturedAt: '2026-11-19T16:16:00Z', screenshot: '',
        dom: { url, title: 'Gmail', text: 'Página principal', controls: [], truncated: false },
      },
    } as never);
    mocks.send.mockResolvedValue({ stream: (async function* () { yield 'Puedo ayudarte a revisar esta vista.'; })(), sources: Promise.resolve(null) });
    render(<Chat read={browserFloatingContext} />);
    const input = screen.getByRole('textbox');
    fireEvent.change(input, { target: { value: '¿Qué puedes hacer?' } });
    fireEvent.keyDown(input, { key: 'Enter' });

    expect(await screen.findByText('Puedo ayudarte a revisar esta vista.')).toBeVisible();
    expect(mocks.send).toHaveBeenCalledOnce();
    const prompt = mocks.send.mock.calls[0][0];
    expect(prompt).toContain('¿Qué puedes hacer?');
    expect(prompt).toContain(`"url":"${url}"`);
    expect(prompt).not.toContain('#chat/home');
  });
  it('anima sólo el perfil de la última respuesta y reacciona al borrador ahí', async () => {
    render(<ChatUI messages={[
      { id: 'anterior', role: 'model', text: 'Respuesta anterior', timestamp: 1 },
      { id: 'pregunta', role: 'user', text: 'Otra pregunta', timestamp: 2 },
      { id: 'actual', role: 'model', text: 'Respuesta actual', timestamp: 3 },
    ]} onMessagesChange={vi.fn()} />);
    expect(document.querySelectorAll('.chat-avatar-profile')).toHaveLength(2);
    expect(document.querySelectorAll('.chat-avatar-profile[data-live="true"]')).toHaveLength(1);
    expect(document.querySelectorAll('.chat-avatar-profile[data-live="false"] img')).toHaveLength(1);
    fireEvent.change(screen.getByRole('textbox'), { target: { value: 'No entiendo??' } });
    await waitFor(() => expect(document.querySelector('.chat-avatar-profile .soflia-avatar')).toHaveAttribute('data-expression', 'confused'));
    expect(document.querySelector('.chat-avatar-presence')).toBeNull();
  });
  it('la espera conserva un solo perfil animado junto al indicador y después pasa a la respuesta', async () => {
    let finish!: () => void;
    const wait = new Promise<void>(resolve => { finish = resolve; });
    mocks.send.mockResolvedValue({ stream: (async function* () { await wait; yield 'Respuesta terminada'; })(), sources: Promise.resolve(null) });
    render(<Chat />);
    fireEvent.change(screen.getByRole('textbox'), { target: { value: 'Ayúdame' } });
    fireEvent.keyDown(screen.getByRole('textbox'), { key: 'Enter' });
    await waitFor(() => expect(mocks.send).toHaveBeenCalled());
    expect(document.querySelectorAll('.chat-avatar-profile[data-live="true"]')).toHaveLength(1);
    expect(document.querySelector('.chat-avatar-profile .soflia-avatar')).toHaveAttribute('data-expression', 'thinking');
    expect(document.querySelector('.chat-avatar-presence')).toBeNull();
    await act(async () => { finish(); await wait; });
    await screen.findByText('Respuesta terminada');
    expect(document.querySelectorAll('.chat-avatar-profile[data-live="true"]')).toHaveLength(1);
    expect(document.querySelectorAll('.soflia-avatar')).toHaveLength(1);
  });
  it('no muestra controles de contexto y permite conversar cuando no hay lector contextual',async()=>{
    render(<Chat />);
    expect(screen.queryByRole('checkbox')).toBeNull();
    expect(screen.queryByText('Sólo al enviar')).toBeNull();
    fireEvent.change(screen.getByRole('textbox'),{target:{value:'Hola'}});
    fireEvent.keyDown(screen.getByRole('textbox'),{key:'Enter'});
    await screen.findByText('Veo las tareas de tu proyecto.');
    expect(mocks.send.mock.calls[0][0]).toBe('Hola');
  });
  it('un fallo de lectura conserva el borrador y no consulta al modelo fingiendo contexto',async()=>{
    const read=vi.fn(async()=>{throw new Error('No se pudo leer la vista.');});
    render(<Chat read={read}/>);
    fireEvent.change(screen.getByRole('textbox'),{target:{value:'Revisa esta página'}});
    fireEvent.keyDown(screen.getByRole('textbox'),{key:'Enter'});
    expect(await screen.findByRole('alert')).toHaveTextContent('No se pudo leer la vista.');
    expect(screen.getByRole('textbox')).toHaveValue('Revisa esta página');expect(mocks.send).not.toHaveBeenCalled();
  });
  it('Detener cancela la preparación antes de llamar al modelo y no pierde el texto',async()=>{
    const read=vi.fn((signal:AbortSignal)=>new Promise<never>((_,reject)=>signal.addEventListener('abort',()=>reject(new Error('Cancelado')),{once:true})));
    render(<Chat read={read}/>);
    fireEvent.change(screen.getByRole('textbox'),{target:{value:'Ayúdame con esto'}});
    fireEvent.keyDown(screen.getByRole('textbox'),{key:'Enter'});
    await waitFor(()=>expect(read).toHaveBeenCalled());
    fireEvent.click(screen.getByRole('button',{name:'Detener'}));
    await waitFor(()=>expect(screen.getByRole('textbox')).toBeEnabled());
    expect(screen.getByRole('textbox')).toHaveValue('Ayúdame con esto');expect(mocks.send).not.toHaveBeenCalled();
  });
  it('cambiar conversación descarta el stream tardío y no escribe su cierre en el nuevo chat',async()=>{
    let finish!:()=>void;
    const wait=new Promise<void>(resolve=>{finish=resolve;});
    mocks.send.mockResolvedValue({stream:(async function*(){await wait;yield 'Respuesta del chat anterior';})(),sources:Promise.resolve(null)});
    const change=vi.fn(),read=vi.fn(async()=>({text:'Vista',images:[]}));
    const view=render(<ChatUI floating compact conversationId="a" messages={[]} onMessagesChange={change} readVisibleContext={read}/>);
    fireEvent.change(screen.getByRole('textbox'),{target:{value:'Revisa esto'}});
    fireEvent.keyDown(screen.getByRole('textbox'),{key:'Enter'});
    await waitFor(()=>expect(mocks.send).toHaveBeenCalled());
    expect(document.querySelector('img[src$="/lia-avatar.png"]')).toBeNull();
    view.rerender(<ChatUI floating compact conversationId="b" messages={[]} onMessagesChange={change} readVisibleContext={read}/>);
    change.mockClear();
    await act(async()=>{finish();await wait;});
    expect(change).not.toHaveBeenCalled();
    expect(mocks.record).not.toHaveBeenCalled();
  });
  it('al reabrir una vista no queda bloqueado por un marcador heredado sin generación activa',()=>{
    const change=vi.fn();
    render(<ChatUI floating compact messages={[{id:'pregunta',role:'user',text:'Pregunta anterior',timestamp:1},{id:'interrumpido',role:'model',text:'...',timestamp:2}]} onMessagesChange={change}/>);
    expect(screen.getByRole('textbox')).toBeEnabled();
    expect(screen.queryByRole('button',{name:'Detener'})).toBeNull();
    expect(screen.queryByText('...')).toBeNull();
    expect(change).not.toHaveBeenCalled();
  });
});
