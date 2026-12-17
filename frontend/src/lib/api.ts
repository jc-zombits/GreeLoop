import { API_BASE_URL, API_ENDPOINTS } from './constants';
import { session } from './session';
import type { User, Company } from '@/types';
import type {
  ApiCategoryList,
  ApiCommunityStats,
  ApiConversationList,
  ApiExchangeDetail,
  ApiExchangeList,
  ApiExchangeListItem,
  ApiItemDetail,
  ApiItemList,
  ApiItemListItem,
  ApiMessage,
  ApiPublicProfile,
  ApiTopUser,
  ApiUserListItem,
  ExchangePayload,
  FeedComment,
  FeedPost,
  FeedPostPayload,
  ItemListParams,
  ItemPayload,
  MeetingPayload,
  MessagePayload,
  UserProfilePayload,
} from '@/types/api';

// Tipos específicos para la API
interface LoginCredentials {
  email: string;
  password: string;
}

interface RegisterData {
  username: string;
  first_name: string;
  last_name: string;
  email: string;
  phone?: string;
  city?: string;
  state?: string;
  country?: string;
  password: string;
  confirm_password: string;
  accept_terms: boolean;
  accept_privacy: boolean;
}

interface CompanyLoginCredentials {
  email: string;
  password: string;
}

interface CompanyRegisterData {
  username: string;
  email: string;
  company_name: string;
  tax_id?: string;
  industry?: string;
  company_size?: string;
  website?: string;
  phone?: string;
  bio?: string;
  contact_name?: string;
  contact_position?: string;
  contact_email?: string;
  contact_phone?: string;
  address?: string;
  city?: string;
  state?: string;
  country?: string;
  postal_code?: string;
  password: string;
  confirm_password: string;
  accept_terms: boolean;
  accept_privacy: boolean;
}

// Auth response types
interface AuthTokens {
  access_token: string;
  refresh_token: string;
  token_type: string;
  expires_in: number;
}

interface AuthResponse {
  message: string;
  user: User;
  tokens: AuthTokens;
  session: {
    id: string;
    user_id: string;
    created_at: string;
    expires_at: string;
  };
}

interface CompanyAuthResponse {
  message: string;
  company: Company;
  access_token: string;
  refresh_token: string;
  token_type: string;
  expires_in: number;
  session_info: {
    id: string;
    device_name?: string;
    location_display?: string;
    ip_address?: string;
    created_at: string;
    last_activity: string;
    time_until_expiry_hours: number;
  };
}

interface UserStatsResponse {
  total_items: number;
  active_items: number;
  total_exchanges: number;
  successful_exchanges: number;
  pending_exchanges: number;
  success_rate: number;
  average_rating: number;
  total_ratings: number;
}

interface NotificationParams {
  page?: number;
  page_size?: number;
  is_read?: boolean;
}

interface NotificationSettings {
  email_enabled?: boolean;
  push_enabled?: boolean;
  exchange_updates?: boolean;
  new_messages?: boolean;
}

// Backend notifications response types
interface NotificationListItemResponse {
  id: string;
  title: string;
  message: string;
  notification_type: string;
  priority: string;
  is_read: boolean;
  action_url?: string;
  action_text?: string;
  created_at: string;
  priority_display: string;
  type_display: string;
  time_ago: string;
}

interface NotificationSearchResponse {
  notifications: NotificationListItemResponse[];
  total: number;
  page: number;
  page_size: number;
  total_pages: number;
  has_next: boolean;
  has_prev: boolean;
  unread_count: number;
  high_priority_count: number;
  expired_count: number;
}

interface RatingData {
  exchange_id: string;
  rated_user_id: string;
  overall_rating: number;
  comment?: string;
  would_exchange_again?: boolean;
}

interface RatingParams {
  user_id?: string;
  exchange_id?: string;
  page?: number;
  page_size?: number;
}

interface RatingSettings {
  allow_public_ratings?: boolean;
  require_comments?: boolean;
}

