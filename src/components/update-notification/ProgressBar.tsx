import { animate, motion, useMotionValue, useTransform } from 'framer-motion';
import { useEffect, useState } from 'react';

export function ProgressBar({ progress }: { progress: number }) {
  const percent = Number.isFinite(progress) ? Math.min(100, Math.max(0, Math.round(progress))) : 0;
  const [motionPreference] = useState(() => window.matchMedia('(prefers-reduced-motion: reduce)'));
  const [reducedMotion, setReducedMotion] = useState(motionPreference.matches);
  const displayed = useMotionValue(percent);
  const fillWidth = useTransform(displayed, (value) => `${value}%`);
  const label = useTransform(displayed, (value) => `${Math.round(value)}%`);

  useEffect(() => {
    const updatePreference = () => setReducedMotion(motionPreference.matches);
    motionPreference.addEventListener('change', updatePreference);
    updatePreference();
    return () => motionPreference.removeEventListener('change', updatePreference);
  }, [motionPreference]);

  useEffect(() => {
    if (reducedMotion) {
      displayed.jump(percent);
      return;
    }
    const animation = animate(displayed, percent, { type: 'tween', duration: 0.48, ease: [0.22, 1, 0.36, 1] });
    return () => animation.stop();
  }, [displayed, percent, reducedMotion]);

  return (
    <div className="space-y-2 rounded-xl border border-border bg-surface-2 px-3 py-2.5">
      <div aria-hidden="true" className="flex items-center justify-between gap-3 text-xs text-secondary">
        <span>Progreso</span>
        <motion.span className="min-w-13 rounded-md bg-accent/10 px-2 py-0.5 text-right text-[13px] font-semibold text-accent tabular-nums">
          {label}
        </motion.span>
      </div>
      <div
        role="progressbar"
        aria-label="Progreso de descarga"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={percent}
        className="h-2.5 overflow-hidden rounded-full bg-accent/15"
      >
        <motion.div
          className="relative h-full overflow-hidden rounded-full bg-accent"
          style={{ width: fillWidth }}
        >
          <span className="absolute inset-0 bg-linear-to-r from-transparent via-transparent to-white/25" />
          {!reducedMotion && percent > 0 && percent < 100 && (
            <motion.span
              className="absolute inset-y-0 left-0 w-2/5 bg-linear-to-r from-transparent via-white/65 to-transparent"
              initial={{ x: '-100%' }}
              animate={{ x: '260%' }}
              transition={{ duration: 1.3, ease: 'linear', repeat: Infinity, repeatDelay: 1 }}
            />
          )}
        </motion.div>
      </div>
    </div>
  );
}
