'use client';

import React, { useState } from 'react';
import { Plus, Search, Grid, List, Eye, Edit, Trash2, Package } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { ItemImage } from '@/components/ui/ItemImage';
import { useMyItems } from '@/hooks/useItems';
import { Loading } from '@/components/ui/Loading';
import api from '@/lib/api';
import { errorMessage, formatDate, ITEM_STATUS_CLASSES } from '@/lib/mappers';
import Link from 'next/link';

const getStatusClass = (status: string) => ITEM_STATUS_CLASSES[status] ?? 'bg-surface-hover text-text-primary';

export default function Items() {
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('Todos');
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
  
  const { items, loading, error, refetch } = useMyItems();
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const handleDeleteItem = async (itemId: string) => {
    if (!window.confirm('¿Estás seguro de que quieres eliminar este item?')) return;
    setDeletingId(itemId);
    try {
      await api.items.delete(itemId);
      await refetch();
    } catch (err) {
      alert(errorMessage(err, 'No se pudo eliminar el item'));
    } finally {
      setDeletingId(null);
    }
  };

  if (loading) {
    return <Loading />;
  }

  if (error) {
    return (
      <div className="min-h-screen bg-page flex items-center justify-center">
        <div className="text-center">
          <h2 className="text-xl font-semibold text-text-primary mb-2">Error al cargar items</h2>
          <p className="text-text-secondary">{error}</p>
          <Button className="mt-4" onClick={refetch}>Reintentar</Button>
        </div>
      </div>
    );
  }

  const filteredItems = items.filter(item => {
    const matchesSearch = item.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
                         item.category.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesStatus = statusFilter === 'Todos' || item.status === statusFilter;
    return matchesSearch && matchesStatus;
  });

  return (
    <div className="min-h-screen bg-page">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-8">
        {/* Header */}
        <div className="mb-8 flex flex-col sm:flex-row justify-between items-start sm:items-center">
          <div>
            <h1 className="text-3xl font-bold text-text-primary">Mis Items</h1>
            <p className="mt-2 text-text-secondary">
              Gestiona tus objetos disponibles para intercambio.
            </p>
          </div>
          <Link href="/items/new">
            <Button className="flex items-center gap-2 mt-4 sm:mt-0">
              <Plus className="h-5 w-5" />
              Publicar Item
            </Button>
          </Link>
        </div>

        {/* Filters */}
        <div className="mb-8 flex flex-col sm:flex-row gap-4">
          <div className="relative flex-1 max-w-md">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-5 w-5 text-text-subtle" />
            <input
              type="text"
              placeholder="Buscar items..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-10 pr-4 py-2 border border-input-border rounded-lg focus:ring-2 focus:ring-green-500 focus:border-transparent text-text-primary placeholder:text-text-muted"
            />
          </div>
          
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-4 py-2 border border-input-border rounded-lg focus:ring-2 focus:ring-green-500 focus:border-transparent text-text-primary"
          >
            <option value="Todos">Todos los estados</option>
            <option value="Disponible">Disponible</option>
            <option value="Reservado">Reservado</option>
            <option value="Intercambiado">Intercambiado</option>
            <option value="Inactivo">Inactivo</option>
          </select>
          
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

        {/* Items Grid/List */}
        {viewMode === 'grid' ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredItems.map((item) => (
              <div key={item.id} className="bg-surface rounded-lg shadow hover:shadow-md transition-shadow">
                <ItemImage src={item.images[0]} alt={item.name} className="h-48 w-full rounded-t-lg" />
                <div className="p-6">
                  <div className="flex justify-between items-start mb-2">
                    <h3 className="text-lg font-semibold text-text-primary line-clamp-1">{item.name}</h3>
                    <span className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${getStatusClass(item.status)}`}>
                      {item.status}
                    </span>
                  </div>
                  <div className="flex justify-between items-center text-sm text-text-muted mb-4">
                    <span>{item.category || 'Sin categoría'}</span>
                    <div className="flex items-center">
                      <Eye className="h-4 w-4 mr-1" />
                      {item.views || 0}
                    </div>
                  </div>
                  <div className="flex gap-2">
                      <Link href={`/items/${item.id}`} className="flex-1">
                        <Button variant="outline" size="sm" className="w-full">
                          Ver
                        </Button>
                      </Link>
                    <Link href={`/items/${item.id}/edit`}>
                      <Button variant="ghost" size="sm">
                        <Edit className="h-4 w-4" />
                      </Button>
                    </Link>
                    <Button 
                      variant="ghost" 
                      size="sm" 
                      className="text-red-600 dark:text-red-400 hover:text-red-700 dark:hover:text-red-300"
                      onClick={() => handleDeleteItem(item.id)}
                      disabled={deletingId === item.id}
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="bg-surface rounded-lg shadow">
            <div className="divide-y divide-border">
              {filteredItems.map((item) => (
                <div key={item.id} className="p-6 hover:bg-surface-muted transition-colors">
                  <div className="flex items-center justify-between">
                      <div className="flex items-center space-x-4">
                        <ItemImage src={item.images[0]} alt={item.name} className="h-16 w-16 rounded-lg" />
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-3">
                            <h3 className="text-lg font-semibold text-text-primary truncate">{item.name}</h3>
                            <span className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${getStatusClass(item.status)}`}>
                              {item.status}
                            </span>
                          </div>
                        <div className="flex items-center gap-4 mt-2 text-sm text-text-muted">
                          <span>{item.category || 'Sin categoría'}</span>
                          <div className="flex items-center">
                            <Eye className="h-4 w-4 mr-1" />
                            {item.views || 0} vistas
                          </div>
                          <span>Publicado: {formatDate(item.createdAt)}</span>
                        </div>
                      </div>
                    </div>
                    <div className="flex gap-2">
                      <Link href={`/items/${item.id}`}>
                        <Button variant="outline" size="sm">
                          Ver
                        </Button>
                      </Link>
                      <Link href={`/items/${item.id}/edit`}>
                        <Button variant="ghost" size="sm">
                          <Edit className="h-4 w-4" />
                        </Button>
                      </Link>
                      <Button 
                        variant="ghost" 
                        size="sm" 
                        className="text-red-600 dark:text-red-400 hover:text-red-700 dark:hover:text-red-300"
                        onClick={() => handleDeleteItem(item.id)}
                        disabled={deletingId === item.id}
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Empty State */}
        {filteredItems.length === 0 && (
          <div className="text-center py-12">
            <Package className="mx-auto h-12 w-12 text-text-subtle" />
            <h3 className="mt-2 text-sm font-medium text-text-primary">No se encontraron items</h3>
            <p className="mt-1 text-sm text-text-muted">
              {searchTerm || statusFilter !== 'Todos' 
                ? 'Intenta ajustar los filtros de búsqueda.'
                : 'Comienza publicando tu primer item para intercambio.'
              }
            </p>
            {!searchTerm && statusFilter === 'Todos' && (
              <div className="mt-6">
                <Link href="/items/new">
                  <Button>
                    <Plus className="h-5 w-5 mr-2" />
                    Publicar primer item
                  </Button>
                </Link>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
