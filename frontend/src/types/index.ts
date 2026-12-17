import type { ApiItemCondition } from './api';

// User types
export interface User {
  id: string;
  username: string;
  first_name: string;
  last_name: string;
  full_name: string;
  email: string;
  phone?: string;
  city?: string;
  state?: string;
  country?: string;
  bio?: string;
  avatar_url?: string;
  created_at: string;
  last_login?: string;
  is_active: boolean;
  // Admin flag provided by backend /auth/me
  is_admin?: boolean;
  email_verified: boolean;
  phone_verified: boolean;
  reputation_score: number;
  total_exchanges: number;
  successful_exchanges: number;
  success_rate: number;
  // Legacy fields for compatibility
  name?: string;
  location?: string;
  avatar?: string;
  joinDate?: string;
  rating?: number;
  totalExchanges?: number;
  isVerified?: boolean;
  user_type?: 'user';
}

// Company types
export interface Company {
  id: string;
  username: string;
  company_name: string;
  full_name: string; // Alias for company_name for compatibility
  email: string;
  tax_id?: string;
  industry?: string;
  company_size?: string;
  website?: string;
  phone?: string;
  bio?: string;
  logo_url?: string;
  contact_name?: string;
  contact_position?: string;
  contact_email?: string;
  contact_phone?: string;
  address?: string;
  city?: string;
  state?: string;
  country?: string;
  postal_code?: string;
  created_at: string;
  last_login?: string;
  is_active: boolean;
  is_verified: boolean;
  email_verified: boolean;
  phone_verified: boolean;
  reputation_score: number;
  total_exchanges: number;
  successful_exchanges: number;
  collaboration_type?: string;
  user_type: 'company';
}

// Type guards
export function isCompany(user: User | Company): user is Company {
  return user.user_type === 'company';
}

export function isUser(user: User | Company): user is User {
  return user.user_type === 'user' || !user.user_type;
}

// Item types
export interface Item {
  id: string;
  name: string;
  description: string;
  category: string;
  categoryId: string;
  /** Texto para mostrar */
  condition: string;
  /** Valor del enum del backend */
  conditionCode: ApiItemCondition;
  estimatedValue?: number;
  location: string;
  images: string[];
  ownerId: string;
  owner: User;
  /** Texto para mostrar */
  status: string;
  createdAt: string;
  updatedAt: string;
  views: number;
  likes: number;
}

export type ItemStatus = 'Disponible' | 'Reservado' | 'Intercambiado' | 'Inactivo';

// Category types
export interface Category {
  id: string;
  name: string;
  slug: string;
  icon: string | null;
  color: string | null;
  itemCount: number;
}

// Notification types
export interface Notification {
  id: string;
  userId: string;
  type: NotificationType;
  title: string;
  message: string;
  data?: Record<string, unknown>;
  read: boolean;
  createdAt: string;
}

export type NotificationType = 
  | 'exchange_proposal'
  | 'exchange_accepted'
  | 'exchange_rejected'
  | 'exchange_completed'
  | 'new_message'
  | 'item_liked'
  | 'system';

// API Response types
export interface ApiResponse<T> {
  success: boolean;
  data?: T;
  message?: string;
  error?: string;
}

export interface PaginatedResponse<T> {
  data: T[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

// Form types
export interface LoginForm {
  email: string;
  password: string;
  user_type?: 'user' | 'company';
}

export interface CompanyLoginForm {
  email: string;
  password: string;
}

export interface RegisterForm {
  username: string;
  email: string;
  first_name: string;
  last_name: string;
  phone?: string;
  city?: string;
  state?: string;
  country?: string;
  password: string;
  confirm_password: string;
  accept_terms: boolean;
  accept_privacy: boolean;
}

export interface CompanyRegisterForm {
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
  collaboration_type?: string;
}

// Settings types
export interface UserSettings {
  notifications: {
    email: boolean;
    push: boolean;
    sms: boolean;
    newsletter: boolean;
    exchanges: boolean;
    messages: boolean;
    marketing: boolean;
  };
  privacy: {
    profilePublic: boolean;
    showStats: boolean;
    showLocation: boolean;
    allowMessages: boolean;
    dataSharing: boolean;
  };
  preferences: {
    language: string;
    theme: 'light' | 'dark' | 'auto';
    currency: string;
    distance: 'km' | 'mi';
    autoSave: boolean;
  };
}

// Statistics types
export interface UserStats {
  totalItems: number;
  activeItems: number;
  totalExchanges: number;
  completedExchanges: number;
  averageRating: number;
  totalViews: number;
  totalLikes: number;
  joinDate: string;
}

export interface DashboardStats {
  totalUsers: number;
  totalItems: number;
  totalExchanges: number;
  activeExchanges: number;
  recentActivity: Activity[];
}

export interface Activity {
  id: string;
  type: 'item_created' | 'exchange_proposed' | 'exchange_completed' | 'user_joined';
  description: string;
  userId: string;
  user: User;
  createdAt: string;
  data?: Record<string, unknown>;
}
