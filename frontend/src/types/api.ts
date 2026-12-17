// Formas exactas que devuelve el backend (ver docs/API_REFERENCIA.md).

export interface PageInfo {
  total: number;
  page: number;
  page_size: number;
  total_pages: number;
  has_next: boolean;
  has_prev: boolean;
}

// Pydantic serializa Decimal como string
export type ApiDecimal = number | string | null;

export type ApiItemCondition = 'new' | 'like_new' | 'excellent' | 'good' | 'fair' | 'poor';
export type ApiItemStatus = 'available' | 'reserved' | 'exchanged' | 'inactive';

export interface ApiItemListItem {
  id: string;
  title: string;
  condition: ApiItemCondition;
  estimated_value: ApiDecimal;
  city: string | null;
  state: string | null;
  status: ApiItemStatus;
  view_count: number;
  interest_count: number;
  created_at: string;
  primary_image_url: string | null;
  owner_username: string;
  owner_rating: number | null;
  category_name: string;
  condition_display: string;
  status_display: string;
}

export interface ApiItemList extends PageInfo {
  items: ApiItemListItem[];
}

export interface ApiItemDetail {
  id: string;
  title: string;
  description: string;
  category_id: string;
  condition: ApiItemCondition;
  estimated_value: ApiDecimal;
  owner_id: string;
  status: ApiItemStatus;
  view_count: number;
  interest_count: number;
  created_at: string;
  updated_at: string;
  location_description: string | null;
  owner: { id: string; username: string; reputation_score: number | null; avatar_url: string | null };
  category: { id: string; name: string; slug: string };
  images: Array<{ id: string; url: string; is_primary: boolean; sort_order: number }>;
  condition_display: string;
  status_display: string;
}

export interface ItemPayload {
  title: string;
  description: string;
  category_id: string;
  condition: ApiItemCondition;
  estimated_value?: number | null;
  city?: string;
}

export interface ItemListParams {
  query?: string;
  category_id?: string;
  condition?: ApiItemCondition;
  city?: string;
  min_value?: number;
  max_value?: number;
  available_only?: boolean;
  sort_by?: 'created_at' | 'updated_at' | 'title' | 'estimated_value' | 'view_count';
  sort_order?: 'asc' | 'desc';
  page?: number;
  page_size?: number;
}

export interface ApiCategory {
  id: string;
  name: string;
  slug: string;
  icon: string | null;
  color: string | null;
  image_url: string | null;
  item_count: number;
  is_active: boolean;
  sort_order: number;
}

export interface ApiCategoryList extends PageInfo {
  categories: ApiCategory[];
}

export type ApiExchangeStatus =
  | 'pending'
  | 'accepted'
  | 'counter_offered'
  | 'confirmed'
  | 'in_progress'
  | 'completed'
  | 'rejected'
  | 'cancelled'
  | 'disputed';

export interface ExchangePayload {
  /** Mi ítem, el que ofrezco */
  requester_item_id: string;
  /** El ítem que pido */
  owner_item_id: string;
  message?: string;
  proposed_cash_difference?: number;
}

export interface ApiExchangeListItem {
  id: string;
  status: ApiExchangeStatus;
  requester_item_title: string;
  requester_item_image: string | null;
  owner_item_title: string;
  owner_item_image: string | null;
  other_user_id: string;
  other_user_username: string;
  other_user_rating: number | null;
  proposed_cash_difference: ApiDecimal;
  meeting_date: string | null;
  created_at: string;
  updated_at: string;
  status_display: string;
  requires_action: boolean;
  days_since_created: number;
}

export interface ApiExchangeList extends PageInfo {
  exchanges: ApiExchangeListItem[];
  status_counts: Partial<Record<ApiExchangeStatus, number>>;
  pending_actions: number;
}

export interface ApiExchangeItem {
  id: string;
  title: string;
  condition: ApiItemCondition;
  estimated_value: ApiDecimal;
  primary_image_url: string | null;
  owner_id: string;
  owner_username: string;
  owner_rating: number | null;
}

