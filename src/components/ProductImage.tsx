import { Package } from 'lucide-react';
import { useState } from 'react';

interface ProductImageProps {
  src?: string;
  alt: string;
  className?: string;
  aspectClass?: string;
}

export function ProductImage({
  src,
  alt,
  className = '',
  aspectClass = 'aspect-[4/3]',
}: ProductImageProps) {
  const [failed, setFailed] = useState(false);

  if (!src || failed) {
    return (
      <div
        className={`${aspectClass} w-full bg-gradient-to-br from-[#F2EFE7] to-[#E4DFD3]/70 flex flex-col items-center justify-center gap-2 p-4 text-[#52605D] ${className}`}
        role="img"
        aria-label={alt}
      >
        <Package className="w-8 h-8 text-[#122D2B]/40" strokeWidth={1.5} />
        <span className="text-xs font-medium text-center line-clamp-2 text-[#52605D]">{alt}</span>
      </div>
    );
  }

  return (
    <div className={`${aspectClass} w-full overflow-hidden bg-[#F2EFE7] ${className}`}>
      <img
        src={src}
        alt={alt}
        loading="lazy"
        referrerPolicy="no-referrer"
        onError={() => setFailed(true)}
        className="w-full h-full object-cover transition-transform duration-300"
      />
    </div>
  );
}
