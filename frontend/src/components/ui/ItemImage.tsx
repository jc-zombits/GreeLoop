import Image from 'next/image';
import { Package } from 'lucide-react';
import { cn } from '@/lib/utils';

interface ItemImageProps {
  src?: string | null;
  alt: string;
  /** Debe incluir el tamaño: la imagen llena el contenedor */
  className?: string;
}

/** Foto de un ítem, o un ícono si no tiene. Se sirve sin optimizar: ya viene del backend. */
export function ItemImage({ src, alt, className }: ItemImageProps) {
  return (
    <div className={cn('relative overflow-hidden bg-surface-strong flex items-center justify-center', className)}>
      {src ? (
        <Image src={src} alt={alt} fill unoptimized className="object-cover" />
      ) : (
        <Package className="h-1/3 w-1/3 max-h-16 max-w-16 text-text-subtle" aria-hidden />
      )}
    </div>
  );
}
