'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { ArrowLeft, Calendar, Check, MapPin, MessageCircle, Package } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { ItemImage } from '@/components/ui/ItemImage';
import { Loading } from '@/components/ui/Loading';
import { useAuth } from '@/hooks/useAuth';
import api from '@/lib/api';
import { ITEM_CONDITIONS } from '@/lib/constants';
import { errorMessage, exchangeStatus, formatDate, toNumber } from '@/lib/mappers';
import type { ApiExchangeDetail, ApiExchangeItem } from '@/types/api';

/** "2026-12-20T15:00" en hora local -> ISO con el desfase horario local */
const toIsoWithOffset = (localValue: string): string => {
  const offset = -new Date(localValue).getTimezoneOffset();
  const pad = (n: number) => String(Math.floor(Math.abs(n))).padStart(2, '0');
  return `${localValue}:00${offset >= 0 ? '+' : '-'}${pad(offset / 60)}:${pad(offset % 60)}`;
};

function ItemPanel({ title, item, color }: { title: string; item: ApiExchangeItem; color: string }) {
  const value = toNumber(item.estimated_value);
  const condition = ITEM_CONDITIONS.find((c) => c.value === item.condition)?.label ?? item.condition;

  return (
    <section className="bg-surface rounded-lg shadow-md overflow-hidden">
      <h2 className={`${color} text-white p-4 text-lg font-semibold flex items-center`}>
        <Package className="h-5 w-5 mr-2" />
        {title}
      </h2>
      <div className="p-6">
        <ItemImage src={item.primary_image_url} alt={item.title} className="w-full h-48 rounded-lg mb-4" />
        <h3 className="text-xl font-semibold text-text-primary mb-4">{item.title}</h3>
        <dl className="space-y-2">
          <div className="flex justify-between">
            <dt className="text-text-body">De:</dt>
            <dd>
              <Link href={`/users/${item.owner_id}`} className="font-medium text-green-600 dark:text-green-400 hover:text-green-700 dark:hover:text-green-300">
                @{item.owner_username}
              </Link>
            </dd>
          </div>
          <div className="flex justify-between">
            <dt className="text-text-body">Estado:</dt>
            <dd className="font-medium text-text-primary">{condition}</dd>
          </div>
          {value !== undefined && (
            <div className="flex justify-between">
              <dt className="text-text-body">Valor estimado:</dt>
              <dd className="font-medium text-text-primary">${value.toLocaleString('es-CO')}</dd>
            </div>
          )}
        </dl>
      </div>
    </section>
  );
}

function MeetingForm({ busy, onSubmit }: {
  busy: boolean;
  onSubmit: (date: string, location: string, notes: string) => void;
}) {
  const [date, setDate] = useState('');
  const [location, setLocation] = useState('');
  const [notes, setNotes] = useState('');
  const [error, setError] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!date || new Date(date) <= new Date()) return setError('Elige una fecha y hora en el futuro');
    if (location.trim().length < 5) return setError('Describe el lugar con al menos 5 caracteres');
    setError('');
    onSubmit(toIsoWithOffset(date), location.trim(), notes.trim());
  };

  return (
    <form onSubmit={handleSubmit} className="grid md:grid-cols-2 gap-4" noValidate>
      <Input
        label="Fecha y hora"
        aria-label="Fecha y hora"
        type="datetime-local"
        value={date}
        onChange={(e) => setDate(e.target.value)}
      />
      <Input
        label="Lugar"
        aria-label="Lugar"
        value={location}
        maxLength={200}
        onChange={(e) => setLocation(e.target.value)}
        placeholder="Un sitio público y concurrido"
      />
      <div className="md:col-span-2">
        <Input
          label="Notas (opcional)"
          aria-label="Notas"
          value={notes}
          maxLength={500}
          onChange={(e) => setNotes(e.target.value)}
        />
      </div>
      {error && <p role="alert" className="md:col-span-2 text-sm text-red-600 dark:text-red-400">{error}</p>}
      <div className="md:col-span-2">
        <Button type="submit" disabled={busy}>Proponer encuentro</Button>
      </div>
    </form>
  );
}

