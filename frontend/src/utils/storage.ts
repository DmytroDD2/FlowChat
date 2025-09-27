/**
 * Local storage and session storage utilities with error handling
 */

/**
 * Storage error class
 */
export class StorageError extends Error {
  constructor(message: string, public readonly key: string) {
    super(message);
    this.name = 'StorageError';
  }
}

/**
 * Safe storage operations with error handling
 */
export class SafeStorage {
  private storage: Storage;

  constructor(storage: Storage) {
    this.storage = storage;
  }

  /**
   * Get item from storage
   * @param key - Storage key
   * @returns Item value or null if not found
   */
  getItem(key: string): string | null {
    try {
      return this.storage.getItem(key);
    } catch (error) {
      console.warn(`Failed to get item from storage: ${key}`, error);
      return null;
    }
  }

  /**
   * Set item in storage
   * @param key - Storage key
   * @param value - Value to store
   * @throws StorageError if storage fails
   */
  setItem(key: string, value: string): void {
    try {
      this.storage.setItem(key, value);
    } catch (error) {
      throw new StorageError(
        `Failed to set item in storage: ${error}`,
        key,
      );
    }
  }

  /**
   * Remove item from storage
   * @param key - Storage key
   */
  removeItem(key: string): void {
    try {
      this.storage.removeItem(key);
    } catch (error) {
      console.warn(`Failed to remove item from storage: ${key}`, error);
    }
  }

  /**
   * Clear all items from storage
   */
  clear(): void {
    try {
      this.storage.clear();
    } catch (error) {
      console.warn('Failed to clear storage', error);
    }
  }

  /**
   * Get storage length
   * @returns Number of items in storage
   */
  get length(): number {
    try {
      return this.storage.length;
    } catch (error) {
      console.warn('Failed to get storage length', error);
      return 0;
    }
  }
}

// Create safe storage instances
export const localStorage = new SafeStorage(window.localStorage);
export const sessionStorage = new SafeStorage(window.sessionStorage);

/**
 * JSON storage utilities with type safety
 */
export class JsonStorage<T> {
  private storage: SafeStorage;
  private key: string;

  constructor(storage: SafeStorage, key: string) {
    this.storage = storage;
    this.key = key;
  }

  /**
   * Get JSON item from storage
   * @param defaultValue - Default value if item not found
   * @returns Parsed JSON object or default value
   */
  get(defaultValue: T): T {
    const item = this.storage.getItem(this.key);
    if (item === null) {
      return defaultValue;
    }

    try {
      return JSON.parse(item) as T;
    } catch (error) {
      console.warn(`Failed to parse JSON from storage: ${this.key}`, error);
      return defaultValue;
    }
  }

  /**
   * Set JSON item in storage
   * @param value - Value to store
   * @throws StorageError if storage fails
   */
  set(value: T): void {
    try {
      const jsonString = JSON.stringify(value);
      this.storage.setItem(this.key, jsonString);
    } catch (error) {
      throw new StorageError(
        `Failed to stringify and store JSON: ${error}`,
        this.key,
      );
    }
  }

  /**
   * Remove JSON item from storage
   */
  remove(): void {
    this.storage.removeItem(this.key);
  }
}

/**
 * Common storage keys
 */
export const STORAGE_KEYS = {
  AUTH_TOKEN: 'auth_token',
  REFRESH_TOKEN: 'refresh_token',
  USER_PREFERENCES: 'user_preferences',
  THEME: 'theme',
  LANGUAGE: 'language',
  MESSAGE_DRAFTS: 'message_drafts',
  RECENT_CHATS: 'recent_chats',
} as const;

/**
 * Get auth token from storage
 * @returns Auth token or null
 */
export function getAuthToken(): string | null {
  return localStorage.getItem(STORAGE_KEYS.AUTH_TOKEN);
}

/**
 * Set auth token in storage
 * @param token - Auth token
 */
export function setAuthToken(token: string): void {
  localStorage.setItem(STORAGE_KEYS.AUTH_TOKEN, token);
}

/**
 * Remove auth token from storage
 */
export function removeAuthToken(): void {
  localStorage.removeItem(STORAGE_KEYS.AUTH_TOKEN);
}

/**
 * Get refresh token from storage
 * @returns Refresh token or null
 */
export function getRefreshToken(): string | null {
  return localStorage.getItem(STORAGE_KEYS.REFRESH_TOKEN);
}

/**
 * Set refresh token in storage
 * @param token - Refresh token
 */
export function setRefreshToken(token: string): void {
  localStorage.setItem(STORAGE_KEYS.REFRESH_TOKEN, token);
}

/**
 * Remove refresh token from storage
 */
export function removeRefreshToken(): void {
  localStorage.removeItem(STORAGE_KEYS.REFRESH_TOKEN);
}

/**
 * Clear all auth data from storage
 */
export function clearAuthData(): void {
  removeAuthToken();
  removeRefreshToken();
}

/**
 * Check if storage is available
 * @returns True if storage is available
 */
export function isStorageAvailable(): boolean {
  try {
    const testKey = '__storage_test__';
    localStorage.setItem(testKey, 'test');
    localStorage.removeItem(testKey);
    return true;
  } catch {
    return false;
  }
}
