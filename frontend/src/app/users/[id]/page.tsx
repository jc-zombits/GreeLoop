'use client';

import { useState, useEffect } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import { ItemCard } from '@/components/ItemCard';
import { Avatar } from '@/components/ui/Avatar';
import { Button } from '@/components/ui/Button';
import { Card, CardContent } from '@/components/ui/Card';
import { useAuth } from '@/hooks/useAuth';
import api from '@/lib/api';
import { mapListItem } from '@/lib/mappers';
import type { Item } from '@/types';
import type { ApiPublicProfile } from '@/types/api';
import { MessageCircle, MapPin, Star, Calendar, Package, ArrowLeft } from 'lucide-react';

export default function UserProfilePage() {
  const { id: userId } = useParams<{ id: string }>();
  const router = useRouter();
  const { user: currentUser, userType } = useAuth();
  const [user, setUser] = useState<ApiPublicProfile | null>(null);
  const [userItems, setUserItems] = useState<Item[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<'items' | 'reviews'>('items');

  const isOwnProfile = currentUser?.id === userId;

  useEffect(() => {
    const fetchUserProfile = async () => {
      try {
        setLoading(true);
        const [profile, items] = await Promise.all([api.users.getById(userId), api.users.getItems(userId)]);
        setUser(profile);
        setUserItems(items.map(mapListItem));
      } catch {
        setUser(null);
      } finally {
        setLoading(false);
      }
    };

    fetchUserProfile();
  }, [userId]);

  if (loading) {
    return (
      <div className="min-h-screen bg-page flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-green-600 dark:border-green-500 mx-auto mb-4"></div>
          <p className="text-text-secondary">Cargando perfil...</p>
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="min-h-screen bg-page flex items-center justify-center">
        <div className="text-center">
          <h1 className="text-2xl font-bold text-text-primary mb-4">Usuario no encontrado</h1>
          <p className="text-text-secondary mb-6">El usuario que buscas no existe o no está disponible.</p>
          <Button onClick={() => router.back()} variant="outline">
            <ArrowLeft className="h-4 w-4 mr-2" />
            Volver
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-page">
      <div className="max-w-6xl mx-auto px-4 py-8">
        {/* Header */}
        <div className="mb-6">
          <Button 
            onClick={() => router.back()} 
            variant="ghost" 
            className="mb-4"
          >
            <ArrowLeft className="h-4 w-4 mr-2" />
            Volver
          </Button>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Profile Info */}
          <div className="lg:col-span-1">
            <Card>
              <CardContent className="p-6">
                <div className="text-center">
                  {/* Avatar */}
                  <Avatar src={user.avatar_url} name={user.full_name} className="h-24 w-24 mx-auto mb-4 text-3xl" />

                  {/* Basic Info */}
                  <h1 className="text-2xl font-bold text-text-primary mb-1">{user.full_name}</h1>
                  <p className="text-text-secondary mb-2">@{user.username}</p>
                  
                  {user.city && (
                    <div className="flex items-center justify-center text-text-secondary mb-4">
                      <MapPin className="h-4 w-4 mr-1" />
                      <span>{[user.city, user.country].filter(Boolean).join(', ')}</span>
                    </div>
                  )}

                  {/* Bio */}
                  {user.bio && (
                    <p className="text-text-body text-sm mb-6 text-left">{user.bio}</p>
                  )}

                  {/* Action Buttons */}
                  {!isOwnProfile && userType !== 'company' && (
                    <Link href={`/messages/chat?user_id=${user.id}`} className="block">
                      <Button className="w-full">
                        <MessageCircle className="h-4 w-4 mr-2" />
                        Enviar mensaje
                      </Button>
                    </Link>
                  )}
                </div>

                {/* Stats */}
                <div className="mt-6 pt-6 border-t border-border">
                  <div className="grid grid-cols-2 gap-4 text-center">
                    <div>
                      <div className="text-2xl font-bold text-green-600 dark:text-green-400">{user.total_exchanges}</div>
                      <div className="text-sm text-text-secondary">Intercambios</div>
                    </div>
                    <div>
                      <div className="flex items-center justify-center">
                        <Star className="h-5 w-5 text-yellow-500 mr-1" />
                        <span className="text-2xl font-bold text-text-primary">{user.reputation_score ? user.reputation_score.toFixed(1) : '—'}</span>
                      </div>
                      <div className="text-sm text-text-secondary">Calificación</div>
                    </div>
                  </div>
                  
                  <div className="mt-4 text-center">
                    <div className="text-lg font-semibold text-text-primary">{Math.round(user.success_rate)}%</div>
                    <div className="text-sm text-text-secondary">Tasa de éxito</div>
                  </div>

                  <div className="mt-4 pt-4 border-t border-border text-center">
                    <div className="flex items-center justify-center text-sm text-text-secondary">
                      <Calendar className="h-4 w-4 mr-1" />
                      <span>Miembro desde {user.member_since}</span>
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Content */}
          <div className="lg:col-span-2">
            {/* Tabs */}
            <div className="mb-6">
              <div className="border-b border-border">
                <nav className="-mb-px flex space-x-8">
                  <button
                    onClick={() => setActiveTab('items')}
                    className={`py-2 px-1 border-b-2 font-medium text-sm ${
                      activeTab === 'items'
                        ? 'border-green-500 text-green-600 dark:text-green-400'
                        : 'border-transparent text-text-muted hover:text-text-body hover:border-border-muted'
                    }`}
                  >
                    <Package className="h-4 w-4 mr-2 inline" />
                    Items ({userItems.length})
                  </button>
                  <button
                    onClick={() => setActiveTab('reviews')}
                    className={`py-2 px-1 border-b-2 font-medium text-sm ${
                      activeTab === 'reviews'
                        ? 'border-green-500 text-green-600 dark:text-green-400'
                        : 'border-transparent text-text-muted hover:text-text-body hover:border-border-muted'
                    }`}
                  >
                    <Star className="h-4 w-4 mr-2 inline" />
                    Reseñas
                  </button>
                </nav>
              </div>
            </div>

            {/* Tab Content */}
            {activeTab === 'items' && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {userItems.length === 0 && <p className="text-text-secondary">No tiene items disponibles por ahora.</p>}
                {userItems.map((item) => <ItemCard key={item.id} item={item} />)}
              </div>
            )}

            {activeTab === 'reviews' && (
              <div className="space-y-4">
                <Card>
                  <CardContent className="p-6">
                    <div className="text-center text-text-muted">
                      <Star className="h-12 w-12 mx-auto mb-4 text-gray-300 dark:text-gray-600" />
                      <p>Las reseñas estarán disponibles próximamente</p>
                    </div>
                  </CardContent>
                </Card>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
