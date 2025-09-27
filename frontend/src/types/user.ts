/**
 * User status types
 */
export type UserStatus = 'online' | 'offline' | 'away' | 'busy';

/**
 * User role types
 */
export type UserRole = 'user' | 'admin' | 'moderator';

/**
 * Base user interface
 */
export interface User {
  id: string;
  username: string;
  email: string;
  first_name?: string;
  last_name?: string;
  avatar_url?: string;
  status: UserStatus;
  role: UserRole;
  isEmailVerified: boolean;
  createdAt: string;
  updatedAt: string;
  lastSeen?: string;
}

/**
 * User profile interface
 */
export interface UserProfile extends User {
  bio?: string;
  phoneNumber?: string;
  dateOfBirth?: string;
  location?: string;
  website?: string;
  preferences: UserPreferences;
}

/**
 * User preferences interface
 */
export interface UserPreferences {
  theme: 'light' | 'dark' | 'system';
  language: string;
  notifications: NotificationSettings;
  privacy: PrivacySettings;
  appearance: AppearanceSettings;
}

/**
 * Notification settings interface
 */
export interface NotificationSettings {
  email: boolean;
  push: boolean;
  desktop: boolean;
  sound: boolean;
  messageNotifications: boolean;
  mentionNotifications: boolean;
  groupNotifications: boolean;
}

/**
 * Privacy settings interface
 */
export interface PrivacySettings {
  showOnlineStatus: boolean;
  showLastSeen: boolean;
  allowDirectMessages: boolean;
  allowGroupInvites: boolean;
  showReadReceipts: boolean;
  showTypingIndicator: boolean;
}

/**
 * Appearance settings interface
 */
export interface AppearanceSettings {
  fontSize: 'small' | 'medium' | 'large';
  compactMode: boolean;
  showTimestamps: boolean;
  showAvatars: boolean;
  messageDensity: 'comfortable' | 'compact';
}

/**
 * User status data interface
 */
export interface UserStatusData {
  userId: string;
  status: UserStatus;
  lastSeen: string;
  isOnline: boolean;
}

/**
 * User search result interface
 */
export interface UserSearchResult {
  id: string;
  username: string;
  email: string;
  first_name?: string;
  last_name?: string;
  avatar_url?: string;
  isOnline: boolean;
  lastSeen?: string;
}

/**
 * User contact interface
 */
export interface UserContact {
  id: string;
  userId: string;
  contactId: string;
  contact: User;
  nickname?: string;
  isBlocked: boolean;
  isFavorite: boolean;
  createdAt: string;
  updatedAt: string;
}

/**
 * User activity interface
 */
export interface UserActivity {
  userId: string;
  lastActive: string;
  currentSession?: {
    id: string;
    startedAt: string;
    deviceInfo?: string;
    ipAddress?: string;
  };
  totalMessages: number;
  totalChats: number;
  joinDate: string;
}
