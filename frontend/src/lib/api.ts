import { API_BASE_URL, API_ENDPOINTS } from './constants';
import { PaginatedResponse, User, Category, Item, Company, Exchange, Message as AppMessage } from '@/types';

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

interface UserProfileData {
  name?: string;
  email?: string;
  phone?: string;
  bio?: string;
  location?: string;
}

interface UserSettings {
  notifications_enabled?: boolean;
  email_notifications?: boolean;
  privacy_level?: string;
}

interface UserStatsResponse {
  total_items: number;
  active_items: number;
  total_exchanges: number;
  completed_exchanges: number;
  success_rate: number;
  average_rating: number;
  total_ratings: number;
}

interface ItemData {
  title: string;
  description: string;
  category_id: string;
  condition: string;
  estimated_value?: number;
  location?: string;
  images?: string[];
}

interface ItemSearchParams {
  q?: string;
  category_id?: string;
  condition?: string;
  location?: string;
  min_value?: number;
  max_value?: number;
  page?: number;
  limit?: number;
}

export interface ExchangeData {
  offered_item_id: string;
  requested_item_id: string;
  message?: string;
}

interface ExchangeUpdateData {
  status?: string;
  message?: string;
  reason?: string;
  completed?: boolean;
  completion_notes?: string;
}

interface MessageData {
  content: string;
  message_type?: 'text' | 'image' | 'system' | 'exchange_proposal';
  receiver_id?: string;
  exchange_id?: string;
  reply_to_id?: string;
  metadata?: Record<string, unknown>;
}

interface NotificationParams {
  page?: number;
  limit?: number;
  unread_only?: boolean;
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
  exchange_id: number;
  rating: number;
  comment?: string;
}

interface RatingParams {
  user_id?: string;
  exchange_id?: number;
  page?: number;
  limit?: number;
}

interface RatingSettings {
  allow_public_ratings?: boolean;
  require_comments?: boolean;
}

// Configuración base para las peticiones
class ApiClient {
  private baseURL: string;
  private defaultHeaders: Record<string, string>;

  constructor() {
    if (typeof window !== 'undefined') {
      this.baseURL = '';
    } else {
      this.baseURL = API_BASE_URL;
    }
    this.defaultHeaders = {};
  }

  // Obtener token de autenticación
  private getAuthToken(): string | null {
    if (typeof window !== 'undefined') {
      const lsToken = localStorage.getItem('access_token');
      if (lsToken) return lsToken;
      const cookies = document.cookie.split(';').map(c => c.trim());
      const authCookie = cookies.find(c => c.startsWith('auth_token='));
      if (authCookie) return authCookie.split('=')[1];
      return null;
    }
    return null;
  }

  // Configurar headers con autenticación
  private getHeaders(includeAuth: boolean = true): Record<string, string> {
    const headers = { ...this.defaultHeaders };
    
    if (includeAuth) {
      const token = this.getAuthToken();
      if (token) {
        headers.Authorization = `Bearer ${token}`;
      }
    }
    
    return headers;
  }

  // Método genérico para hacer peticiones
  private async request<T>(
    endpoint: string,
    options: RequestInit = {},
    includeAuth: boolean = true
  ): Promise<T> {
    const url = `${this.baseURL}${endpoint}`;
    const headers = this.getHeaders(includeAuth);

    const config: RequestInit = {
      ...options,
      headers: {
        ...headers,
        ...options.headers,
      },
      credentials: includeAuth ? 'include' : 'same-origin'
    };

    try {
      const response = await fetch(url, config);
      
      if (!response.ok) {
        const errorData = await response.json().catch(() => ({
          message: `HTTP ${response.status}: ${response.statusText}`
        }));
        
        // Manejar errores según el código de estado HTTP
        let errorMessage = errorData.detail || errorData.message || 'Error en la petición';
        
        switch (response.status) {
          case 400:
            errorMessage = errorData.detail || 'Datos de solicitud inválidos';
            break;
          case 401:
            errorMessage = 'No autorizado. Por favor, inicia sesión nuevamente';
            break;
          case 403:
            errorMessage = 'No tienes permiso para realizar esta acción';
            break;
          case 404:
            errorMessage = 'El recurso solicitado no existe';
            break;
          case 409:
            // Conflictos como email/username ya existentes
            errorMessage = errorData.detail || 'Conflicto con el estado actual del recurso';
            break;
          case 422:
            // Manejar errores de validación de FastAPI
            if (errorData.detail && Array.isArray(errorData.detail)) {
              const validationErrors = errorData.detail.map((err: { loc?: string[]; msg: string }) => {
                const field = err.loc ? err.loc.join('.') : 'campo';
                return `${field}: ${err.msg}`;
              }).join(', ');
              errorMessage = `Errores de validación: ${validationErrors}`;
            } else {
              errorMessage = errorData.detail || 'Datos de solicitud inválidos';
            }
            break;
          case 500:
            errorMessage = 'Error interno del servidor. Por favor, inténtalo más tarde';
            break;
          default:
            errorMessage = errorData.detail || errorData.message || `Error ${response.status}: ${response.statusText}`;
        }
        
        throw new Error(errorMessage);
      }

      const data = await response.json();
      return data;
    } catch (error) {
      console.error('API Error:', error);
      throw error;
    }
  }

