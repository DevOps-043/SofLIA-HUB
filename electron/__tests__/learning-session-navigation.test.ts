import {describe,expect,it} from 'vitest';
import {academySessionNavigation} from '../learning-session-navigation';
const reference={organization_slug:'acme',session_id:'00000000-0000-4000-8000-000000000031'};
const target=`soflia://learning-session?organization_slug=acme&session_id=${reference.session_id}`;
describe('límite de confianza de apertura Academy → Hub',()=>{
  it('solo devuelve la referencia de aula del origen configurado',()=>{
    expect(academySessionNavigation(target,'https://academy.test/acme/live','https://academy.test')).toEqual(reference);
    expect(academySessionNavigation(target,'http://127.0.0.1:4021/acme/live','http://127.0.0.1:4021')).toEqual(reference);
  });
  it.each(['https://otra.test/','https://academy.test.otra.test/','https://academy.test:444/','http://academy.test/','https://user@academy.test/','about:blank','data:text/html,hola'])('rechaza origen %s',source=>{
    expect(academySessionNavigation(target,source,'https://academy.test')).toBeNull();
  });
  it.each(['','https://academy.test/path','https://user@academy.test','http://academy.test'])('falla cerrado con base inválida %s',base=>{
    expect(academySessionNavigation(target,'https://academy.test',base)).toBeNull();
  });
  it.each([target+'&ticket=privado',target+'&session_id='+reference.session_id,target+'#otro',target.replace('learning-session','share'),
    'soflia://auth/callback?state=123&ticket=456',target.replace('soflia:','otraapp:'),target.replace('acme','ACME'),target.replace(reference.session_id,'no-es-uuid'),'javascript:alert(1)'])('rechaza destinos distintos o malformados',destination=>{
    expect(academySessionNavigation(destination,'https://academy.test','https://academy.test')).toBeNull();
  });
});
