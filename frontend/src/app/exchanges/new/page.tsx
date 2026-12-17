'use client';

import { Suspense, useState, useEffect } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { ArrowLeft, Search, MessageSquare, Package } from 'lucide-react';
import { api } from '@/lib/api';
import { Button } from '@/components/ui/Button';
import { ItemImage } from '@/components/ui/ItemImage';
import { Loading } from '@/components/ui/Loading';
import { errorMessage, mapItemDetail, mapListItem } from '@/lib/mappers';
import type { Item } from '@/types';

function NewExchange() {
  const router = useRouter();
  const targetItemId = useSearchParams().get('item_id');
  const [myItems, setMyItems] = useState<Item[]>([]);
  const [selectedItem, setSelectedItem] = useState<Item | null>(null);
  const [targetItem, setTargetItem] = useState<Item | null>(null);
  const [message, setMessage] = useState('');
  const [cash, setCash] = useState('');
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [searchTerm, setSearchTerm] = useState('');

  useEffect(() => {
    const loadData = async () => {
      if (!targetItemId) {
        setError('Elige primero el item que quieres recibir.');
        setLoading(false);
        return;
      }
      try {
        const [target, mine] = await Promise.all([
          api.items.get(targetItemId),
          api.users.getMyItems({ status: 'available', page_size: 100 })
        ]);
        setTargetItem(mapItemDetail(target));
        setMyItems(mine.map(mapListItem));
      } catch (err) {
        setError(errorMessage(err, 'No se pudo cargar la información del intercambio'));
      } finally {
        setLoading(false);
      }
    };

    loadData();
  }, [targetItemId]);

  const filteredItems = myItems.filter(item =>
    `${item.name} ${item.category}`.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const handleProposeExchange = async () => {
    if (!selectedItem || !targetItem) return;
    setSending(true);
    setError(null);
    try {
      const { id } = await api.exchanges.create({
        requester_item_id: selectedItem.id,
        owner_item_id: targetItem.id,
        message: message.trim() || undefined,
        proposed_cash_difference: Number(cash) > 0 ? Number(cash) : undefined
      });
      router.push(`/exchanges/${id}`);
    } catch (err) {
      setError(errorMessage(err, 'Error al enviar la propuesta de intercambio'));
      setSending(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <Package className="h-12 w-12 text-gray-400 mx-auto mb-4" />
          <p className="text-gray-600">Cargando items...</p>
        </div>
      </div>
    );
  }

  if (!targetItem) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <Package className="h-12 w-12 text-gray-400 mx-auto mb-4" />
          <p className="text-gray-600 mb-4">{error}</p>
          <Link href="/explore">
            <Button>Explorar items</Button>
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-8">
        {/* Header */}
        <div className="mb-8">
          <Link href={`/items/${targetItem.id}`} className="inline-flex items-center text-green-600 hover:text-green-700 mb-4">
            <ArrowLeft className="h-4 w-4 mr-2" />
            Volver
          </Link>
          <h1 className="text-3xl font-bold text-gray-900">Proponer Intercambio</h1>
          <p className="text-gray-700 mt-2">
            Selecciona uno de tus items para intercambiar por{' '}
            <span className="font-semibold">{targetItem.name}</span> de @{targetItem.owner.username}
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Items Selection */}
          <div className="lg:col-span-2">
            <div className="relative mb-6">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 h-4 w-4" />
              <input
                type="search"
                aria-label="Buscar en mis items"
                placeholder="Buscar en mis items..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg bg-white focus:ring-2 focus:ring-green-500 focus:border-transparent text-gray-900 placeholder-gray-500"
              />
            </div>

            {/* Items Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {filteredItems.map((item) => (
                <button
                  type="button"
                  key={item.id}
                  aria-pressed={selectedItem?.id === item.id}
                  className={`text-left bg-white rounded-lg shadow overflow-hidden transition-all duration-200 ${
                    selectedItem?.id === item.id ? 'ring-2 ring-green-500 shadow-lg' : 'hover:shadow-md'
                  }`}
                  onClick={() => setSelectedItem(item)}
                >
                  <ItemImage src={item.images[0]} alt={item.name} className="h-48 w-full" />
                  <div className="p-4">
                    <h3 className="text-lg font-semibold text-gray-900 mb-2">{item.name}</h3>
                    <div className="flex flex-wrap gap-2">
                      <span className="px-2 py-1 text-xs font-semibold rounded-full bg-blue-100 text-blue-800">
                        {item.category}
                      </span>
                      <span className="px-2 py-1 text-xs font-semibold rounded-full bg-green-100 text-green-800">
                        {item.condition}
                      </span>
                    </div>
                    {selectedItem?.id === item.id && (
                      <p className="mt-3 text-green-600 text-sm font-medium">✓ Seleccionado para intercambio</p>
                    )}
                  </div>
                </button>
              ))}
            </div>

            {filteredItems.length === 0 && (
              <div className="bg-white rounded-lg shadow p-8 text-center">
                <Package className="h-16 w-16 text-gray-400 mx-auto mb-4" />
                <h3 className="text-lg font-semibold text-gray-900 mb-2">No se encontraron items</h3>
                <p className="text-gray-600">No tienes items disponibles que coincidan con los filtros seleccionados.</p>
                <Link href="/items/new" className="mt-4 inline-block">
                  <Button>Agregar nuevo item</Button>
                </Link>
              </div>
            )}
          </div>

          {/* Exchange Summary */}
          <div className="space-y-6">
            {/* Target Item */}
            <div className="bg-white rounded-lg shadow p-6">
              <h3 className="text-lg font-semibold text-gray-900 mb-4">Item solicitado</h3>
              <div className="border border-gray-200 rounded-lg p-4">
                <h4 className="font-medium text-gray-900">{targetItem.name}</h4>
                <p className="text-gray-700 text-sm mt-1">Propietario: @{targetItem.owner.username}</p>
                {targetItem.location && <p className="text-gray-600 text-sm">{targetItem.location}</p>}
                {targetItem.estimatedValue !== undefined && (
                  <p className="text-gray-600 text-sm">
                    Valor estimado: ${targetItem.estimatedValue.toLocaleString('es-CO')}
                  </p>
                )}
              </div>
            </div>

            {/* Selected Item */}
            <div className="bg-white rounded-lg shadow p-6">
              <h3 className="text-lg font-semibold text-gray-900 mb-4">Tu item seleccionado</h3>
              {selectedItem ? (
                <div className="border border-green-200 rounded-lg p-4 bg-green-50">
                  <h4 className="font-medium text-gray-900">{selectedItem.name}</h4>
                  <p className="text-gray-700 text-sm mt-1">{selectedItem.category}</p>
                  <p className="text-gray-600 text-sm">Condición: {selectedItem.condition}</p>
                  {selectedItem.estimatedValue !== undefined && (
                    <p className="text-gray-600 text-sm">
                      Valor estimado: ${selectedItem.estimatedValue.toLocaleString('es-CO')}
                    </p>
                  )}
                </div>
              ) : (
                <div className="border border-gray-200 rounded-lg p-4 text-center">
                  <Package className="h-8 w-8 text-gray-400 mx-auto mb-2" />
                  <p className="text-gray-600 text-sm">Selecciona un item de la lista</p>
                </div>
              )}
            </div>

            {/* Message */}
            <div className="bg-white rounded-lg shadow p-6">
              <h3 className="text-lg font-semibold text-gray-900 mb-4">Mensaje (opcional)</h3>
              <textarea
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder="Escribe un mensaje para el propietario del item..."
                rows={4}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-transparent text-gray-900 placeholder-gray-500"
                maxLength={500}
              />
              <p className="text-gray-500 text-sm mt-2">{message.length}/500 caracteres</p>
              <label htmlFor="cash" className="block text-sm font-medium text-gray-700 mt-4 mb-1">
                Diferencia en efectivo que ofreces (opcional)
              </label>
              <input
                id="cash"
                type="number"
                min="0"
                value={cash}
                onChange={(e) => setCash(e.target.value)}
                placeholder="0"
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-transparent text-gray-900 placeholder-gray-500"
              />
            </div>

            {/* Actions */}
            <div className="bg-white rounded-lg shadow p-6">
              {error && <p role="alert" className="mb-3 text-sm text-red-600">{error}</p>}
              <div className="space-y-3">
                <Button onClick={handleProposeExchange} disabled={!selectedItem || sending} className="w-full">
                  {sending ? 'Enviando...' : 'Enviar propuesta de intercambio'}
                </Button>
                <Link href={`/messages/chat?user_id=${targetItem.ownerId}`} className="block">
                  <Button variant="outline" className="w-full">
                    <MessageSquare className="h-4 w-4 mr-2" />
                    Solo enviar mensaje
                  </Button>
                </Link>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function NewExchangePage() {
  return (
    <Suspense fallback={<Loading fullScreen />}>
      <NewExchange />
    </Suspense>
  );
}