  // Métodos HTTP
  async get<T>(endpoint: string, includeAuth: boolean = true): Promise<T> {
    return this.request<T>(endpoint, { method: 'GET' }, includeAuth);
  }

  async post<T>(endpoint: string, data?: unknown, includeAuth: boolean = true): Promise<T> {
    const isFormData = data instanceof FormData;
    return this.request<T>(
      endpoint,
      {
        method: 'POST',
        body: data ? (isFormData ? data : JSON.stringify(data)) : undefined,
        headers: isFormData ? {} : { 'Content-Type': 'application/json' },
      },
      includeAuth
    );
  }

  async put<T>(endpoint: string, data?: unknown, includeAuth: boolean = true): Promise<T> {
    const isFormData = data instanceof FormData;
    return this.request<T>(
      endpoint,
      {
        method: 'PUT',
        body: data ? (isFormData ? data : JSON.stringify(data)) : undefined,
        headers: isFormData ? {} : { 'Content-Type': 'application/json' },
      },
      includeAuth
    );
  }

  async delete<T>(endpoint: string, includeAuth: boolean = true): Promise<T> {
    return this.request<T>(endpoint, { method: 'DELETE' }, includeAuth);
  }

  async patch<T>(endpoint: string, data?: unknown, includeAuth: boolean = true): Promise<T> {
    const isFormData = data instanceof FormData;
    return this.request<T>(
      endpoint,
      {
        method: 'PATCH',
        body: data ? (isFormData ? data : JSON.stringify(data)) : undefined,
        headers: isFormData ? {} : { 'Content-Type': 'application/json' },
      },
      includeAuth
    );
  }

  // Método especial para subir archivos
  async uploadFile<T>(
    endpoint: string,
    formData: FormData,
    includeAuth: boolean = true
  ): Promise<T> {
    const url = `${this.baseURL}${endpoint}`;
    const headers: Record<string, string> = {};
    
    if (includeAuth) {
      const token = this.getAuthToken();
      if (token) {
        headers.Authorization = `Bearer ${token}`;
      }
    }

    try {
      const response = await fetch(url, {
        method: 'POST',
        headers,
        body: formData,
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({
          message: `HTTP ${response.status}: ${response.statusText}`
        }));
        throw new Error(errorData.detail || errorData.message || 'Error al subir archivo');
      }

      const data = await response.json();
      return data;
    } catch (error) {
      console.error('Upload Error:', error);
      throw error;
    }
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
    logout: () => apiClient.post(API_ENDPOINTS.AUTH.LOGOUT),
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
    logout: () => apiClient.post(API_ENDPOINTS.COMPANY_AUTH.LOGOUT),
    refresh: () => apiClient.post(API_ENDPOINTS.COMPANY_AUTH.REFRESH),
    getRewards: () => apiClient.get<{ points: number; tier: string; next_tier_at: number }>(API_ENDPOINTS.COMPANY_AUTH.REWARDS),
    recomputeRewards: () => apiClient.put<Company>(API_ENDPOINTS.COMPANY_AUTH.REWARDS_RECOMPUTE, {}),
  },

