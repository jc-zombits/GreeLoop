'use client';

import React, { Suspense, useCallback, useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { ArrowLeft, Package, Send } from 'lucide-react';
import { Avatar } from '@/components/ui/Avatar';
import { Button } from '@/components/ui/Button';
import { Loading } from '@/components/ui/Loading';
import { useAuth } from '@/hooks/useAuth';
import api from '@/lib/api';
import { errorMessage, exchangeStatus } from '@/lib/mappers';
import type { ApiExchangeDetail, ApiMessage, ApiPublicProfile } from '@/types/api';

// Hasta tener WebSocket, se consultan los mensajes nuevos cada pocos segundos
const POLL_MS = 5000;

const formatTime = (value: string) =>
  new Date(value).toLocaleString('es-ES', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' });

function Chat() {
  const searchParams = useSearchParams();
  const userId = searchParams.get('user_id');
  const exchangeId = searchParams.get('exchange_id');
  const { user } = useAuth();
  const [messages, setMessages] = useState<ApiMessage[]>([]);
  const [otherUser, setOtherUser] = useState<ApiPublicProfile | null>(null);
  const [exchange, setExchange] = useState<ApiExchangeDetail | null>(null);
  const [newMessage, setNewMessage] = useState('');
  const [sending, setSending] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const bottomRef = useRef<HTMLDivElement>(null);

  // Une por id: una consulta en curso no debe borrar un mensaje recién enviado
  const mergeMessages = useCallback((incoming: ApiMessage[]) => {
    setMessages((prev) => {
      const byId = new Map([...prev, ...incoming].map((message) => [message.id, message]));
      return [...byId.values()].sort((a, b) => a.created_at.localeCompare(b.created_at));
    });
  }, []);

  useEffect(() => {
    if (!userId) {
      setError('Elige una conversación.');
      setLoading(false);
      return;
    }
    let active = true;
    setMessages([]);
    setLoading(true);
    Promise.all([
      api.users.getById(userId),
      api.messages.getConversation(userId),
      exchangeId ? api.exchanges.get(exchangeId).catch(() => null) : null,
    ])
      .then(([profile, conversation, exchangeDetail]) => {
        if (!active) return;
        setOtherUser(profile);
        mergeMessages(conversation);
        setExchange(exchangeDetail);
      })
      .catch((err) => active && setError(errorMessage(err, 'Error al cargar el chat')))
      .finally(() => active && setLoading(false));

    const timer = setInterval(() => {
      if (document.hidden) return;
      api.messages
        .getConversation(userId)
        .then((conversation) => active && mergeMessages(conversation))
        .catch(() => undefined); // se reintenta en la siguiente vuelta
    }, POLL_MS);

    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [userId, exchangeId, mergeMessages]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ block: 'end' });
  }, [messages.length]);

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    const content = newMessage.trim();
    if (!content || !userId || sending) return;
    setSending(true);
    setError(null);
    try {
      mergeMessages([await api.messages.send({ receiver_id: userId, content, exchange_id: exchangeId ?? undefined })]);
      setNewMessage('');
    } catch (err) {
      setError(errorMessage(err, 'No se pudo enviar el mensaje'));
    } finally {
      setSending(false);
    }
  };

  if (loading) return <Loading fullScreen text="Cargando chat..." />;

  if (!otherUser) {
    return (
      <div className="min-h-screen bg-page flex items-center justify-center">
        <div className="text-center">
          <p className="text-text-secondary mb-4">{error}</p>
          <Link href="/messages/conversations">
            <Button>Ver conversaciones</Button>
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="h-[calc(100dvh-4rem)] bg-page flex flex-col">
      <div className="bg-surface border-b border-border px-4 py-4">
        <div className="max-w-4xl mx-auto flex items-center space-x-4">
          <Link
            href="/messages/conversations"
            aria-label="Volver a las conversaciones"
            className="text-green-600 dark:text-green-400 hover:text-green-700 dark:hover:text-green-300"
          >
            <ArrowLeft className="h-6 w-6" />
          </Link>
          <Avatar src={otherUser.avatar_url} name={otherUser.full_name || otherUser.username} className="h-12 w-12" />
          <div>
            <h1 className="text-xl font-semibold text-text-primary">{otherUser.full_name || otherUser.username}</h1>
            <Link href={`/users/${otherUser.id}`} className="text-sm text-text-secondary hover:text-green-700 dark:hover:text-green-300">
              @{otherUser.username}
            </Link>
          </div>
        </div>
      </div>

      {exchange && (
        <div className="bg-blue-50 dark:bg-blue-950/40 border-b border-blue-200 dark:border-blue-800 px-4 py-3">
          <div className="max-w-4xl mx-auto flex items-center justify-between gap-4 text-sm">
            <p className="flex items-center text-blue-900 dark:text-blue-200">
              <Package className="h-5 w-5 mr-2 flex-shrink-0" />
              {exchange.requester_item.title} ↔ {exchange.owner_item.title} ({exchangeStatus(exchange.status).label})
            </p>
            <Link href={`/exchanges/${exchange.id}`}>
              <Button size="sm" variant="outline">Ver intercambio</Button>
            </Link>
          </div>
        </div>
      )}

      <div className="flex-1 overflow-y-auto px-4 py-6">
        <div className="max-w-4xl mx-auto space-y-3">
          {messages.length === 0 && (
            <p className="text-center text-text-muted py-12">Aún no hay mensajes. Escribe el primero.</p>
          )}
          {messages.map((message) => {
            const isOwn = message.sender_id === user?.id;
            return (
              <div key={message.id} className={`flex ${isOwn ? 'justify-end' : 'justify-start'}`}>
                <div
                  className={`max-w-[80%] px-4 py-2 rounded-lg ${
                    isOwn ? 'bg-green-600 text-white' : 'bg-surface border border-border text-text-primary'
                  }`}
                >
                  <p className="text-sm break-words whitespace-pre-line">{message.content}</p>
                  <p className={`text-xs mt-1 ${isOwn ? 'text-green-100' : 'text-text-muted'}`}>
                    {formatTime(message.created_at)}
                    {isOwn && message.is_read && ' · Leído'}
                  </p>
                </div>
              </div>
            );
          })}
          <div ref={bottomRef} />
        </div>
      </div>

      <form onSubmit={handleSend} className="bg-surface border-t border-border px-4 py-4">
        {error && <p role="alert" className="max-w-4xl mx-auto mb-2 text-sm text-red-600 dark:text-red-400">{error}</p>}
        <div className="max-w-4xl mx-auto flex items-center space-x-4">
          <input
            type="text"
            aria-label="Mensaje"
            value={newMessage}
            onChange={(e) => setNewMessage(e.target.value)}
            placeholder="Escribe tu mensaje..."
            className="flex-1 px-4 py-2 border border-input-border rounded-lg focus:ring-2 focus:ring-green-500 focus:border-transparent text-text-primary placeholder:text-text-muted"
          />
          <Button type="submit" aria-label="Enviar" disabled={sending || !newMessage.trim()} className="px-6">
            <Send className="h-4 w-4" />
          </Button>
        </div>
      </form>
    </div>
  );
}

export default function ChatPage() {
  return (
    <Suspense fallback={<Loading fullScreen />}>
      <Chat />
    </Suspense>
  );
}
