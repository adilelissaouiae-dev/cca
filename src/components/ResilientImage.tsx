import { useState } from 'react';
import { Shield } from 'lucide-react';
import { useOptionalWatermarkLogo } from '../context/ClubContext';
import { sanitizeImageUrl } from '../utils/security';
import { getEffectiveWatermarkLogoUrl } from '../utils/watermark';

interface ResilientImageProps {
  src?: string;
  alt: string;
  className?: string;
  fallbackTitle?: string;
  protectImage?: boolean;
  watermarkLogoUrl?: string;
  compactWatermark?: boolean;
}

export function ResilientImage({
  src,
  alt,
  className = '',
  fallbackTitle,
  protectImage = true,
  watermarkLogoUrl,
  compactWatermark = false,
}: ResilientImageProps) {
  const [hasError, setHasError] = useState(false);
  const contextWatermarkLogo = useOptionalWatermarkLogo();
  const safeSrc = sanitizeImageUrl(src);
  const activeLogo = getEffectiveWatermarkLogoUrl(watermarkLogoUrl || contextWatermarkLogo);

  if (!safeSrc || hasError) {
    return (
      <div
        className={`flex flex-col items-center justify-center bg-gradient-to-br from-[#2B0A10] to-[#140407] text-neutral-200 p-6 text-center ${className}`}
        role="img"
        aria-label={alt}
      >
        <Shield className="w-10 h-10 text-[#C8102E] mb-3" strokeWidth={1.5} />
        <span className="font-display text-sm font-bold text-white">
          {fallbackTitle || alt}
        </span>
      </div>
    );
  }

  if (!protectImage) {
    return (
      <img
        src={safeSrc}
        alt={alt}
        referrerPolicy="no-referrer"
        onError={() => setHasError(true)}
        className={className}
      />
    );
  }

  return (
    <div
      className="relative isolate w-full h-full overflow-hidden select-none"
      onContextMenu={(e) => e.preventDefault()}
    >
      <img
        src={safeSrc}
        alt={alt}
        referrerPolicy="no-referrer"
        draggable={false}
        onContextMenu={(e) => e.preventDefault()}
        onDragStart={(e) => e.preventDefault()}
        onError={() => setHasError(true)}
        className={`${className} select-none`}
      />
      <div
        aria-hidden="true"
        className="absolute inset-0 z-[1] select-none"
        onContextMenu={(e) => e.preventDefault()}
        onDragStart={(e) => e.preventDefault()}
      />
      <div
        aria-hidden="true"
        className={`pointer-events-none select-none z-[2] absolute ${
          compactWatermark ? 'bottom-1 left-1' : 'bottom-2 left-2 sm:bottom-3 sm:left-3'
        }`}
      >
        <img
          src={activeLogo}
          alt=""
          draggable={false}
          className={`${
            compactWatermark ? 'w-5 h-5' : 'w-8 h-8 sm:w-10 sm:h-10'
          } object-contain opacity-80 drop-shadow-[0_1px_3px_rgba(0,0,0,0.65)]`}
        />
      </div>
    </div>
  );
}
