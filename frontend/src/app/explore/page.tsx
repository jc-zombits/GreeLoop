'use client';

import { ItemBrowser } from '@/components/ItemBrowser';
import { useCategories } from '@/hooks/useCategories';

export default function ExplorePage() {
  const { categories } = useCategories();

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-gray-900 mb-2">Explorar Items</h1>
          <p className="text-gray-600">Descubre items disponibles para intercambio</p>
        </div>
        <ItemBrowser categories={categories} />
      </div>
    </div>
  );
}