/** Error de la API. status 0 significa que no hubo respuesta del servidor. */
export class ApiError extends Error {
  constructor(message: string, public readonly status: number) {
    super(message);
    this.name = 'ApiError';
  }
}

type QueryValue = string | number | boolean | null | undefined;

/** Construye ?a=1&b=2 omitiendo los valores vacíos. */
const qs = (params?: object): string => {
  const query = new URLSearchParams();
  Object.entries((params ?? {}) as Record<string, QueryValue>).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== '') query.append(key, String(value));
  });
  const text = query.toString();
  return text ? `?${text}` : '';
};

const DEFAULT_MESSAGES: Record<number, string> = {
  400: 'Datos de solicitud inválidos',
  401: 'Tu sesión terminó. Inicia sesión nuevamente',
  403: 'No tienes permiso para realizar esta acción',
  404: 'El recurso solicitado no existe',
  409: 'Conflicto con el estado actual del recurso',
  413: 'El archivo es demasiado grande',
  422: 'Datos de solicitud inválidos',
  429: 'Demasiadas solicitudes. Espera un momento e inténtalo de nuevo',
};

const toApiError = async (response: Response): Promise<ApiError> => {
  const { status } = response;
  if (status >= 500) {
    return new ApiError('Error interno del servidor. Por favor, inténtalo más tarde', status);
  }
  const body = (await response.json().catch(() => null)) as { detail?: unknown; message?: unknown } | null;
  const detail = body?.detail ?? body?.message;
  if (Array.isArray(detail)) {
    // Errores de validación de FastAPI
    const messages = detail.map((item: { loc?: Array<string | number>; msg?: string }) => {
      const field = (item.loc ?? []).filter((part) => part !== 'body' && part !== 'query').join('.');
      const text = (item.msg ?? '').replace(/^Value error, /, '');
      return field ? `${field}: ${text}` : text;
    });
    return new ApiError(messages.join('. ') || DEFAULT_MESSAGES[422], status);
  }
  if (status === 401 && (!detail || detail === 'Not authenticated')) {
    return new ApiError(DEFAULT_MESSAGES[401], status);
  }
  return new ApiError(
    typeof detail === 'string' && detail ? detail : DEFAULT_MESSAGES[status] ?? `Error ${status}`,
    status
  );
};

// Configuración base para las peticiones
class ApiClient {
  // En el navegador se usa el proxy de Next (mismo origen)
  private baseURL = typeof window !== 'undefined' ? '' : API_BASE_URL;
  private refreshing: Promise<boolean> | null = null;

