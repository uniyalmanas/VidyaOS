import React, { useEffect, useState } from 'react';

export interface StudentAvatarProps {
  src?: string;
  name: string;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

const AVATAR_PALETTE = [
  { background: '#E0E7FF', color: '#3730A3' },
  { background: '#DCFCE7', color: '#166534' },
  { background: '#FEF3C7', color: '#92400E' },
  { background: '#E0F2FE', color: '#075985' },
  { background: '#FCE7F3', color: '#9D174D' }
];

function initialsFor(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

function paletteFor(name: string) {
  const hash = Array.from(name).reduce((total, char) => total + char.charCodeAt(0), 0);
  return AVATAR_PALETTE[hash % AVATAR_PALETTE.length];
}

/** Consistent person avatar: real uploaded image when available, deterministic initials otherwise. */
export const StudentAvatar: React.FC<StudentAvatarProps> = ({
  src,
  name,
  size = 'md',
  className = ''
}) => {
  const [imageFailed, setImageFailed] = useState(false);

  useEffect(() => setImageFailed(false), [src]);

  const sizeClasses = {
    sm: 'h-7 w-7 text-[10px]',
    md: 'h-9 w-9 text-xs',
    lg: 'h-11 w-11 text-sm'
  } as const;

  const palette = paletteFor(name || 'VidyaOS');

  return (
    <span
      className={`inline-flex flex-shrink-0 items-center justify-center overflow-hidden rounded-full border border-[var(--fb-border)] font-semibold ${sizeClasses[size]} ${className}`}
      style={{ backgroundColor: palette.background, color: palette.color }}
      title={name}
    >
      {src && !imageFailed ? (
        <img
          src={src}
          alt={name}
          loading="lazy"
          onError={() => setImageFailed(true)}
          className="h-full w-full object-cover"
        />
      ) : (
        initialsFor(name)
      )}
    </span>
  );
};
