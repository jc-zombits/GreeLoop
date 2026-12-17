'use client';

import { useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import { ArrowLeft, Package, MapPin, Eye, Calendar, Edit, Trash2, MessageCircle, ArrowRightLeft } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { ItemImage } from '@/components/ui/ItemImage';
import { useAuth } from '@/hooks/useAuth';
import { useItem } from '@/hooks/useItems';
import api from '@/lib/api';
import { errorMessage, formatDate, ITEM_STATUS_CLASSES } from '@/lib/mappers';

export default function ItemDetail() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const { user, userType, loading: loadingUser } = useAuth();
  const { item, loading: loadingItem } = useItem(id);
  const [selectedImage, setSelectedImage] = useState(0);
  const [deleting, setDeleting] = useState(false);
  const loading = loadingItem || loadingUser;
  const isOwner = !!item && userType === 'user' && user?.id === item.ownerId;

  const handleDelete = async () => {
    if (!window.confirm('¿Seguro que quieres eliminar este item?')) return;
    setDeleting(true);
    try {
      await api.items.delete(id);
      router.push('/items');
    } catch (err) {
      alert(errorMessage(err, 'No se pudo eliminar el item'));
      setDeleting(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <Package className="h-12 w-12 text-gray-400 mx-auto mb-4" />
          <p className="text-gray-600">Cargando item...</p>
        </div>
      </div>
    );
  }

  if (!item) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <Package className="h-12 w-12 text-gray-400 mx-auto mb-4" />
          <h2 className="text-xl font-semibold text-gray-900 mb-2">Item no encontrado</h2>
          <p className="text-gray-600 mb-4">El item que buscas no existe o ha sido eliminado.</p>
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
          <Link
            href={isOwner ? '/items' : '/explore'}
            className="inline-flex items-center text-green-600 hover:text-green-700 mb-4"
          >
            <ArrowLeft className="h-4 w-4 mr-2" />
            {isOwner ? 'Volver a mis items' : 'Volver a explorar'}
          </Link>
          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center">
            <div>
              <h1 className="text-3xl font-bold text-gray-900">{item.name}</h1>
              <div className="flex items-center text-gray-700 mt-2">
                <Calendar className="h-4 w-4 mr-2" />
                Publicado el {formatDate(item.createdAt)}
              </div>
            </div>
            {isOwner && (
              <div className="flex gap-2 mt-4 sm:mt-0">
                <Link href={`/items/${item.id}/edit`}>
                  <Button variant="outline" size="sm">
                    <Edit className="h-4 w-4 mr-2" />
                    Editar
                  </Button>
                </Link>
                <Button
                  variant="outline"
                  size="sm"
                  className="text-red-600 hover:text-red-700"
                  onClick={handleDelete}
                  disabled={deleting}
                >
                  <Trash2 className="h-4 w-4 mr-2" />
                  Eliminar
                </Button>
              </div>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Main Content */}
          <div className="lg:col-span-2 space-y-6">
            {/* Images */}
            <div className="bg-white rounded-lg shadow overflow-hidden">
              <ItemImage src={item.images[selectedImage]} alt={item.name} className="h-96 w-full" />
              {item.images.length > 1 && (
                <div className="flex gap-2 p-4 overflow-x-auto">
                  {item.images.map((src, index) => (
                    <button
                      key={src}
                      type="button"
                      onClick={() => setSelectedImage(index)}
                      aria-label={`Ver imagen ${index + 1}`}
                      className={`rounded-lg overflow-hidden ${index === selectedImage ? 'ring-2 ring-green-500' : ''}`}
                    >
                      <ItemImage src={src} alt="" className="h-16 w-16" />
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Description */}
            <div className="bg-white rounded-lg shadow p-6">
              <h2 className="text-xl font-semibold text-gray-900 mb-4">Descripción</h2>
              <p className="text-gray-800 leading-relaxed whitespace-pre-line">{item.description}</p>
            </div>
          </div>

          {/* Sidebar */}
          <div className="space-y-6">
            {/* Item Info */}
            <div className="bg-white rounded-lg shadow p-6">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-lg font-semibold text-gray-900">Información del Item</h3>
                <span className={`inline-flex px-3 py-1 text-sm font-semibold rounded-full ${
                  ITEM_STATUS_CLASSES[item.status] ?? 'bg-gray-100 text-gray-800'
                }`}>
                  {item.status}
                </span>
              </div>
              
              <div className="space-y-3">
                <div className="flex justify-between">
                  <span className="text-gray-700">Categoría:</span>
                  <span className="font-medium text-gray-900">{item.category}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-700">Condición:</span>
                  <span className="font-medium text-gray-900">{item.condition}</span>
                </div>
                {item.estimatedValue !== undefined && (
                  <div className="flex justify-between">
                    <span className="text-gray-700">Valor estimado:</span>
                    <span className="font-medium text-gray-900">${item.estimatedValue.toLocaleString('es-CO')}</span>
                  </div>
                )}
                {item.location && (
                  <div className="flex justify-between">
                    <span className="text-gray-700">Ubicación:</span>
                    <span className="flex items-center font-medium text-gray-900">
                      <MapPin className="h-4 w-4 mr-1" />
                      {item.location}
                    </span>
                  </div>
                )}
                <div className="flex justify-between">
                  <span className="text-gray-700">Vistas:</span>
                  <div className="flex items-center text-gray-900">
                    <Eye className="h-4 w-4 mr-1" />
                    {item.views}
                  </div>
                </div>
              </div>
            </div>

            {/* Owner Info */}
            <div className="bg-white rounded-lg shadow p-6">
              <h3 className="text-lg font-semibold text-gray-900 mb-4">Propietario</h3>
              <div className="space-y-3">
                <Link href={`/users/${item.ownerId}`} className="font-medium text-green-600 hover:text-green-700">
                  @{item.owner.username}
                </Link>
                <div>
                  <span className="text-gray-700">Calificación:</span>
                  <span className="ml-2 font-medium text-gray-900">
                    {item.owner.reputation_score ? `${item.owner.reputation_score.toFixed(1)}/5.0` : 'Sin calificaciones'}
                  </span>
                </div>
              </div>
            </div>

            {/* Actions */}
            {!isOwner && userType !== 'company' && (
              <div className="bg-white rounded-lg shadow-md p-6 border border-gray-100">
                <h3 className="text-lg font-semibold text-gray-900 mb-6">Acciones</h3>
                <div className="space-y-4">
                  <Link href={`/messages/chat?user_id=${item.ownerId}`} className="block">
                    <Button className="w-full h-12 text-base font-medium shadow-sm hover:shadow-md transition-all duration-200">
                      <MessageCircle className="h-5 w-5 mr-3" />
                      Contactar propietario
                    </Button>
                  </Link>
                  <Link href={`/exchanges/new?item_id=${item.id}`} className="block">
                    <Button variant="outline" className="w-full h-12 text-base font-medium border-2 hover:bg-gray-50 transition-all duration-200">
                      <ArrowRightLeft className="h-5 w-5 mr-3" />
                      Proponer intercambio
                    </Button>
                  </Link>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
