'use client';

import React, { useState } from 'react';
import { Search, Grid, List, Package } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { CategoryIcon } from '@/components/ui/CategoryIcon';
import { Loading } from '@/components/ui/Loading';
import { useCategories } from '@/hooks/useCategories';
import Link from 'next/link';

export default function Categories() {
  const { categories, loading, error } = useCategories();
  const [searchTerm, setSearchTerm] = useState('');
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');

  const filteredCategories = categories.filter(category =>
    category.name.toLowerCase().includes(searchTerm.toLowerCase())
  );

  if (loading) return <Loading fullScreen />;

  return (
    <div className="min-h-screen bg-page">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-8">
        {/* Header */}
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-text-primary">Categorías</h1>
          <p className="mt-2 text-text-secondary">
            Explora las diferentes categorías de items disponibles para intercambio.
          </p>
        </div>

        {/* Search and Filters */}
        <div className="mb-8 flex flex-col sm:flex-row gap-4 justify-between">
          <div className="relative flex-1 max-w-md">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-5 w-5 text-text-subtle" />
            <input
              type="text"
              placeholder="Buscar categorías..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-10 pr-4 py-2 border border-input-border rounded-lg focus:ring-2 focus:ring-green-500 focus:border-transparent text-text-primary placeholder:text-text-muted"
            />
          </div>
          
          <div className="flex gap-2">
            <Button
              variant={viewMode === 'grid' ? 'primary' : 'outline'}
              size="sm"
              onClick={() => setViewMode('grid')}
            >
              <Grid className="h-4 w-4" />
            </Button>
            <Button
              variant={viewMode === 'list' ? 'primary' : 'outline'}
              size="sm"
              onClick={() => setViewMode('list')}
            >
              <List className="h-4 w-4" />
            </Button>
          </div>
        </div>

        {/* Categories Grid/List */}
        {viewMode === 'grid' ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredCategories.map((category) => {
              return (
                <Link key={category.id} href={`/categories/${category.id}`}>
                  <div className="bg-surface rounded-lg shadow hover:shadow-md transition-shadow p-6 cursor-pointer">
                    <div className="flex items-center mb-4">
                      <CategoryIcon icon={category.icon} color={category.color} />
                      <div className="ml-4">
                        <h3 className="text-lg font-semibold text-text-primary">{category.name}</h3>
                        <p className="text-sm text-text-muted">{category.itemCount} items</p>
                      </div>
                    </div>
                    <div className="mt-4">
                      <Button variant="outline" size="sm" className="w-full">
                        Explorar
                      </Button>
                    </div>
                  </div>
                </Link>
              );
            })}
          </div>
        ) : (
          <div className="bg-surface rounded-lg shadow">
            <div className="divide-y divide-border">
              {filteredCategories.map((category) => {
                return (
                  <Link key={category.id} href={`/categories/${category.id}`}>
                    <div className="p-6 hover:bg-surface-muted transition-colors cursor-pointer">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center">
                          <CategoryIcon icon={category.icon} color={category.color} />
                          <div className="ml-4">
                            <h3 className="text-lg font-semibold text-text-primary">{category.name}</h3>
                          </div>
                        </div>
                        <div className="text-right">
                          <p className="text-sm font-medium text-text-primary">{category.itemCount} items</p>
                          <Button variant="outline" size="sm" className="mt-2">
                            Explorar
                          </Button>
                        </div>
                      </div>
                    </div>
                  </Link>
                );
              })}
            </div>
          </div>
        )}

        {/* Empty State */}
        {filteredCategories.length === 0 && (
          <div className="text-center py-12">
            <Package className="mx-auto h-12 w-12 text-text-subtle" />
            <h3 className="mt-2 text-sm font-medium text-text-primary">No se encontraron categorías</h3>
            <p className="mt-1 text-sm text-text-muted">
              {error || 'Intenta con otros términos de búsqueda.'}
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
