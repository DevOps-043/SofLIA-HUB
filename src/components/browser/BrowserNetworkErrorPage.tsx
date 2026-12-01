import { HubGlyph } from '../ui/HubGlyph';

export function BrowserNetworkErrorPage({ title, code, onRetry, onEditAddress, onBack }: {
  title: string;
  code: string;
  onRetry: () => void;
  onEditAddress: () => void;
  onBack?: () => void;
}) {
  return (
    <div className="grid min-h-full place-items-center px-4 py-8">
      <div className="w-full max-w-md rounded-2xl border border-border bg-background p-5 shadow-sm sm:p-7">
        <div role="alert">
          <HubGlyph name="connection" size={32} className="mb-4 text-accent" />
          <h2 className="text-xl font-semibold text-foreground">{title}</h2>
          <p className="mt-2 text-sm text-gray-600 dark:text-gray-300">Revisa la dirección y tu conexión. Puedes volver a intentar la carga.</p>
          <code className="mt-4 block break-all text-xs text-gray-600 dark:text-gray-300">{code}</code>
        </div>
        <div className="mt-5 flex flex-wrap gap-2 text-sm font-medium">
          <button type="button" onClick={onRetry} className="rounded-lg bg-[#0a2540] px-3 py-2 text-white hover:bg-[#113a60] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent dark:bg-accent dark:text-on-accent">Reintentar</button>
          <button type="button" onClick={onEditAddress} className="rounded-lg border border-border px-3 py-2 text-foreground hover:bg-accent/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent">Editar dirección</button>
          {onBack && <button type="button" onClick={onBack} className="rounded-lg px-3 py-2 text-foreground hover:bg-accent/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent">Volver a la página anterior</button>}
        </div>
      </div>
    </div>
  );
}
