import Link from 'next/link';
import { MapPin } from 'lucide-react';
import { ItemImage } from '@/components/ui/ItemImage';
import type { Item } from '@/types';

interface ItemCardProps {
  item: Item;
  layout?: 'grid' | 'list';
}

export function ItemCard({ item, layout = 'grid' }: ItemCardProps) {
  const isList = layout === 'list';
  const rating = item.owner.reputation_score;

  return (
    <Link
      href={`/items/${item.id}`}
      className={`block bg-surface rounded-lg shadow hover:shadow-md transition-shadow overflow-hidden ${isList ? 'flex' : ''}`}
    >
      <ItemImage src={item.images[0]} alt={item.name} className={isList ? 'h-40 w-48 flex-shrink-0' : 'h-48 w-full'} />
      <div className="p-4 flex-1 min-w-0 space-y-2">
        <h3 className="text-lg font-semibold text-text-primary line-clamp-1">{item.name}</h3>
        <div className="flex justify-between items-center gap-2 text-sm">
          <span className="bg-green-100 dark:bg-green-900/50 text-green-800 dark:text-green-300 px-2 py-1 rounded-full truncate">{item.category}</span>
          <span className="text-text-secondary">{item.condition}</span>
        </div>
        <p className="flex items-center text-sm text-text-secondary">
          <MapPin className="h-4 w-4 mr-1 flex-shrink-0" />
          <span className="truncate">{item.location || 'Ubicación no especificada'}</span>
        </p>
        <div className="flex justify-between items-center text-sm">
          <span className="text-text-secondary truncate">Por @{item.owner.username}</span>
          <span className="text-yellow-600 dark:text-yellow-400">{rating ? `★ ${rating.toFixed(1)}` : 'Sin calificar'}</span>
        </div>
        {item.estimatedValue !== undefined && (
          <p className="text-sm text-text-secondary">Valor estimado: ${item.estimatedValue.toLocaleString('es-CO')}</p>
        )}
      </div>
    </Link>
  );
}