  // Usuarios
  users: {
    getProfile: () => apiClient.get<User>(API_ENDPOINTS.USERS.PROFILE),
    updateProfile: (data: UserProfileData) => apiClient.put<User>(API_ENDPOINTS.USERS.UPDATE, data),
    getSettings: () => apiClient.get(API_ENDPOINTS.USERS.SETTINGS),
    updateSettings: (data: UserSettings) => apiClient.put(API_ENDPOINTS.USERS.SETTINGS, data),
    getMyItems: (params?: { status?: string; page?: number; page_size?: number }) => {
      const query = params ? `?${new URLSearchParams(params as Record<string, string>).toString()}` : '';
      return apiClient.get<PaginatedResponse<Item>>(`${API_ENDPOINTS.USERS.MY_ITEMS}${query}`);
    },
    getMyExchanges: (params?: { status?: string; role?: 'requester' | 'owner' | 'any'; page?: number; page_size?: number }) => {
      const query = params ? `?${new URLSearchParams(params as Record<string, string>).toString()}` : '';
      return apiClient.get(`${API_ENDPOINTS.USERS.MY_EXCHANGES}${query}`);
    },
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
    getById: (id: string) => apiClient.get<User>(`/api/v1/users/${id}`),
  },

  // Items
  items: {
    list: (params?: ItemSearchParams) => {
      const query = params ? `?${new URLSearchParams(params as Record<string, string>).toString()}` : '';
      return apiClient.get<PaginatedResponse<Item>>(`${API_ENDPOINTS.ITEMS.LIST}${query}`, false);
    },
    get: (id: string) => apiClient.get<Item>(`${API_ENDPOINTS.ITEMS.LIST}/${id}`),
    create: (data: ItemData | FormData) => apiClient.post<Item>(API_ENDPOINTS.ITEMS.CREATE, data),
    update: (id: string, data: Partial<ItemData> | FormData) => apiClient.put<Item>(`${API_ENDPOINTS.ITEMS.UPDATE}/${id}`, data),
    delete: (id: string) => apiClient.delete(`${API_ENDPOINTS.ITEMS.DELETE}/${id}`),
    search: (params: ItemSearchParams) => {
      const query = `?${new URLSearchParams(params as Record<string, string>).toString()}`;
      return apiClient.get(`${API_ENDPOINTS.ITEMS.SEARCH}${query}`);
    },
    getCategories: () => apiClient.get<Category[]>(API_ENDPOINTS.ITEMS.CATEGORIES, false),
    uploadImages: (itemId: string, formData: FormData) =>
      apiClient.uploadFile(`${API_ENDPOINTS.ITEMS.LIST}/${itemId}/images`, formData),
  },

  // Intercambios
  exchanges: {
    list: (params?: Record<string, string | number | boolean | undefined>) => {
      const query = params
        ? `?${new URLSearchParams(
            Object.entries(params).reduce<Record<string, string>>((acc, [k, v]) => {
              if (v === undefined || v === null) return acc;
              acc[k] = String(v);
              return acc;
            }, {})
          ).toString()}`
        : '';
      return apiClient.get<PaginatedResponse<Exchange>>(`${API_ENDPOINTS.EXCHANGES.LIST}${query}`);
    },
    get: (id: string) => apiClient.get<Exchange>(`${API_ENDPOINTS.EXCHANGES.LIST}/${id}`),
    create: (data: ExchangeData) => apiClient.post(API_ENDPOINTS.EXCHANGES.CREATE, data),
    update: (id: string, data: ExchangeUpdateData) => apiClient.put(`${API_ENDPOINTS.EXCHANGES.UPDATE}/${id}`, data),
    accept: (id: string) => apiClient.post(`${API_ENDPOINTS.EXCHANGES.LIST}/${id}/accept`),
    reject: (id: string, data?: ExchangeUpdateData) => apiClient.post(`${API_ENDPOINTS.EXCHANGES.LIST}/${id}/reject`, data),
    cancel: (id: string, data?: ExchangeUpdateData) => apiClient.post(`${API_ENDPOINTS.EXCHANGES.LIST}/${id}/cancel`, data),
    complete: (id: string, data?: ExchangeUpdateData) => apiClient.post(`${API_ENDPOINTS.EXCHANGES.LIST}/${id}/complete`, data),
    getMessages: (id: string) => apiClient.get<AppMessage[]>(`${API_ENDPOINTS.EXCHANGES.LIST}/${id}/messages`),
    sendMessage: (id: string, data: MessageData) =>
      apiClient.post<AppMessage>(`${API_ENDPOINTS.EXCHANGES.LIST}/${id}/messages`, data),
  },

