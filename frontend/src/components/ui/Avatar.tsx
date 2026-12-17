import Image from 'next/image';
import { cn } from '@/lib/utils';

interface AvatarProps {
  src?: string | null;
  name?: string;
  className?: string;
}

/** Foto de perfil, o la inicial del nombre si no tiene. */
export function Avatar({ src, name = '', className }: AvatarProps) {
  // El backend envía /api/placeholder/... cuando no hay foto; esa imagen no existe
  const hasPhoto = !!src && !src.startsWith('/api/placeholder');
  return (
    <div
      className={cn(
        'relative flex h-10 w-10 flex-shrink-0 items-center justify-center overflow-hidden rounded-full bg-green-100 dark:bg-green-900/50 font-semibold text-green-800 dark:text-green-300',
        className
      )}
    >
      {hasPhoto ? (
        <Image src={src} alt={name} fill unoptimized className="object-cover" />
      ) : (
        <span aria-hidden>{name.trim().charAt(0).toUpperCase() || '?'}</span>
      )}
    </div>
  );
}
