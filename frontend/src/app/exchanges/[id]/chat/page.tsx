'use client';

import { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { Loading } from '@/components/ui/Loading';
import { useAuth } from '@/hooks/useAuth';
import api from '@/lib/api';
import { errorMessage } from '@/lib/mappers';

/** Abre la conversación con la otra parte del intercambio. */
export default function ExchangeChatPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const { user, loading } = useAuth();
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (loading || !user) return;
    api.exchanges
      .get(id)
      .then((exchange) => {
        const otherId = exchange.requester_id === user.id ? exchange.owner_id : exchange.requester_id;
        router.replace(`/messages/chat?user_id=${otherId}&exchange_id=${id}`);
      })
      .catch((err) => setError(errorMessage(err, 'No se pudo abrir el chat')));
  }, [id, user, loading, router]);

  return error ? (
    <p role="alert" className="py-24 text-center text-red-600 dark:text-red-400">{error}</p>
  ) : (
    <Loading fullScreen text="Abriendo chat..." />
  );
}
