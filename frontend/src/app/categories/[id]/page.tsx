'use client';

import { useParams } from 'next/navigation';
import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';
import { ItemBrowser } from '@/components/ItemBrowser';
import { Button } from '@/components/ui/Button';
import { CategoryIcon } from '@/components/ui/CategoryIcon';
import { Loading } from '@/components/ui/Loading';
import { useCategories } from '@/hooks/useCategories';

export default function CategoryDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { categories, loading, error } = useCategories();
  const category = categories.find((c) => c.id === id);

  if (loading) return <Loading fullScreen />;

  if (!category) {
    return (
      <div className="min-h-screen bg-page flex items-center justify-center">
        <div className="text-center">
          <h1 className="text-2xl font-bold text-text-primary mb-4">Categoría no encontrada</h1>
          <p className="text-text-secondary mb-6">{error || 'La categoría que buscas no existe o ha sido eliminada.'}</p>
          <Link href="/categories">
            <Button>Volver a categorías</Button>
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-page">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <Link href="/categories" className="inline-flex items-center text-green-600 dark:text-green-400 hover:text-green-700 dark:hover:text-green-300 mb-4">
          <ArrowLeft className="h-4 w-4 mr-2" />
          Volver a categorías
        </Link>
        <div className="flex items-center gap-4 mb-8">
          <CategoryIcon icon={category.icon} color={category.color} />
          <h1 className="text-3xl font-bold text-text-primary">{category.name}</h1>
        </div>
        <ItemBrowser categoryId={category.id} />
      </div>
    </div>
  );
}
