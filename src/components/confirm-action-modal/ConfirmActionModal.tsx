import { useId, useLayoutEffect, useRef } from 'react';
import { ActionDetail } from './ActionDetail';
import { getActionTone } from './action-tone';
import { DEFAULT_META, TOOL_META } from './tool-meta';
import type { ConfirmActionModalProps } from './types';

export function ConfirmActionModal(props: ConfirmActionModalProps) {
  if (!props.isOpen) return null;
  return <ConfirmationReview key={props.requestId} {...props} />;
}

function ConfirmationReview({
  toolName,
  description,
  onConfirm,
  onAlways,
  onCancel,
}: ConfirmActionModalProps) {
  const titleId = useId();
  const cardRef = useRef<HTMLElement>(null);
  const titleRef = useRef<HTMLHeadingElement>(null);
  const cancelRef = useRef<HTMLButtonElement>(null);
  const allowAlways = Boolean(onAlways);
  useLayoutEffect(() => {
    const card = cardRef.current;
    if (!card) return;
    const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    return () => {
      if (opener?.isConnected && card.contains(document.activeElement)) opener.focus({ preventScroll: true });
    };
  }, []);
  useLayoutEffect(() => {
    const card = cardRef.current;
    if (card) card.scrollTop = 0;
    // Contenido largo: mantener el inicio legible antes de recorrer las acciones.
    const initial = card && card.scrollHeight > card.clientHeight ? titleRef.current : cancelRef.current;
    initial?.focus({ preventScroll: true });
  }, [toolName, description, allowAlways]);

  const meta = TOOL_META[toolName] || DEFAULT_META;
  const { accentGradient, confirmBtnClass, confirmLabel } = getActionTone(toolName);

  return (
    <section ref={cardRef} aria-labelledby={titleId}
      className="mx-3 mb-2 max-h-[40dvh] shrink-0 overscroll-contain overflow-y-auto bg-card border border-border rounded-xl"
      onKeyDown={event => {
        if (event.key !== 'Escape') return;
        event.preventDefault();
        event.stopPropagation();
        onCancel();
      }}>
        <div className={`h-1 w-full ${accentGradient}`} />
        <div className="p-4">
          <div className="flex items-start gap-4">
            <div className={`flex-shrink-0 w-12 h-12 rounded-xl ${meta.bgColor} border flex items-center justify-center ${meta.color}`}>
              {meta.icon}
            </div>
            <div className="flex-1 min-w-0">
              <h3 ref={titleRef} id={titleId} tabIndex={-1} className="text-base font-semibold text-primary outline-none">
                SofLIA quiere {meta.label.toLowerCase()}
              </h3>
            </div>
          </div>

          <div className="mt-5 p-3.5 bg-surface-2 border border-border rounded-xl">
            <ActionDetail toolName={toolName} description={description} />
          </div>

          {onAlways && <p className="mt-3 text-xs text-secondary">Siempre permitir recuerda este comando exacto para tu usuario y esta carpeta de trabajo.</p>}
          <div className="mt-6 flex flex-wrap items-center gap-3 justify-end">
            <button
              ref={cancelRef}
              type="button"
              onClick={onCancel}
              className="px-5 py-2.5 text-sm font-medium text-primary bg-surface-2 border border-border rounded-xl transition-all active:scale-[0.98] motion-reduce:transition-none motion-reduce:transform-none"
            >
              Cancelar
            </button>
            {onAlways && <button type="button" onClick={onAlways} className="px-5 py-2.5 text-sm font-medium text-primary bg-surface-2 border border-border rounded-xl transition-all active:scale-[0.98] motion-reduce:transition-none motion-reduce:transform-none">Siempre permitir</button>}
            <button
              type="button"
              onClick={onConfirm}
              className={`px-5 py-2.5 text-sm font-medium text-white rounded-xl transition-all active:scale-[0.98] shadow-lg motion-reduce:transition-none motion-reduce:transform-none ${confirmBtnClass}`}
            >
              {confirmLabel}
            </button>
          </div>
        </div>
    </section>
  );
}
