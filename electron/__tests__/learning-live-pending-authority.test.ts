import { expect, it, vi } from 'vitest';
import type { IpcMainInvokeEvent } from 'electron';
import { legacyChannelFixture } from './helpers/legacy-channel.fixture';
import { authSourceFixture } from './helpers/auth-source.fixture';
import { registerLearningLiveHandlers } from '../learning-live-handlers';
import { resetAuthStateForTests } from '../main/auth-state';

const reference = { organization_slug: 'qa-local', session_id: '00000000-0000-4000-8000-000000000031' };

it('solo permite descartar desde el documento principal actual de Hub, incluso antes del login', () => {
  const fixture = legacyChannelFixture();
  resetAuthStateForTests();
  const authorize = vi.mocked(registerLearningLiveHandlers).mock.calls[0][2]!;
  expect(authorize(fixture.hub.event)).toBe(true);
  expect(authorize(fixture.orb.event)).toBe(false);
  expect(authorize(authSourceFixture().event)).toBe(false);
  expect(authorize({ sender: fixture.hub.sender, senderFrame: { ...fixture.hub.frame } } as unknown as IpcMainInvokeEvent)).toBe(false);
  fixture.hub.frame.url = 'https://ajeno.example/';
  expect(authorize(fixture.hub.event)).toBe(false);
  fixture.hub.destroy();
  expect(authorize(fixture.hub.event)).toBe(false);
});

it('descartar una referencia anterior conserva la solicitud nueva en main', () => {
  const fixture = legacyChannelFixture();
  const processed = vi.mocked(registerLearningLiveHandlers).mock.calls[0][1]!;
  const newer = { ...reference, session_id: '00000000-0000-4000-8000-000000000032' };
  fixture.state.pendingLearningSession = newer;
  processed(reference);
  expect(fixture.state.pendingLearningSession).toEqual(newer);
  processed({ ...newer, organization_slug: 'otra' });
  expect(fixture.state.pendingLearningSession).toEqual(newer);
  processed(newer);
  expect(fixture.state.pendingLearningSession).toBeNull();
});