  private async send(endpoint: string, options: RequestInit, token: string | null): Promise<Response> {
    try {
      return await fetch(`${this.baseURL}${endpoint}`, {
        ...options,
        headers: {
          ...(options.headers as Record<string, string>),
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
      });
    } catch {
      throw new ApiError('No se pudo conectar con el servidor. Revisa tu conexión e inténtalo de nuevo', 0);
    }
  }

  /**
   * Renueva la sesión. El backend rota ambos tokens en cada renovación, así que solo
   * puede haber una en curso: se comparte la promesa en esta pestaña y se usa un lock
   * entre pestañas.
   */
  private refreshSession(staleToken: string): Promise<boolean> {
    if (!this.refreshing) {
      const run = () => this.doRefresh(staleToken);
      // navigator.locks solo existe en contextos seguros (https o localhost)
      const withLock = async () =>
        navigator.locks ? await navigator.locks.request('greenloop-refresh', run) : await run();
      this.refreshing = withLock().finally(() => {
        this.refreshing = null;
      });
    }
    return this.refreshing;
  }

  private async doRefresh(staleToken: string): Promise<boolean> {
    const current = session.getAccessToken();
    if (current && current !== staleToken) return true; // otra petición u otra pestaña ya la renovó

    const refreshToken = session.getRefreshToken();
    if (!refreshToken) {
      session.expire();
      return false;
    }

    const userType = session.getUserType();
    const endpoint = userType === 'company' ? API_ENDPOINTS.COMPANY_AUTH.REFRESH : API_ENDPOINTS.AUTH.REFRESH;
    let response: Response;
    try {
      response = await this.send(
        endpoint,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ refresh_token: refreshToken }),
        },
        null
      );
    } catch {
      return false; // sin conexión: se conserva la sesión
    }

    if (response.ok) {
      const tokens = (await response.json()) as AuthTokens;
      // Si se cerró sesión mientras se renovaba, no revivirla
      if (session.getRefreshToken() !== refreshToken) return false;
      session.save(tokens, userType);
      return true;
    }
    if (response.status < 500) session.expire();
    return false;
  }

  private async request<T>(endpoint: string, options: RequestInit, includeAuth: boolean): Promise<T> {
    let token = includeAuth ? session.getAccessToken() : null;

    if (token && session.isExpiring()) {
      await this.refreshSession(token);
      token = session.getAccessToken();
    }

    let response = await this.send(endpoint, options, token);

    if (response.status === 401 && token && (await this.refreshSession(token))) {
      response = await this.send(endpoint, options, session.getAccessToken());
    }

    if (!response.ok) throw await toApiError(response);

    const text = await response.text();
    return (text ? JSON.parse(text) : undefined) as T;
  }

  private withBody(method: string, data?: unknown): RequestInit {
    if (data instanceof FormData) return { method, body: data };
    if (data === undefined) return { method };
    return { method, body: JSON.stringify(data), headers: { 'Content-Type': 'application/json' } };
  }

  get<T>(endpoint: string, includeAuth: boolean = true): Promise<T> {
    return this.request<T>(endpoint, { method: 'GET' }, includeAuth);
  }

  post<T>(endpoint: string, data?: unknown, includeAuth: boolean = true): Promise<T> {
    return this.request<T>(endpoint, this.withBody('POST', data), includeAuth);
  }

  put<T>(endpoint: string, data?: unknown, includeAuth: boolean = true): Promise<T> {
    return this.request<T>(endpoint, this.withBody('PUT', data), includeAuth);
  }

  patch<T>(endpoint: string, data?: unknown, includeAuth: boolean = true): Promise<T> {
    return this.request<T>(endpoint, this.withBody('PATCH', data), includeAuth);
  }

  delete<T>(endpoint: string, includeAuth: boolean = true): Promise<T> {
    return this.request<T>(endpoint, { method: 'DELETE' }, includeAuth);
  }
}

// Instancia singleton del cliente API
export const apiClient = new ApiClient();

