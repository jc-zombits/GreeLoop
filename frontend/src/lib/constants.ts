import type { ApiItemCondition } from '@/types/api';

// API Configuration
export const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || 'http://127.0.0.1:8000';
export const API_ENDPOINTS = {
  AUTH: {
    LOGIN: '/api/v1/auth/login',
    REGISTER: '/api/v1/auth/register',
    LOGOUT: '/api/v1/auth/logout',
    ME: '/api/v1/auth/me',
    REFRESH: '/api/v1/auth/refresh',
    REQUEST_PASSWORD_RESET: '/api/v1/auth/request-password-reset',
    RESET_PASSWORD: '/api/v1/auth/reset-password'
  },
  ADMIN: {
    USERS: '/api/v1/admin/users',
    ITEMS: '/api/v1/admin/items'
  },
  COMPANY_AUTH: {
    LOGIN: '/api/v1/company-auth/login',
    REGISTER: '/api/v1/company-auth/register',
    LOGOUT: '/api/v1/company-auth/logout',
    ME: '/api/v1/company-auth/me',
    REFRESH: '/api/v1/company-auth/refresh',
    REWARDS: '/api/v1/company-auth/me/rewards',
    REWARDS_RECOMPUTE: '/api/v1/company-auth/me/rewards/recompute'
  },
  USERS: {
    BASE: '/api/v1/users',
    PROFILE: '/api/v1/users/profile',
    MY_ITEMS: '/api/v1/users/me/items',
    MY_EXCHANGES: '/api/v1/users/me/exchanges',
    STATS: '/api/v1/users/profile/stats',
    REWARDS: '/api/v1/users/profile/rewards',
    REWARDS_RECOMPUTE: '/api/v1/users/profile/rewards/recompute',
    REWARDS_REDEEM: '/api/v1/users/profile/rewards/redeem'
    ,REWARDS_CATALOG: '/api/v1/users/profile/rewards/catalog'
    ,REWARDS_REDEMPTIONS: '/api/v1/users/profile/rewards/redemptions'
    ,REWARDS_REDEMPTIONS_LIST: '/api/v1/users/profile/rewards/redemptions/list'
  },
  ITEMS: '/api/v1/items',
  CATEGORIES: '/api/v1/categories',
  EXCHANGES: '/api/v1/exchanges',
  COMMUNITY: '/api/v1/community',
  NOTIFICATIONS: '/api/v1/notifications',
  RATINGS: '/api/v1/ratings',
  MESSAGES: {
    CONVERSATIONS: '/api/v1/messages/conversations',
    CONVERSATION: '/api/v1/messages/conversation',
    SEND: '/api/v1/messages/send'
  },
  STATS: {
    EDUCATION_IMPACT: '/api/v1/stats/education-impact',
    PLATFORM_METRICS: '/api/v1/stats/platform-metrics'
  }
};

// Application Constants
export const APP_NAME = 'GreenLoop';
export const APP_DESCRIPTION = 'Plataforma de intercambio de objetos para promover la economía circular y sostenibilidad';
export const APP_VERSION = '1.0.0';

// Item Categories
export const ITEM_CATEGORIES = [
  {
    id: 'electronics',
    name: 'Electrónicos',
    icon: '📱',
    description: 'Dispositivos electrónicos, gadgets y accesorios'
  },
  {
    id: 'home-garden',
    name: 'Hogar y Jardín',
    icon: '🏠',
    description: 'Artículos para el hogar, decoración y jardinería'
  },
  {
    id: 'books-education',
    name: 'Libros y Educación',
    icon: '📚',
    description: 'Libros, material educativo y recursos de aprendizaje'
  },
  {
    id: 'sports-leisure',
    name: 'Deportes y Ocio',
    icon: '⚽',
    description: 'Equipamiento deportivo y artículos de entretenimiento'
  },
  {
    id: 'clothing-accessories',
    name: 'Ropa y Accesorios',
    icon: '👕',
    description: 'Ropa, calzado y accesorios de moda'
  },
  {
    id: 'vehicles',
    name: 'Vehículos',
    icon: '🚗',
    description: 'Vehículos, bicicletas y accesorios de transporte'
  },
  {
    id: 'health-beauty',
    name: 'Salud y Belleza',
    icon: '💄',
    description: 'Productos de cuidado personal y belleza'
  },
  {
    id: 'tools',
    name: 'Herramientas',
    icon: '🔧',
    description: 'Herramientas de trabajo y bricolaje'
  },
  {
    id: 'music-instruments',
    name: 'Música e Instrumentos',
    icon: '🎸',
    description: 'Instrumentos musicales y equipos de audio'
  }
];

