'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { Search, MessageCircle, Plus, ArrowRight, Users } from 'lucide-react';
import { Avatar } from '@/components/ui/Avatar';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';
import { useAuth } from '@/hooks/useAuth';
import api from '@/lib/api';
import { errorMessage, exchangeStatus } from '@/lib/mappers';
import type { ApiConversation, ApiUserListItem } from '@/types/api';

export default function ConversationsPage() {
  const router = useRouter();
  const { user } = useAuth();
  const [conversations, setConversations] = useState<ApiConversation[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showNewChatModal, setShowNewChatModal] = useState(false);
  const [searchUsers, setSearchUsers] = useState('');
  const [foundUsers, setFoundUsers] = useState<ApiUserListItem[]>([]);
  const [searchingUsers, setSearchingUsers] = useState(false);

  useEffect(() => {
    api.messages
      .getConversations()
      .then((data) => setConversations(data.conversations))
      .catch((err) => setError(errorMessage(err, 'Error al cargar las conversaciones')))
      .finally(() => setLoading(false));
  }, []);

  // Buscar usuarios cuando se deja de escribir
  useEffect(() => {
    const query = searchUsers.trim();
    if (!query) {
      setFoundUsers([]);
      setSearchingUsers(false);
      return;
    }
    let active = true;
    setSearchingUsers(true);
    const timeoutId = setTimeout(() => {
      api.users
        .search(query)
        .then((data) => active && setFoundUsers(data.users.filter((found) => found.id !== user?.id)))
        .catch(() => active && setFoundUsers([]))
        .finally(() => active && setSearchingUsers(false));
    }, 300);

    return () => {
      active = false;
      clearTimeout(timeoutId);
    };
  }, [searchUsers, user?.id]);

  const filteredConversations = conversations.filter(conv =>
    [conv.other_user.name, conv.other_user.username, conv.last_message?.content ?? '']
      .some(text => text.toLowerCase().includes(searchQuery.toLowerCase()))
  );

  const formatTime = (dateString: string) => {
    const date = new Date(dateString);
    return date.toDateString() === new Date().toDateString()
      ? date.toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' })
      : date.toLocaleDateString('es-ES', { day: '2-digit', month: '2-digit' });
  };

  const totalUnread = conversations.reduce((sum, conv) => sum + conv.unread_count, 0);

  if (loading) {
    return (
      <div className="min-h-screen bg-page flex items-center justify-center">
        <div className="text-center">
          <MessageCircle className="h-12 w-12 text-text-subtle mx-auto mb-4" />
          <p className="text-text-secondary">Cargando conversaciones...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-page">
      {/* Header */}
      <div className="bg-surface border-b border-border px-4 py-6">
        <div className="max-w-7xl mx-auto">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-2xl font-bold text-text-primary">Mensajes</h1>
              <p className="text-text-secondary mt-1">
                {totalUnread > 0 ? `${totalUnread} mensajes sin leer` : 'Todas las conversaciones al día'}
              </p>
            </div>
            <Button
              onClick={() => setShowNewChatModal(true)}
              className="bg-green-600 hover:bg-green-700 text-white px-6 py-2 rounded-lg font-medium shadow-sm flex items-center space-x-2"
            >
              <MessageCircle className="h-5 w-5" />
              <span>Nuevo Chat</span>
            </Button>
          </div>
        </div>
      </div>

      {/* Search */}
      <div className="bg-surface border-b border-border px-4 py-4">
        <div className="max-w-7xl mx-auto">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-5 w-5 text-text-subtle" />
            <input
              type="text"
              placeholder="Buscar conversaciones..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-10 pr-4 py-2 border border-input-border rounded-lg focus:ring-2 focus:ring-green-500 focus:border-transparent"
            />
          </div>
        </div>
      </div>

      {/* Conversations List */}
      <div className="max-w-7xl mx-auto px-4 py-6">
        {error && <p role="alert" className="mb-4 text-red-600 dark:text-red-400">{error}</p>}
        {filteredConversations.length === 0 ? (
          <div className="text-center py-12">
            <MessageCircle className="h-16 w-16 text-gray-300 dark:text-gray-600 mx-auto mb-4" />
            <h3 className="text-lg font-medium text-text-primary mb-2">
              {searchQuery ? 'No se encontraron conversaciones' : 'No tienes conversaciones aún'}
            </h3>
            <p className="text-text-secondary mb-6">
              {searchQuery 
                ? 'Intenta con otros términos de búsqueda'
                : 'Inicia una conversación con otros usuarios de la comunidad'
              }
            </p>
            {!searchQuery && (
              <Button
                onClick={() => setShowNewChatModal(true)}
                className="flex items-center space-x-2 mx-auto"
              >
                <Plus className="h-4 w-4" />
                <span>Iniciar conversación</span>
              </Button>
            )}
          </div>
        ) : (
          <div className="space-y-2">
            {filteredConversations.map((conversation) => {
              const { other_user: other, exchange, last_message: last } = conversation;
              return (
                <Link
                  key={conversation.conversation_id}
                  href={`/messages/chat?user_id=${other.id}${exchange ? `&exchange_id=${exchange.id}` : ''}`}
                  className="flex items-center gap-4 bg-surface rounded-lg border border-border p-4 hover:shadow-md transition-shadow"
                >
                  <Avatar src={other.avatar} name={other.name || other.username} className="h-12 w-12" />
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="text-sm font-medium text-text-primary truncate">
                        {other.name || other.username}
                        <span className="ml-2 font-normal text-text-muted">@{other.username}</span>
                      </h3>
                      <div className="flex items-center gap-2">
                        {conversation.unread_count > 0 && (
                          <span className="bg-green-600 text-white text-xs font-medium px-2 py-1 rounded-full">
                            {conversation.unread_count}
                          </span>
                        )}
                        <span className="text-xs text-text-muted">{formatTime(conversation.updated_at)}</span>
                      </div>
                    </div>
                    {exchange && (
                      <span className={`inline-block my-1 px-2 py-1 rounded-full text-xs font-medium ${exchangeStatus(exchange.status).className}`}>
                        Intercambio: {exchangeStatus(exchange.status).label}
                      </span>
                    )}
                    {last && (
                      <p className="text-sm text-text-body truncate">
                        {last.sender_id === user?.id ? 'Tú: ' : ''}
                        {last.content}
                      </p>
                    )}
                  </div>
                  <ArrowRight className="h-5 w-5 text-text-subtle" />
                </Link>
              );
            })}
          </div>
        )}
      </div>

      <Modal isOpen={showNewChatModal} onClose={() => setShowNewChatModal(false)} title="Nuevo chat">
        <div className="relative mb-4">
          <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-5 w-5 text-text-subtle" />
          <input
            type="search"
            aria-label="Buscar usuario"
            autoFocus
            placeholder="Nombre o nombre de usuario..."
            value={searchUsers}
            onChange={(e) => setSearchUsers(e.target.value)}
            className="w-full pl-10 pr-4 py-2 border border-input-border rounded-lg bg-input-bg text-text-primary focus:ring-2 focus:ring-green-500 focus:border-transparent"
          />
        </div>
        <div className="max-h-64 overflow-y-auto space-y-2">
          {foundUsers.map((found) => (
            <button
              key={found.id}
              type="button"
              onClick={() => router.push(`/messages/chat?user_id=${found.id}`)}
              className="w-full flex items-center gap-3 p-3 text-left rounded-lg border border-border hover:bg-surface-muted transition-colors"
            >
              <Avatar src={found.avatar_url} name={found.full_name || found.username} />
              <span className="min-w-0">
                <span className="block text-sm font-medium text-text-primary truncate">{found.full_name || found.username}</span>
                <span className="block text-xs text-text-muted truncate">@{found.username}</span>
              </span>
            </button>
          ))}
          {foundUsers.length === 0 && (
            <div className="text-center py-8">
              <Users className="h-12 w-12 text-gray-300 dark:text-gray-600 mx-auto mb-2" />
              <p className="text-sm text-text-muted">
                {searchingUsers
                  ? 'Buscando usuarios...'
                  : searchUsers.trim()
                    ? 'No se encontraron usuarios'
                    : 'Escribe para buscar usuarios'}
              </p>
            </div>
          )}
        </div>
      </Modal>
    </div>
  );
}
