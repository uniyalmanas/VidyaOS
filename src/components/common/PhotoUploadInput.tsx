import React, { useRef, useState } from 'react';
import { Camera, Upload, X, User } from 'lucide-react';

interface PhotoUploadInputProps {
  label?: string;
  hint?: string;
  helperText?: string;
  currentValue?: string;
  value?: string;
  name?: string;
  onChange: (dataUrl: string) => void;
  onClear?: () => void;
  className?: string;
}

export const PhotoUploadInput: React.FC<PhotoUploadInputProps> = ({
  label = 'Profile Photo',
  hint,
  helperText,
  currentValue,
  value,
  name,
  onChange,
  onClear,
  className = ''
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const activeValue = value !== undefined ? value : currentValue || '';
  const resolvedHint = helperText || hint || 'Upload genuine photo (max 5 MB, auto-cropped to square)';
  const [preview, setPreview] = useState<string>(activeValue);

  React.useEffect(() => {
    setPreview(activeValue);
  }, [activeValue]);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      alert('Please upload a valid image file (JPG, PNG, or WebP).');
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      const rawResult = reader.result as string;
      const img = new Image();
      img.onload = () => {
        try {
          const canvas = document.createElement('canvas');
          const targetDim = 180;
          canvas.width = targetDim;
          canvas.height = targetDim;
          const ctx = canvas.getContext('2d');
          const minSide = Math.min(img.width, img.height);
          const startX = (img.width - minSide) / 2;
          const startY = (img.height - minSide) / 2;

          if (ctx) {
            ctx.imageSmoothingEnabled = true;
            ctx.imageSmoothingQuality = 'high';
            ctx.drawImage(img, startX, startY, minSide, minSide, 0, 0, targetDim, targetDim);
            const compressed = canvas.toDataURL('image/jpeg', 0.85);
            setPreview(compressed);
            onChange(compressed);
            return;
          }
        } catch (_) {}

        setPreview(rawResult);
        onChange(rawResult);
      };
      img.src = rawResult;
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleRemove = (e: React.MouseEvent) => {
    e.stopPropagation();
    setPreview('');
    onChange('');
    if (onClear) onClear();
  };

  return (
    <div className={`space-y-1.5 ${className}`}>
      {label && (
        <label className="block text-xs font-semibold text-[var(--fb-text-primary)]">
          {label}
        </label>
      )}

      <div className="flex items-center gap-3">
        {/* Avatar Square Preview */}
        <div
          onClick={() => fileInputRef.current?.click()}
          className="relative group w-14 h-14 rounded-xl border border-dashed border-[var(--fb-border)] hover:border-[var(--fb-primary)] bg-[var(--fb-bg-surface-raised)] flex items-center justify-center overflow-hidden cursor-pointer transition-colors flex-shrink-0"
          title="Click to select photo"
        >
          {preview ? (
            <>
              <img
                src={preview}
                alt="Profile Preview"
                className="w-full h-full object-cover"
              />
              <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 flex items-center justify-center transition-opacity text-white">
                <Camera className="w-4 h-4" />
              </div>
            </>
          ) : (
            <div className="flex flex-col items-center justify-center text-[var(--fb-text-muted)] group-hover:text-[var(--fb-primary)] transition-colors">
              <Camera className="w-5 h-5 mb-0.5" />
              <span className="text-[9px] font-medium">Add</span>
            </div>
          )}
        </div>

        {/* Action Buttons & Hint */}
        <div className="min-w-0 space-y-1 flex-1">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded-lg border border-[var(--fb-border)] bg-[var(--fb-bg-surface)] hover:bg-[var(--fb-bg-surface-hover)] text-[var(--fb-text-primary)] cursor-pointer transition-colors"
            >
              <Upload className="w-3.5 h-3.5" />
              <span>{preview ? 'Change photo' : 'Upload photo'}</span>
            </button>

            {preview && (
              <button
                type="button"
                onClick={handleRemove}
                className="inline-flex items-center gap-1 px-2 py-1 text-xs font-medium rounded-lg text-rose-600 dark:text-rose-400 hover:bg-rose-500/10 cursor-pointer transition-colors"
              >
                <X className="w-3.5 h-3.5" />
                <span>Remove</span>
              </button>
            )}
          </div>
          {resolvedHint && (
            <p className="text-[11px] text-[var(--fb-text-muted)] truncate">
              {resolvedHint}
            </p>
          )}
        </div>

        <input
          ref={fileInputRef}
          type="file"
          accept="image/png,image/jpeg,image/webp"
          className="hidden"
          onChange={handleFileChange}
        />
      </div>
    </div>
  );
};