// Condiciones de un ítem: value es el enum del backend, label lo que se muestra
export const ITEM_CONDITIONS: Array<{ value: ApiItemCondition; label: string; description: string }> = [
  { value: 'new', label: 'Nuevo', description: 'Sin usar, en su empaque original' },
  { value: 'like_new', label: 'Como nuevo', description: 'Usado muy poco' },
  { value: 'excellent', label: 'Excelente', description: 'Usado con cuidado' },
  { value: 'good', label: 'Bueno', description: 'Usado regularmente, buen estado general' },
  { value: 'fair', label: 'Regular', description: 'Con signos de desgaste, funcional' },
  { value: 'poor', label: 'Malo', description: 'Necesita reparación' }
];

// Pagination
export const PAGINATION = {
  DEFAULT_PAGE_SIZE: 12,
  MAX_PAGE_SIZE: 50,
  PAGE_SIZE_OPTIONS: [6, 12, 24, 48]
};

// File Upload
export const FILE_UPLOAD = {
  // Mismos límites que el backend (MAX_FILE_SIZE, ALLOWED_IMAGE_TYPES)
  MAX_FILE_SIZE: 5 * 1024 * 1024,
  MAX_FILES: 5,
  ACCEPTED_TYPES: ['image/jpeg', 'image/png', 'image/webp']
};

// Validation Rules
export const VALIDATION = {
  PASSWORD_MIN_LENGTH: 6,
  NAME_MIN_LENGTH: 2,
  NAME_MAX_LENGTH: 50,
  DESCRIPTION_MIN_LENGTH: 10,
  DESCRIPTION_MAX_LENGTH: 1000,
  ITEM_NAME_MAX_LENGTH: 100,
  BIO_MAX_LENGTH: 500
};

// Local Storage Keys
export const STORAGE_KEYS = {
  USER_PREFERENCES: 'user_preferences',
  RECENT_SEARCHES: 'recent_searches',
  DRAFT_ITEMS: 'draft_items'
};

// Theme Configuration
export const THEME = {
  COLORS: {
    PRIMARY: '#059669', // green-600
    SECONDARY: '#0891b2', // cyan-600
    SUCCESS: '#10b981', // emerald-500
    WARNING: '#f59e0b', // amber-500
    ERROR: '#ef4444', // red-500
    INFO: '#3b82f6' // blue-500
  },
  BREAKPOINTS: {
    SM: '640px',
    MD: '768px',
    LG: '1024px',
    XL: '1280px',
    '2XL': '1536px'
  }
};

// Social Media Links
export const SOCIAL_LINKS = {
  FACEBOOK: 'https://facebook.com/greenloop',
  TWITTER: 'https://twitter.com/greenloop',
  INSTAGRAM: 'https://instagram.com/greenloop',
  LINKEDIN: 'https://linkedin.com/company/greenloop'
};

// Contact Information
export const CONTACT = {
  EMAIL: 'contacto@greenloop.com',
  PHONE: '+34 900 123 456',
  ADDRESS: 'Calle Sostenible 123, 28001 Madrid, España'
};

// Feature Flags
export const FEATURES = {
  ENABLE_NOTIFICATIONS: true,
  ENABLE_CHAT: true,
  ENABLE_RATINGS: true,
  ENABLE_ANALYTICS: true,
  ENABLE_SOCIAL_LOGIN: true,
  ENABLE_DARK_MODE: false // Coming soon
};

// Error Messages
export const ERROR_MESSAGES = {
  NETWORK_ERROR: 'Error de conexión. Por favor, verifica tu conexión a internet.',
  UNAUTHORIZED: 'No tienes permisos para realizar esta acción.',
  NOT_FOUND: 'El recurso solicitado no fue encontrado.',
  SERVER_ERROR: 'Error interno del servidor. Por favor, inténtalo más tarde.',
  VALIDATION_ERROR: 'Por favor, verifica los datos ingresados.',
  FILE_TOO_LARGE: 'El archivo es demasiado grande. Tamaño máximo: 5MB.',
  INVALID_FILE_TYPE: 'Tipo de archivo no válido. Solo se permiten imágenes.'
};

// Success Messages
export const SUCCESS_MESSAGES = {
  ITEM_CREATED: 'Item creado exitosamente',
  ITEM_UPDATED: 'Item actualizado exitosamente',
  ITEM_DELETED: 'Item eliminado exitosamente',
  EXCHANGE_CREATED: 'Propuesta de intercambio enviada',
  EXCHANGE_ACCEPTED: 'Intercambio aceptado',
  PROFILE_UPDATED: 'Perfil actualizado exitosamente',
  SETTINGS_SAVED: 'Configuración guardada exitosamente'
};
