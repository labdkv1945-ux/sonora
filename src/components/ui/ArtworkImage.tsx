import { useState } from 'react';
import { Disc3, User } from 'lucide-react';

interface ArtworkImageProps {
  src?: string;
  alt: string;
  className?: string;
  rounded?: string;
  isArtist?: boolean;
}

export function ArtworkImage({
  src,
  alt,
  className = '',
  rounded = 'rounded-xl',
  isArtist = false,
}: ArtworkImageProps) {
  const [failed, setFailed] = useState(false);

  if (!src || failed) {
    return (
      <div
        className={`flex items-center justify-center bg-gradient-to-br from-[var(--bg-surface-elevated)] to-[var(--bg-surface)] text-[var(--text-muted)] select-none ${rounded} ${className}`}
        aria-label={alt}
      >
        {isArtist ? <User className="w-1/3 h-1/3 opacity-55" /> : <Disc3 className="w-1/3 h-1/3 opacity-55" />}
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      loading="lazy"
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={`object-cover bg-[var(--bg-surface-elevated)] ${rounded} ${className}`}
    />
  );
}