export default function ExchangeDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { user, loading: loadingUser } = useAuth();
  const [exchange, setExchange] = useState<ApiExchangeDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [changingMeeting, setChangingMeeting] = useState(false);

  useEffect(() => {
    api.exchanges
      .get(id)
      .then(setExchange)
      .catch((err) => setError(errorMessage(err, 'Error al cargar el intercambio')))
      .finally(() => setLoading(false));
  }, [id]);

  if (loading || loadingUser) return <Loading fullScreen text="Cargando intercambio..." />;

  if (!exchange) {
    return (
      <div className="min-h-screen bg-page flex items-center justify-center">
        <div className="text-center">
          <p className="text-red-600 dark:text-red-400 mb-4">{error || 'Intercambio no encontrado'}</p>
          <Link href="/exchanges">
            <Button>Volver a intercambios</Button>
          </Link>
        </div>
      </div>
    );
  }

  // Todas las acciones devuelven el intercambio actualizado
  const run = async (action: () => Promise<ApiExchangeDetail>) => {
    setBusy(true);
    setError(null);
    try {
      setExchange(await action());
      setChangingMeeting(false);
    } catch (err) {
      setError(errorMessage(err, 'No se pudo completar la acción'));
    } finally {
      setBusy(false);
    }
  };

  // Devuelve el motivo (puede ir vacío) o null si se arrepintió
  const askReason = (question: string) => window.prompt(`${question}\nMotivo (opcional):`, '');

  const isRequester = user?.id === exchange.requester_id;
  const otherId = isRequester ? exchange.owner_id : exchange.requester_id;
  const otherName = isRequester ? exchange.owner_item.owner_username : exchange.requester_item.owner_username;
  const iConfirmed = isRequester ? exchange.requester_meeting_confirmed : exchange.owner_meeting_confirmed;
  const iCompleted = isRequester ? exchange.requester_completed : exchange.owner_completed;
  const status = exchangeStatus(exchange.status);
  const cash = toNumber(exchange.proposed_cash_difference);
  const canAnswer = exchange.status === 'pending' && !isRequester;
  const showMeetingForm = exchange.status === 'accepted' || (exchange.can_confirm_meeting && changingMeeting);

  const nextStep = (() => {
    switch (exchange.status) {
      case 'pending':
        return isRequester
          ? `Esperando que @${otherName} responda tu propuesta.`
          : `@${otherName} te propone este intercambio. Acéptalo o recházalo.`;
      case 'accepted':
        return 'Propuesta aceptada. Acuerden cuándo y dónde encontrarse.';
      case 'confirmed':
        return iConfirmed
          ? `Esperando que @${otherName} confirme el encuentro.`
          : `@${otherName} propuso un encuentro. Confírmalo o propón otro.`;
      case 'in_progress':
        return iCompleted
          ? `Ya marcaste la entrega. Falta que @${otherName} la confirme.`
          : 'Encuentro confirmado. Cuando hagan el intercambio, márcalo como realizado.';
      case 'completed':
        return '¡Intercambio completado! Gracias por darle otra vida a estos objetos.';
      default:
        return `Este intercambio está ${status.label.toLowerCase()}.`;
    }
  })();

  return (
    <div className="min-h-screen bg-page">
      <div className="max-w-6xl mx-auto px-4 py-8 space-y-8">
        <div className="flex items-center justify-between">
          <Link href="/exchanges" className="flex items-center text-text-secondary hover:text-text-primary">
            <ArrowLeft className="h-5 w-5 mr-2" />
            Volver a intercambios
          </Link>
          <span className={`px-3 py-1 rounded-full text-sm font-medium ${status.className}`}>{status.label}</span>
        </div>

        <section className="bg-surface rounded-lg shadow-md p-6 space-y-6">
          <div>
            <h1 className="text-2xl font-bold text-text-primary">Intercambio con @{otherName}</h1>
            <p className="flex items-center text-text-secondary mt-1">
              <Calendar className="h-4 w-4 mr-2" />
              Propuesto el {formatDate(exchange.created_at)}
            </p>
          </div>

          <p className="text-text-primary" aria-live="polite">{nextStep}</p>
          {error && (
            <p role="alert" className="rounded-lg bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800 p-4 text-sm text-red-700 dark:text-red-300">{error}</p>
          )}

          {exchange.meeting_date && (
            <div className="bg-green-50 dark:bg-green-950/40 border-l-4 border-green-400 p-4">
              <h2 className="font-medium text-green-900 dark:text-green-200 mb-2">Encuentro</h2>
              <p className="text-green-800 dark:text-green-300 flex items-center">
                <Calendar className="h-4 w-4 mr-2" />
                {formatDate(exchange.meeting_date, true)}
              </p>
              {exchange.meeting_location && (
                <p className="text-green-800 dark:text-green-300 flex items-center mt-1">
                  <MapPin className="h-4 w-4 mr-2" />
                  {exchange.meeting_location}
                </p>
              )}
            </div>
          )}

          {showMeetingForm && (
            <MeetingForm
              busy={busy}
              onSubmit={(meeting_date, meeting_location, notes) =>
                run(() =>
                  api.exchanges.proposeMeeting(id, { meeting_date, meeting_location, meeting_notes: notes || undefined })
                )
              }
            />
          )}

          <div className="flex flex-wrap gap-3">
            {canAnswer && (
              <>
                <Button disabled={busy} onClick={() => run(() => api.exchanges.accept(id))}>
                  <Check className="h-4 w-4 mr-2" />
                  Aceptar intercambio
                </Button>
                <Button
                  variant="outline"
                  disabled={busy}
                  onClick={() => {
                    const reason = askReason('¿Rechazar esta propuesta?');
                    if (reason !== null) run(() => api.exchanges.reject(id, reason));
                  }}
                >
                  Rechazar
                </Button>
              </>
            )}
            {exchange.can_confirm_meeting && !iConfirmed && (
              <Button disabled={busy} onClick={() => run(() => api.exchanges.confirmMeeting(id))}>
                <Check className="h-4 w-4 mr-2" />
                Confirmar encuentro
              </Button>
            )}
            {exchange.can_confirm_meeting && (
              <Button variant="outline" disabled={busy} onClick={() => setChangingMeeting((open) => !open)}>
                {changingMeeting ? 'Dejar el encuentro como está' : 'Proponer otro encuentro'}
              </Button>
            )}
            {exchange.can_complete && !iCompleted && (
              <Button
                disabled={busy}
                onClick={() => {
                  if (window.confirm('¿Ya entregaron y recibieron los objetos?')) run(() => api.exchanges.complete(id));
                }}
              >
                <Check className="h-4 w-4 mr-2" />
                Marcar como realizado
              </Button>
            )}
            <Link href={`/messages/chat?user_id=${otherId}&exchange_id=${id}`}>
              <Button variant="outline">
                <MessageCircle className="h-4 w-4 mr-2" />
                Enviar mensaje
              </Button>
            </Link>
            {exchange.can_cancel && !canAnswer && (
              <Button
                variant="ghost"
                className="text-red-600 dark:text-red-400 hover:text-red-700 dark:hover:text-red-300"
                disabled={busy}
                onClick={() => {
                  const reason = askReason('¿Cancelar este intercambio?');
                  if (reason !== null) run(() => api.exchanges.cancel(id, reason));
                }}
              >
                Cancelar intercambio
              </Button>
            )}
          </div>
        </section>

        {(exchange.initial_message || cash) && (
          <section className="bg-surface rounded-lg shadow-md p-6 space-y-4">
            {exchange.initial_message && (
              <div>
                <h2 className="font-medium text-text-primary mb-1">Mensaje de @{exchange.requester_item.owner_username}</h2>
                <p className="text-text-primary whitespace-pre-line">{exchange.initial_message}</p>
              </div>
            )}
            {cash ? (
              <div>
                <h2 className="font-medium text-text-primary mb-1">Diferencia en efectivo propuesta</h2>
                <p className="text-text-primary">${cash.toLocaleString('es-CO')}</p>
              </div>
            ) : null}
          </section>
        )}

        <div className="grid md:grid-cols-2 gap-8">
          <ItemPanel title="Objeto ofrecido" item={exchange.requester_item} color="bg-green-600" />
          <ItemPanel title="Objeto solicitado" item={exchange.owner_item} color="bg-blue-600" />
        </div>
      </div>
    </div>
  );
}