  // Mensajes
  messages: {
    getConversations: (page?: number, limit?: number) => {
      const params = new URLSearchParams();
      if (page) params.append('page', page.toString());
      if (limit) params.append('limit', limit.toString());
      const query = params.toString() ? `?${params.toString()}` : '';
      return apiClient.get(`${API_ENDPOINTS.MESSAGES.CONVERSATIONS}${query}`);
    },
    getConversation: (userId: string, page?: number, limit?: number) => {
      const params = new URLSearchParams();
      if (page) params.append('page', page.toString());
      if (limit) params.append('limit', limit.toString());
      const query = params.toString() ? `?${params.toString()}` : '';
      return apiClient.get(`${API_ENDPOINTS.MESSAGES.CONVERSATION}/${userId}${query}`);
    },
    send: (data: MessageData) => apiClient.post(API_ENDPOINTS.MESSAGES.SEND, data),
    markAsRead: (data: { message_ids?: string[], conversation_with?: string }) => 
      apiClient.put(API_ENDPOINTS.MESSAGES.MARK_READ, data),
    search: (params: Record<string, string>) => {
      const query = params ? `?${new URLSearchParams(params as Record<string, string>).toString()}` : '';
      return apiClient.get(`${API_ENDPOINTS.MESSAGES.SEARCH}${query}`);
    },
    getStats: () => apiClient.get(API_ENDPOINTS.MESSAGES.STATS),
  },

  // Notificaciones
  notifications: {
    list: (params?: NotificationParams) => {
      const query = params ? `?${new URLSearchParams(params as Record<string, string>).toString()}` : '';
      return apiClient.get<NotificationSearchResponse>(`${API_ENDPOINTS.NOTIFICATIONS.LIST}${query}`);
    },
    markAsRead: (id: string) => apiClient.put(`${API_ENDPOINTS.NOTIFICATIONS.LIST}/${id}/read`),
    markAllAsRead: () => apiClient.put(`${API_ENDPOINTS.NOTIFICATIONS.LIST}/read-all`),
    getSettings: () => apiClient.get(`${API_ENDPOINTS.NOTIFICATIONS.LIST}/settings`),
    updateSettings: (data: NotificationSettings) => apiClient.put(`${API_ENDPOINTS.NOTIFICATIONS.LIST}/settings`, data),
  },

  // Estadísticas
  stats: {
    getEducationImpact: () => apiClient.get(API_ENDPOINTS.STATS.EDUCATION_IMPACT),
    getPlatformMetrics: () => apiClient.get(API_ENDPOINTS.STATS.PLATFORM_METRICS),
  },

  // Calificaciones
  ratings: {
    list: (params?: RatingParams) => {
      const queryString = params ? `?${new URLSearchParams(params as Record<string, string>).toString()}` : '';
      return apiClient.get(`/api/v1/ratings${queryString}`);
    },
    create: (data: RatingData) => apiClient.post('/api/v1/ratings', data),
    update: (id: string, data: Partial<RatingData>) => apiClient.put(`/api/v1/ratings/${id}`, data),
    getStats: (userId?: string) => {
      const queryString = userId ? `?user_id=${userId}` : '';
      return apiClient.get(`/api/v1/ratings/stats${queryString}`);
    },
    getPending: () => apiClient.get('/api/v1/ratings/pending'),
    getSettings: () => apiClient.get('/api/v1/ratings/settings'),
    updateSettings: (data: RatingSettings) => apiClient.put('/api/v1/ratings/settings', data),
  },

  // Administración
  admin: {
    users: {
      list: (params?: { page?: number; page_size?: number; q?: string; is_active?: string }) => {
        const query = params ? `?${new URLSearchParams(params as Record<string, string>).toString()}` : '';
        return apiClient.get(`${API_ENDPOINTS.ADMIN.USERS}${query}`);
      },
      get: (id: string) => apiClient.get(`${API_ENDPOINTS.ADMIN.USERS}/${id}`),
      update: (id: string, data: Partial<User>) => apiClient.put(`${API_ENDPOINTS.ADMIN.USERS}/${id}`, data),
      delete: (id: string) => apiClient.delete(`${API_ENDPOINTS.ADMIN.USERS}/${id}`),
    },
    items: {
      list: (params?: { page?: number; page_size?: number; status?: string; owner_id?: string }) => {
        const query = params ? `?${new URLSearchParams(params as Record<string, string>).toString()}` : '';
        return apiClient.get(`${API_ENDPOINTS.ADMIN.ITEMS}${query}`);
      },
      updateStatus: (id: string, status: string) => apiClient.put(`${API_ENDPOINTS.ADMIN.ITEMS}/${id}/status`, { status }),
    },
  },
};

export default api;
