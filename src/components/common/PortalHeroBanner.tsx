import React, { useState } from 'react';
import { Sparkles, GraduationCap } from 'lucide-react';
import { getVisualAsset, type VisualAssetKey } from '../../lib/visualAssets';

interface PortalHeroBannerProps {
  roleLabel: string;
  title: string;
  subtitle: string;
  assetKey: VisualAssetKey;
  caption: string;
  badges?: React.ReactNode;
  actions?: React.ReactNode;
  className?: string;
}

export const PortalHeroBanner: React.FC<PortalHeroBannerProps> = ({
  roleLabel,
  title,
  subtitle,
  assetKey,
  caption,
  badges,
  actions,
  className = ''
}) => {
  const [loaded, setLoaded] = useState(false);
  const [failed, setFailed] = useState(false);
  const src = getVisualAsset(assetKey);

  return (
    <div
      className={`vidya-portal-hero relative overflow-hidden rounded-[12px] border border-[var(--fb-border)] bg-[var(--fb-bg-surface)] shadow-xs ${className}`}
    >
      <div className="p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4 lg:gap-6">
        <div className="space-y-2.5 flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-amber-500/10 text-amber-700 dark:text-amber-300 border border-amber-500/25">
              <Sparkles className="w-3.5 h-3.5 text-amber-500" />
              <span>{roleLabel}</span>
            </span>
            {badges}
          </div>

          <h2 className="text-xl sm:text-2xl font-bold font-display tracking-tight text-[var(--fb-text-primary)] truncate">
            {title}
          </h2>

          <p className="text-[13.5px] text-[var(--fb-text-secondary)] leading-relaxed max-w-2xl">
            {subtitle}
          </p>

          {actions && <div className="flex flex-wrap items-center gap-2 pt-1">{actions}</div>}
        </div>

        <div className="relative w-full lg:w-64 xl:w-72 h-32 sm:h-36 flex-shrink-0 rounded-xl overflow-hidden border border-[var(--fb-border)] bg-slate-100 dark:bg-slate-800 shadow-sm group">
          {!loaded && !failed && (
            <div className="absolute inset-0 animate-pulse bg-slate-200 dark:bg-slate-800" />
          )}

          {!failed ? (
            <img
              src={src}
              alt={caption}
              onLoad={() => setLoaded(true)}
              onError={() => setFailed(true)}
              className={`w-full h-full object-cover object-center transition-all duration-500 group-hover:scale-[1.03] ${
                loaded ? 'opacity-100' : 'opacity-0'
              }`}
            />
          ) : (
            <div className="w-full h-full flex flex-col items-center justify-center bg-gradient-to-br from-blue-600/15 via-indigo-500/10 to-amber-500/15 p-3 text-center">
              <GraduationCap className="w-8 h-8 text-[var(--fb-primary)] mb-1" />
              <span className="text-xs font-semibold text-[var(--fb-text-primary)]">{caption}</span>
            </div>
          )}

          <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-slate-950/80 via-slate-950/30 to-transparent px-3 py-1.5 flex items-center justify-between">
            <span className="text-[11px] font-medium text-white truncate">{caption}</span>
          </div>
        </div>
      </div>
    </div>
  );
};