export interface ApiExchangeDetail {
  id: string;
  status: ApiExchangeStatus;
  requester_id: string;
  owner_id: string;
  requester_item: ApiExchangeItem;
  owner_item: ApiExchangeItem;
  initial_message: string | null;
  proposed_cash_difference: ApiDecimal;
  meeting_date: string | null;
  meeting_location: string | null;
  meeting_notes: string | null;
  requester_meeting_confirmed: boolean;
  owner_meeting_confirmed: boolean;
  requester_completed: boolean;
  owner_completed: boolean;
  completion_notes: string | null;
  created_at: string;
  updated_at: string;
  status_display: string;
  can_cancel: boolean;
  can_confirm_meeting: boolean;
  can_complete: boolean;
}

export interface MeetingPayload {
  meeting_date: string;
  meeting_location: string;
  meeting_notes?: string;
}

export interface ApiUserBrief {
  id: string;
  name: string;
  username: string;
  avatar: string | null;
  is_online?: boolean;
}

export interface ApiConversation {
  conversation_id: string;
  other_user: ApiUserBrief;
  exchange: { id: string; status: ApiExchangeStatus } | null;
  last_message: {
    id: string;
    content: string;
    sender_id: string;
    is_read: boolean;
    created_at: string;
  } | null;
  total_messages: number;
  unread_count: number;
  created_at: string;
  updated_at: string;
}

export interface ApiConversationList {
  conversations: ApiConversation[];
  total: number;
  unread_conversations: number;
  total_unread_messages: number;
}

export interface ApiMessage {
  id: string;
  content: string;
  message_type: string;
  sender_id: string;
  receiver_id: string;
  exchange_id: string | null;
  is_read: boolean;
  created_at: string;
  sender: ApiUserBrief;
  receiver: ApiUserBrief;
}

export interface MessagePayload {
  receiver_id: string;
  content: string;
  exchange_id?: string;
}

export interface ApiUserListItem {
  id: string;
  username: string;
  full_name: string;
  avatar_url: string | null;
  city: string | null;
  reputation_score: number;
  total_exchanges: number;
}

export interface ApiPublicProfile {
  id: string;
  username: string;
  full_name: string;
  bio: string | null;
  avatar_url: string | null;
  city: string | null;
  state: string | null;
  country: string | null;
  reputation_score: number;
  total_exchanges: number;
  successful_exchanges: number;
  success_rate: number;
  member_since: string;
}

export interface UserProfilePayload {
  first_name?: string;
  last_name?: string;
  phone?: string | null;
  bio?: string;
  city?: string;
  state?: string;
  country?: string;
}

export type FeedPostType = 'success_story' | 'tip' | 'general';
export type FeedMediaType = 'none' | 'image' | 'video';

export interface FeedAuthor {
  id: string;
  actor_type: 'user' | 'company';
  name: string;
  username: string;
  avatar: string;
  location: string;
}

export interface FeedPost {
  id: string;
  title?: string | null;
  content: string;
  post_type: FeedPostType;
  media_type: FeedMediaType;
  media_url?: string | null;
  author: FeedAuthor;
  likes_count: number;
  comments_count: number;
  shares_count: number;
  created_at: string;
  is_liked: boolean;
}

export interface FeedComment {
  id: string;
  post_id: string;
  author: FeedAuthor;
  content: string;
  created_at: string;
}

export interface FeedPostPayload {
  title: string | null;
  content: string;
  post_type: FeedPostType;
  media_type: FeedMediaType;
  media_url: string | null;
}

export interface ApiCommunityStats {
  total_users: number;
  total_exchanges: number;
  items_saved: number;
  co2_reduced: number;
}

export interface ApiTopUser {
  id: string;
  name: string;
  username: string;
  avatar: string;
  location: string;
  total_exchanges: number;
  rating: number;
  join_date: string;
}