// Funciones de utilidad para endpoints específicos
export const api = {
  // Autenticación de usuarios
  auth: {
    login: (credentials: LoginCredentials) =>
      apiClient.post<AuthResponse>(API_ENDPOINTS.AUTH.LOGIN, credentials, false),
    register: (userData: RegisterData) =>
      apiClient.post<AuthResponse>(API_ENDPOINTS.AUTH.REGISTER, userData, false),
    me: () => apiClient.get<User>(API_ENDPOINTS.AUTH.ME),
    logout: () =>
      apiClient.post(API_ENDPOINTS.AUTH.LOGOUT, { refresh_token: session.getRefreshToken() }),
    requestPasswordReset: (email: string) =>
      apiClient.post(API_ENDPOINTS.AUTH.REQUEST_PASSWORD_RESET, { email }, false),
    resetPassword: (data: { token: string; email: string; new_password: string; confirm_password: string }) =>
      apiClient.post(API_ENDPOINTS.AUTH.RESET_PASSWORD, data, false),
  },
  
  // Autenticación de empresas
  companyAuth: {
    login: (credentials: CompanyLoginCredentials) =>
      apiClient.post<CompanyAuthResponse>(API_ENDPOINTS.COMPANY_AUTH.LOGIN, credentials, false),
    register: (companyData: CompanyRegisterData) =>
      apiClient.post<CompanyAuthResponse>(API_ENDPOINTS.COMPANY_AUTH.REGISTER, companyData, false),
    me: () => apiClient.get<Company>(API_ENDPOINTS.COMPANY_AUTH.ME),
    logout: () =>
      apiClient.post(API_ENDPOINTS.COMPANY_AUTH.LOGOUT, { refresh_token: session.getRefreshToken() }),
    getRewards: () => apiClient.get<{ points: number; tier: string; next_tier_at: number }>(API_ENDPOINTS.COMPANY_AUTH.REWARDS),
    recomputeRewards: () => apiClient.put<Company>(API_ENDPOINTS.COMPANY_AUTH.REWARDS_RECOMPUTE, {}),
  },

  // Usuarios
  users: {
    getProfile: () => apiClient.get<User>(API_ENDPOINTS.USERS.PROFILE),
    updateProfile: (data: UserProfilePayload) => apiClient.put<User>(API_ENDPOINTS.USERS.PROFILE, data),
    getMyItems: (params?: { status?: string; page?: number; page_size?: number }) =>
      apiClient.get<ApiItemListItem[]>(`${API_ENDPOINTS.USERS.MY_ITEMS}${qs(params)}`),
    getMyExchanges: (params?: { status?: string; role?: 'requester' | 'owner' | 'any'; page?: number; page_size?: number }) =>
      apiClient.get<ApiExchangeListItem[]>(`${API_ENDPOINTS.USERS.MY_EXCHANGES}${qs(params)}`),
    getStats: () => apiClient.get<UserStatsResponse>(`${API_ENDPOINTS.USERS.STATS}`),
    getRewards: () => apiClient.get<{ points: number; tier: string; next_tier_at: number }>(API_ENDPOINTS.USERS.REWARDS),
    recomputeRewards: () => apiClient.put<User>(API_ENDPOINTS.USERS.REWARDS_RECOMPUTE, {}),
    redeemReward: (data: { reward_id: string }) =>
      apiClient.post<{ success: boolean; points_remaining: number; tier: string; message: string }>(
        API_ENDPOINTS.USERS.REWARDS_REDEEM,
        data
      ),
    getRewardsCatalog: () => apiClient.get<Array<{
      id: string;
      name: string;
      description?: string;
      category?: string;
      image_url?: string;
      points_cost: number;
      tier_required?: string;
      stock: number;
      active: boolean;
    }>>(API_ENDPOINTS.USERS.REWARDS_CATALOG),
    getRewardRedemptionsSummary: () => apiClient.get<{ total_points_redeemed: number; redemptions: Array<{ reward_id?: string; reward_name?: string; points_cost: number; created_at: string; category?: string }> }>(
      API_ENDPOINTS.USERS.REWARDS_REDEMPTIONS
    ),
    getRewardRedemptionsList: (page = 1, page_size = 20) => {
      const query = `?page=${page}&page_size=${page_size}`;
      return apiClient.get<{
        items: Array<{ reward_id?: string; reward_name?: string; points_cost: number; created_at: string; category?: string }>;
        total: number;
        page: number;
        page_size: number;
        total_pages: number;
      }>(`${API_ENDPOINTS.USERS.REWARDS_REDEMPTIONS_LIST}${query}`);
    },
    getById: (id: string) => apiClient.get<ApiPublicProfile>(`${API_ENDPOINTS.USERS.BASE}/${id}`),
    getItems: (id: string) => apiClient.get<ApiItemListItem[]>(`${API_ENDPOINTS.USERS.BASE}/${id}/items`),
    search: (query: string, limit = 20) =>
      apiClient.get<{ users: ApiUserListItem[]; total: number }>(
        `${API_ENDPOINTS.USERS.BASE}/search${qs({ query, limit })}`
      ),
  },

  // Items
  items: {
    list: (params?: ItemListParams) =>
      apiClient.get<ApiItemList>(`${API_ENDPOINTS.ITEMS}${qs(params)}`),
    get: (id: string) => apiClient.get<ApiItemDetail>(`${API_ENDPOINTS.ITEMS}/${id}`),
    create: (data: ItemPayload) => apiClient.post<ApiItemDetail>(API_ENDPOINTS.ITEMS, data),
    update: (id: string, data: Partial<ItemPayload>) =>
      apiClient.put<ApiItemDetail>(`${API_ENDPOINTS.ITEMS}/${id}`, data),
    delete: (id: string) => apiClient.delete(`${API_ENDPOINTS.ITEMS}/${id}`),
    uploadImage: (itemId: string, file: File) => {
      const formData = new FormData();
      formData.append('file', file);
      return apiClient.post(`${API_ENDPOINTS.ITEMS}/${itemId}/images`, formData);
    },
  },

  // Categorías
  categories: {
    list: () => apiClient.get<ApiCategoryList>(`${API_ENDPOINTS.CATEGORIES}${qs({ page_size: 100 })}`, false),
  },

  // Intercambios. Todas las acciones devuelven el detalle actualizado.
  exchanges: {
    list: (params?: { status?: string; page?: number; page_size?: number }) =>
      apiClient.get<ApiExchangeList>(`${API_ENDPOINTS.EXCHANGES}${qs(params)}`),
    get: (id: string) => apiClient.get<ApiExchangeDetail>(`${API_ENDPOINTS.EXCHANGES}/${id}`),
    create: (data: ExchangePayload) => apiClient.post<{ id: string }>(API_ENDPOINTS.EXCHANGES, data),
    accept: (id: string) => apiClient.post<ApiExchangeDetail>(`${API_ENDPOINTS.EXCHANGES}/${id}/accept`),
    reject: (id: string, message?: string) =>
      apiClient.post<ApiExchangeDetail>(`${API_ENDPOINTS.EXCHANGES}/${id}/reject`, { message }),
    cancel: (id: string, message?: string) =>
      apiClient.post<ApiExchangeDetail>(`${API_ENDPOINTS.EXCHANGES}/${id}/cancel`, { message }),
    proposeMeeting: (id: string, data: MeetingPayload) =>
      apiClient.post<ApiExchangeDetail>(`${API_ENDPOINTS.EXCHANGES}/${id}/meeting`, data),
    confirmMeeting: (id: string) =>
      apiClient.post<ApiExchangeDetail>(`${API_ENDPOINTS.EXCHANGES}/${id}/confirm`, {}),
    complete: (id: string, notes?: string) =>
      apiClient.post<ApiExchangeDetail>(`${API_ENDPOINTS.EXCHANGES}/${id}/complete`, {
        completed: true,
        completion_notes: notes || undefined,
      }),
  },

  // Mensajes
  messages: {
    getConversations: () => apiClient.get<ApiConversationList>(API_ENDPOINTS.MESSAGES.CONVERSATIONS),
    /** Los mensajes más recientes, en orden cronológico. El backend los marca como leídos. */
    getConversation: (userId: string, page = 1, limit = 50) =>
      apiClient.get<ApiMessage[]>(`${API_ENDPOINTS.MESSAGES.CONVERSATION}/${userId}${qs({ page, limit })}`),
    send: (data: MessagePayload) => apiClient.post<ApiMessage>(API_ENDPOINTS.MESSAGES.SEND, data),
  },

  // Comunidad
  community: {
    getStats: () => apiClient.get<ApiCommunityStats>(`${API_ENDPOINTS.COMMUNITY}/stats`, false),
    getTopUsers: (limit = 10) =>
      apiClient.get<{ users: ApiTopUser[] }>(`${API_ENDPOINTS.COMMUNITY}/top-users${qs({ limit })}`, false),
    getFeed: (page = 1, page_size = 10) =>
      apiClient.get<{ posts: FeedPost[] }>(`${API_ENDPOINTS.COMMUNITY}/feed${qs({ page, page_size })}`),
    createPost: (data: FeedPostPayload) => apiClient.post<FeedPost>(`${API_ENDPOINTS.COMMUNITY}/feed`, data),
    toggleLike: (postId: string) =>
      apiClient.post<{ liked: boolean; likes_count: number }>(`${API_ENDPOINTS.COMMUNITY}/feed/${postId}/like`),
    share: (postId: string) =>
      apiClient.post<{ shares_count: number }>(`${API_ENDPOINTS.COMMUNITY}/feed/${postId}/share`),
    getComments: (postId: string) =>
      apiClient.get<{ comments: FeedComment[] }>(
        `${API_ENDPOINTS.COMMUNITY}/feed/${postId}/comments${qs({ page: 1, page_size: 50 })}`
      ),
    addComment: (postId: string, content: string) =>
      apiClient.post<FeedComment>(`${API_ENDPOINTS.COMMUNITY}/feed/${postId}/comments`, { content }),
  },

  // Notificaciones
  notifications: {
    list: (params?: NotificationParams) =>
      apiClient.get<NotificationSearchResponse>(`${API_ENDPOINTS.NOTIFICATIONS}${qs(params)}`),
    markAsRead: (id: string) =>
      apiClient.post(`${API_ENDPOINTS.NOTIFICATIONS}/mark-read`, { notification_ids: [id] }),
    markAllAsRead: () => apiClient.post(`${API_ENDPOINTS.NOTIFICATIONS}/mark-read`, { mark_all: true }),
    getSettings: () => apiClient.get(`${API_ENDPOINTS.NOTIFICATIONS}/settings`),
    updateSettings: (data: NotificationSettings) => apiClient.put(`${API_ENDPOINTS.NOTIFICATIONS}/settings`, data),
  },

  // Estadísticas
  stats: {
    getEducationImpact: () => apiClient.get(API_ENDPOINTS.STATS.EDUCATION_IMPACT),
    getPlatformMetrics: () => apiClient.get(API_ENDPOINTS.STATS.PLATFORM_METRICS),
  },

  // Calificaciones
  ratings: {
    list: (params?: RatingParams) => apiClient.get(`${API_ENDPOINTS.RATINGS}${qs(params)}`),
    create: (data: RatingData) => apiClient.post(API_ENDPOINTS.RATINGS, data),
    update: (id: string, data: Partial<RatingData>) => apiClient.put(`${API_ENDPOINTS.RATINGS}/${id}`, data),
    getStats: (userId: string) => apiClient.get(`${API_ENDPOINTS.RATINGS}/stats/${userId}`),
    getPending: () => apiClient.get(`${API_ENDPOINTS.RATINGS}/pending`),
    getSettings: () => apiClient.get(`${API_ENDPOINTS.RATINGS}/settings`),
    updateSettings: (data: RatingSettings) => apiClient.put(`${API_ENDPOINTS.RATINGS}/settings`, data),
  },

  // Administración
  admin: {
    users: {
      list: (params?: { page?: number; page_size?: number; q?: string; is_active?: string }) =>
        apiClient.get(`${API_ENDPOINTS.ADMIN.USERS}${qs(params)}`),
      get: (id: string) => apiClient.get(`${API_ENDPOINTS.ADMIN.USERS}/${id}`),
      update: (id: string, data: Partial<User>) => apiClient.put(`${API_ENDPOINTS.ADMIN.USERS}/${id}`, data),
      delete: (id: string) => apiClient.delete(`${API_ENDPOINTS.ADMIN.USERS}/${id}`),
    },
    items: {
      list: (params?: { page?: number; page_size?: number; status?: string; owner_id?: string }) =>
        apiClient.get(`${API_ENDPOINTS.ADMIN.ITEMS}${qs(params)}`),
      updateStatus: (id: string, status: string) => apiClient.put(`${API_ENDPOINTS.ADMIN.ITEMS}/${id}/status`, { status }),
    },
  },
};

export default api;
