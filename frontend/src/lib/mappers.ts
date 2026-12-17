import type { ApiDecimal, ApiExchangeStatus, ApiItemDetail, ApiItemListItem } from '@/types/api';
import type { Item, User } from '@/types';

export const toNumber = (value: ApiDecimal | undefined): number | undefined => {
  if (value === null || value === undefined || value === '') return undefined;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : undefined;
};

export const mapListItem = (raw: ApiItemListItem): Item => ({
  id: raw.id,
  name: raw.title,
  description: '',
  category: raw.category_name,
  categoryId: '',
  condition: raw.condition_display,
  conditionCode: raw.condition,
  estimatedValue: toNumber(raw.estimated_value),
  location: [raw.city, raw.state].filter(Boolean).join(', '),
  images: raw.primary_image_url ? [raw.primary_image_url] : [],
  ownerId: '',
  owner: { username: raw.owner_username, reputation_score: raw.owner_rating ?? 0 } as User,
  status: raw.status_display,
  createdAt: raw.created_at,
  updatedAt: raw.created_at,
  views: raw.view_count ?? 0,
  likes: raw.interest_count ?? 0,
});

export const mapItemDetail = (raw: ApiItemDetail): Item => ({
  id: raw.id,
  name: raw.title,
  description: raw.description,
  category: raw.category?.name ?? '',
  categoryId: raw.category_id,
  condition: raw.condition_display,
  conditionCode: raw.condition,
  estimatedValue: toNumber(raw.estimated_value),
  location: raw.location_description ?? '',
  images: [...(raw.images ?? [])]
    .sort((a, b) => Number(b.is_primary) - Number(a.is_primary) || a.sort_order - b.sort_order)
    .map((image) => image.url),
  ownerId: raw.owner_id,
  owner: {
    id: raw.owner?.id,
    username: raw.owner?.username,
    reputation_score: raw.owner?.reputation_score ?? 0,
    avatar_url: raw.owner?.avatar_url ?? undefined,
  } as User,
  status: raw.status_display,
  createdAt: raw.created_at,
  updatedAt: raw.updated_at,
  views: raw.view_count ?? 0,
  likes: raw.interest_count ?? 0,
});

export const ITEM_STATUS_CLASSES: Record<string, string> = {
  Disponible: 'bg-green-100 dark:bg-green-900/50 text-green-800 dark:text-green-300',
  Reservado: 'bg-yellow-100 dark:bg-yellow-900/50 text-yellow-800 dark:text-yellow-300',
  Intercambiado: 'bg-surface-hover text-text-primary',
  Inactivo: 'bg-red-100 dark:bg-red-900/50 text-red-800 dark:text-red-300',
};

const EXCHANGE_STATUS: Record<ApiExchangeStatus, { label: string; className: string }> = {
  pending: { label: 'Pendiente', className: 'bg-yellow-100 dark:bg-yellow-900/50 text-yellow-800 dark:text-yellow-300' },
  accepted: { label: 'Aceptado', className: 'bg-green-100 dark:bg-green-900/50 text-green-800 dark:text-green-300' },
  counter_offered: { label: 'Contraoferta', className: 'bg-yellow-100 dark:bg-yellow-900/50 text-yellow-800 dark:text-yellow-300' },
  confirmed: { label: 'Encuentro por confirmar', className: 'bg-blue-100 dark:bg-blue-900/50 text-blue-800 dark:text-blue-300' },
  in_progress: { label: 'En progreso', className: 'bg-blue-100 dark:bg-blue-900/50 text-blue-800 dark:text-blue-300' },
  completed: { label: 'Completado', className: 'bg-green-100 dark:bg-green-900/50 text-green-800 dark:text-green-300' },
  rejected: { label: 'Rechazado', className: 'bg-red-100 dark:bg-red-900/50 text-red-800 dark:text-red-300' },
  cancelled: { label: 'Cancelado', className: 'bg-red-100 dark:bg-red-900/50 text-red-800 dark:text-red-300' },
  disputed: { label: 'En disputa', className: 'bg-red-100 dark:bg-red-900/50 text-red-800 dark:text-red-300' },
};

export const exchangeStatus = (status: string) =>
  EXCHANGE_STATUS[status as ApiExchangeStatus] ?? { label: status, className: 'bg-surface-hover text-text-primary' };

export const errorMessage = (error: unknown, fallback: string): string =>
  error instanceof Error && error.message ? error.message : fallback;

export const formatDate = (value: string | null | undefined, withTime = false): string => {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleString('es-ES', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    ...(withTime ? { hour: '2-digit', minute: '2-digit' } : {}),
  });
};
