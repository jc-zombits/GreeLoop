'use client';

import { useEffect, useState } from 'react';
import { Grid, List, Package, Search } from 'lucide-react';
import { ItemCard } from '@/components/ItemCard';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Loading } from '@/components/ui/Loading';
import api from '@/lib/api';
import { ITEM_CONDITIONS } from '@/lib/constants';
import { errorMessage, mapListItem } from '@/lib/mappers';
import type { Category, Item } from '@/types';
import type { ApiItemCondition, ItemListParams } from '@/types/api';

const PAGE_SIZE = 20;

const SORTS: Record<string, { label: string; params: Pick<ItemListParams, 'sort_by' | 'sort_order'> }> = {
  recent: { label: 'Más recientes', params: { sort_by: 'created_at', sort_order: 'desc' } },
  popular: { label: 'Más vistos', params: { sort_by: 'view_count', sort_order: 'desc' } },
  'value-high': { label: 'Valor: mayor a menor', params: { sort_by: 'estimated_value', sort_order: 'desc' } },
  'value-low': { label: 'Valor: menor a mayor', params: { sort_by: 'estimated_value', sort_order: 'asc' } },
};

interface ItemBrowserProps {
  /** Fija la categoría (página de una categoría) */
  categoryId?: string;
  /** Muestra el filtro de categoría con estas opciones */
  categories?: Category[];
}

/** Búsqueda de ítems disponibles; los filtros y el orden se aplican en el servidor. */
export function ItemBrowser({ categoryId, categories }: ItemBrowserProps) {
  const [items, setItems] = useState<Item[]>([]);
  const [total, setTotal] = useState(0);
  const [hasNext, setHasNext] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('');
  const [condition, setCondition] = useState<ApiItemCondition | ''>('');
  const [sort, setSort] = useState('recent');
  const [layout, setLayout] = useState<'grid' | 'list'>('grid');

  // Esperar a que se deje de escribir antes de buscar
  useEffect(() => {
    const timeout = setTimeout(() => {
      setQuery(search.trim());
      setPage(1);
    }, 350);
    return () => clearTimeout(timeout);
  }, [search]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    api.items
      .list({
        query,
        category_id: categoryId ?? category,
        condition: condition || undefined,
        ...SORTS[sort].params,
        page,
        page_size: PAGE_SIZE,
      })
      .then((response) => {
        if (!active) return;
        const loaded = response.items.map(mapListItem);
        setItems((prev) => (page === 1 ? loaded : [...prev, ...loaded]));
        setTotal(response.total);
        setHasNext(response.has_next);
        setError(null);
      })
      .catch((err) => active && setError(errorMessage(err, 'Error al cargar los items')))
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, [query, categoryId, category, condition, sort, page]);

  const selectClass =
    'px-3 py-2 border border-input-border rounded-lg focus:outline-none focus:ring-2 focus:ring-green-500 text-text-primary bg-input-bg';

  return (
    <>
      <div className="bg-surface rounded-lg shadow p-6 mb-8 flex flex-col lg:flex-row lg:items-center gap-4">
        <div className="relative flex-1">
          <Search className="absolute z-10 left-3 top-1/2 -translate-y-1/2 text-text-subtle h-5 w-5" />
          <Input
            type="search"
            aria-label="Buscar items"
            placeholder="Buscar items..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-10"
          />
        </div>
        {categories && (
          <select
            aria-label="Categoría"
            value={category}
            onChange={(e) => { setCategory(e.target.value); setPage(1); }}
            className={selectClass}
          >
            <option value="">Todas las categorías</option>
            {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
        )}
        <select
          aria-label="Estado del item"
          value={condition}
          onChange={(e) => { setCondition(e.target.value as ApiItemCondition | ''); setPage(1); }}
          className={selectClass}
        >
          <option value="">Todos los estados</option>
          {ITEM_CONDITIONS.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}
        </select>
        <select
          aria-label="Orden"
          value={sort}
          onChange={(e) => { setSort(e.target.value); setPage(1); }}
          className={selectClass}
        >
          {Object.entries(SORTS).map(([key, { label }]) => <option key={key} value={key}>{label}</option>)}
        </select>
        <div className="flex gap-2">
          <Button aria-label="Ver en cuadrícula" variant={layout === 'grid' ? 'primary' : 'outline'} size="sm" onClick={() => setLayout('grid')}>
            <Grid className="h-4 w-4" />
          </Button>
          <Button aria-label="Ver en lista" variant={layout === 'list' ? 'primary' : 'outline'} size="sm" onClick={() => setLayout('list')}>
            <List className="h-4 w-4" />
          </Button>
        </div>
      </div>

      {error ? (
        <p role="alert" className="text-center py-12 text-red-600 dark:text-red-400">{error}</p>
      ) : loading && page === 1 ? (
        <Loading text="Cargando items..." />
      ) : items.length === 0 ? (
        <div className="text-center py-12 bg-surface rounded-lg shadow">
          <Package className="mx-auto h-12 w-12 text-text-subtle" />
          <h3 className="mt-2 text-sm font-medium text-text-primary">No se encontraron items</h3>
          <p className="mt-1 text-sm text-text-muted">Prueba con otros filtros. Tus propios items están en &quot;Mis Items&quot;.</p>
        </div>
      ) : (
        <>
          <p className="mb-4 text-text-secondary">{total} {total === 1 ? 'item encontrado' : 'items encontrados'}</p>
          <div className={layout === 'grid' ? 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6' : 'space-y-4'}>
            {items.map((item) => <ItemCard key={item.id} item={item} layout={layout} />)}
          </div>
          {hasNext && (
            <div className="mt-8 text-center">
              <Button variant="outline" disabled={loading} onClick={() => setPage((p) => p + 1)}>
                {loading ? 'Cargando...' : 'Cargar más'}
              </Button>
            </div>
          )}
        </>
      )}
    </>
  );
}
