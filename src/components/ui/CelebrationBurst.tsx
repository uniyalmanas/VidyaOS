import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';

interface CelebrationBurstProps {
  trigger: number | boolean;
  label?: string;
}

const COLORS = ['#2563EB', '#F59E0B', '#10B981', '#EC4899', '#8B5CF6', '#06B6D4'];

const PARTICLES = Array.from({ length: 24 }, (_, i) => {
  const angle = (i / 24) * Math.PI * 2;
  const distance = 75 + ((i * 37) % 85);
  return {
    id: i,
    x: Math.cos(angle) * distance,
    y: Math.sin(angle) * distance - 25,
    rotate: (i % 2 === 0 ? 1 : -1) * (120 + i * 18),
    color: COLORS[i % COLORS.length],
    size: i % 3 === 0 ? 9 : 7,
    isCircle: i % 4 === 0
  };
});

export const CelebrationBurst: React.FC<CelebrationBurstProps> = ({ trigger, label }) => {
  const [active, setActive] = useState(false);

  useEffect(() => {
    if (!trigger) return;
    setActive(true);
    const timer = window.setTimeout(() => setActive(false), 1600);
    return () => window.clearTimeout(timer);
  }, [trigger]);

  return (
    <AnimatePresence>
      {active && (
        <div
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 z-[100] flex items-center justify-center overflow-hidden"
        >
          <div className="relative flex items-center justify-center">
            {PARTICLES.map((p) => (
              <motion.span
                key={p.id}
                initial={{ opacity: 1, x: 0, y: 0, scale: 0.4, rotate: 0 }}
                animate={{ opacity: 0, x: p.x, y: p.y, scale: 1.15, rotate: p.rotate }}
                exit={{ opacity: 0 }}
                transition={{ duration: 1.25, ease: [0.16, 1, 0.3, 1] }}
                style={{
                  width: p.size,
                  height: p.size,
                  backgroundColor: p.color,
                  borderRadius: p.isCircle ? '9999px' : '2px',
                  position: 'absolute'
                }}
              />
            ))}

            {label && (
              <motion.div
                initial={{ opacity: 0, scale: 0.85, y: 10 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.9, y: -12 }}
                transition={{ duration: 0.25 }}
                className="rounded-full bg-slate-900/90 dark:bg-white/95 px-4 py-1.5 text-xs font-bold text-white dark:text-slate-900 shadow-lg"
              >
                {label}
              </motion.div>
            )}
          </div>
        </div>
      )}
    </AnimatePresence>
  );
};
