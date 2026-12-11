import type { FormEvent } from 'react';
import { useState } from 'react';
import appPackage from '../../package.json';
import { useAuth } from '../contexts/AuthContext';
import { AuthChrome } from './auth/AuthChrome';
import { AuthForm } from './auth/AuthForm';
import { AuthLogo } from './auth/AuthLogo';
import { AuthSsoButton } from './auth/AuthSsoButton';
import { AuthVersion } from './auth/AuthVersion';
import type { LearningLiveSessionReference } from '../shared/learning-live-session';

export function Auth({ sessionRequest, sessionRequestError, onDismissSessionRequest }: {
  sessionRequest?: LearningLiveSessionReference | null;
  sessionRequestError?: string | null;
  onDismissSessionRequest?: () => void;
} = {}) {
  const {
    signInWithSofia,
    learningSsoAvailable,
    signInWithLearningSso,
    cancelLearningSso,
    ssoPending,
    ssoError,
  } = useAuth();
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (!identifier.trim() || !password.trim()) return;

    setError('');
    setLoading(true);
    try {
      const result = await signInWithSofia(identifier.trim(), password);
      if (!result.success) setError(result.error || 'Autenticacion fallida');
    } catch (err: any) {
      setError(err.message || 'Error de conexion');
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthChrome>
      <AuthLogo />
      {sessionRequest && <section className="mb-4 rounded-xl border border-accent/30 p-4 text-sm" aria-label="Continuar al aula de Academy">
        <p role="status">Inicia sesión con tu cuenta de SofLIA Academy para continuar al aula solicitada.</p>
        <p className="mt-2">Organización: {sessionRequest.organization_slug}. Conservaremos la misma sesión; el aula comprobará tu acceso al entrar.</p>
        {sessionRequestError && <p className="mt-2 text-red-600 dark:text-red-400" role="alert">{sessionRequestError}</p>}
        <button type="button" className="mt-3 underline" onClick={onDismissSessionRequest}>Descartar aula solicitada</button>
      </section>}
      <AuthForm
        identifier={identifier}
        password={password}
        error={error}
        loading={loading}
        onIdentifierChange={setIdentifier}
        onPasswordChange={setPassword}
        onSubmit={handleSubmit}
      />
      {/* Con el interruptor apagado no se monta: la pantalla queda idéntica a
          la anterior a este cambio. */}
      {learningSsoAvailable && (
        <AuthSsoButton
          disabled={loading}
          error={ssoError}
          pending={ssoPending}
          onCancel={cancelLearningSso}
          onStart={() => { void signInWithLearningSso(); }}
        />
      )}
      <AuthVersion version={appPackage.version} />
    </AuthChrome>
  );
}
