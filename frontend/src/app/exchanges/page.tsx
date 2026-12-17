'use client';

import { useCallback, useEffect, useState } from 'react';
import { Search, ArrowUpDown, Clock, CheckCircle, XCircle, Package, MessageCircle } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { ItemImage } from '@/components/ui/ItemImage';
import { Loading } from '@/components/ui/Loading';
import api from '@/lib/api';
import { errorMessage, exchangeStatus, formatDate } from '@/lib/mappers';
import type { ApiExchangeListItem, ApiExchangeStatus } from '@/types/api';
import Link from 'next/link';

// Grupos que se muestran en los contadores y en el filtro
const GROUPS: Record<string, { label: string; icon: typeof Clock; color: string; statuses: ApiExchangeStatus[] }> = {
  pending: { label: 'Pendientes', icon: Clock, color: 'text-yellow-600 dark:text-yellow-400', statuses: ['pending', 'counter_offered'] },
  active: { label: 'En proceso', icon: ArrowUpDown, color: 'text-blue-600 dark:text-blue-400', statuses: ['accepted', 'confirmed', 'in_progress', 'disputed'] },
  completed: { label: 'Completados', icon: CheckCircle, color: 'text-green-600 dark:text-green-400', statuses: ['completed'] },
  cancelled: { label: 'Cancelados', icon: XCircle, color: 'text-red-600 dark:text-red-400', statuses: ['cancelled', 'rejected'] }
};

const groupOf = (status: ApiExchangeStatus) =>
  Object.keys(GROUPS).find(key => GROUPS[key].statuses.includes(status)) ?? 'active';

