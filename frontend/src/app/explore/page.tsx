'use client';

import { ItemBrowser } from '@/components/ItemBrowser';
import { useCategories } from '@/hooks/useCategories';

export default function ExplorePage() {
  const { categories } = useCategories();

  return (
    <div className="min-h-screen bg-page">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-text-primary mb-2">Explorar Items</h1>
          <p className="text-text-secondary">Descubre items disponibles para intercambio</p>
        </div>
        <ItemBrowser categories={categories} />
      </div>
    </div>
  );
}