export default function Exchanges() {
  const [searchTerm, setSearchTerm] = useState('');
  const [groupFilter, setGroupFilter] = useState('all');
  const [exchanges, setExchanges] = useState<ApiExchangeListItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      setError(null);
      const response = await api.exchanges.list({ page_size: 100 });
      setExchanges(response.exchanges);
    } catch (err) {
      setError(errorMessage(err, 'Error al cargar los intercambios'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const term = searchTerm.toLowerCase();
  const filteredExchanges = exchanges.filter(exchange =>
    [exchange.requester_item_title, exchange.owner_item_title, exchange.other_user_username]
      .some(text => text.toLowerCase().includes(term)) &&
    (groupFilter === 'all' || groupOf(exchange.status) === groupFilter)
  );

  if (loading) return <Loading fullScreen text="Cargando intercambios..." />;

  return (
    <div className="min-h-screen bg-page">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-8">
        {/* Header */}
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-text-primary">Intercambios</h1>
          <p className="mt-2 text-text-secondary">
            Gestiona tus intercambios activos y revisa el historial de transacciones.
          </p>
        </div>

        {/* Quick Actions */}
        <div className="mb-8 flex flex-wrap gap-4">
          <Link href="/items/new">
            <Button className="flex items-center gap-2">
              <Package className="h-5 w-5" />
              Publicar Item
            </Button>
          </Link>
          <Link href="/explore">
            <Button variant="outline">
              Explorar Items
            </Button>
          </Link>
          <Link href="/items">
            <Button variant="outline">
              Ver Mis Items
            </Button>
          </Link>
        </div>

        {/* Stats */}
        <div className="mb-8 grid grid-cols-2 sm:grid-cols-4 gap-4">
          {Object.entries(GROUPS).map(([key, { label, icon: Icon, color }]) => (
            <div key={key} className="bg-surface rounded-lg shadow p-4 flex items-center">
              <Icon className={`h-8 w-8 ${color}`} />
              <div className="ml-3">
                <p className="text-sm font-medium text-text-secondary">{label}</p>
                <p className="text-2xl font-bold text-text-primary">
                  {exchanges.filter(exchange => groupOf(exchange.status) === key).length}
                </p>
              </div>
            </div>
          ))}
        </div>

        {error && (
          <div role="alert" className="mb-8 rounded-lg bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800 p-4 text-red-700 dark:text-red-300">
            {error}{' '}
            <button onClick={load} className="font-medium underline">Reintentar</button>
          </div>
        )}

        {/* Filters */}
        <div className="mb-8 flex flex-col sm:flex-row gap-4">
          <div className="relative flex-1 max-w-md">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-5 w-5 text-text-subtle" />
            <input
              type="text"
              placeholder="Buscar intercambios..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-10 pr-4 py-2 border border-input-border rounded-lg focus:ring-2 focus:ring-green-500 focus:border-transparent text-text-primary placeholder:text-text-muted"
            />
          </div>
          
          <select
            value={groupFilter}
            onChange={(e) => setGroupFilter(e.target.value)}
            aria-label="Filtrar por estado"
            className="px-4 py-2 border border-input-border rounded-lg focus:ring-2 focus:ring-green-500 focus:border-transparent text-text-primary"
          >
            <option value="all">Todos los estados</option>
            {Object.entries(GROUPS).map(([key, { label }]) => <option key={key} value={key}>{label}</option>)}
          </select>
        </div>

        {/* Exchanges List */}
        <div className="space-y-6">
          {filteredExchanges.map((exchange) => {
            const status = exchangeStatus(exchange.status);
            return (
              <div key={exchange.id} className="bg-surface rounded-lg shadow hover:shadow-md transition-shadow p-6">
                <div className="flex items-start justify-between gap-4 mb-4">
                  <div>
                    <h3 className="text-lg font-semibold text-text-primary">
                      Con{' '}
                      <Link href={`/users/${exchange.other_user_id}`} className="text-green-600 dark:text-green-400 hover:text-green-700 dark:hover:text-green-300">
                        @{exchange.other_user_username}
                      </Link>
                      {exchange.other_user_rating ? (
                        <span className="ml-2 text-sm font-normal text-yellow-600 dark:text-yellow-400">★ {exchange.other_user_rating.toFixed(1)}</span>
                      ) : null}
                    </h3>
                    <p className="text-sm text-text-muted">Iniciado el {formatDate(exchange.created_at)}</p>
                  </div>
                  <div className="flex flex-wrap justify-end gap-2">
                    {exchange.requires_action && (
                      <span className="px-3 py-1 text-sm font-semibold rounded-full bg-orange-100 dark:bg-orange-900/50 text-orange-800 dark:text-orange-300">
                        Requiere tu acción
                      </span>
                    )}
                    <span className={`px-3 py-1 text-sm font-semibold rounded-full ${status.className}`}>
                      {status.label}
                    </span>
                  </div>
                </div>

                <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-4">
                  {[
                    { label: 'Objeto ofrecido', title: exchange.requester_item_title, image: exchange.requester_item_image },
                    { label: 'Objeto solicitado', title: exchange.owner_item_title, image: exchange.owner_item_image }
                  ].map((side, index) => (
                    <div key={side.label} className={`bg-surface-hover rounded-lg p-4 text-center ${index === 1 ? 'order-3' : 'order-1'}`}>
                      <p className="text-sm text-text-secondary mb-2">{side.label}</p>
                      <ItemImage src={side.image} alt={side.title} className="h-16 w-16 rounded-lg mx-auto mb-2" />
                      <p className="text-sm font-medium text-text-primary">{side.title}</p>
                    </div>
                  ))}
                  <ArrowUpDown className="order-2 h-8 w-8 rotate-90 text-green-600 dark:text-green-400" />
                </div>

                {exchange.meeting_date && (
                  <p className="mt-4 text-sm text-text-secondary">Encuentro: {formatDate(exchange.meeting_date, true)}</p>
                )}

                <div className="mt-4 flex gap-3">
                  <Link href={`/exchanges/${exchange.id}`} className="flex-1">
                    <Button variant={exchange.requires_action ? 'primary' : 'outline'} className="w-full">
                      {exchange.requires_action ? 'Responder' : 'Ver detalles'}
                    </Button>
                  </Link>
                  <Link href={`/messages/chat?user_id=${exchange.other_user_id}&exchange_id=${exchange.id}`}>
                    <Button variant="outline" aria-label={`Escribir a ${exchange.other_user_username}`}>
                      <MessageCircle className="h-5 w-5" />
                    </Button>
                  </Link>
                </div>
              </div>
            );
          })}
        </div>

        {/* Empty State */}
        {!error && filteredExchanges.length === 0 && (
          <div className="text-center py-12">
            <ArrowUpDown className="mx-auto h-12 w-12 text-text-subtle" />
            <h3 className="mt-2 text-sm font-medium text-text-primary">No se encontraron intercambios</h3>
            <p className="mt-1 text-sm text-text-muted">
              {searchTerm || groupFilter !== 'all' 
                ? 'Intenta ajustar los filtros de búsqueda.'
                : 'Aún no tienes intercambios. ¡Explora items disponibles para comenzar!'
              }
            </p>
            {!searchTerm && groupFilter === 'all' && (
              <div className="mt-6">
                <Link href="/explore">
                  <Button>
                    Explorar items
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
