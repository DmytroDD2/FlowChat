import { apiClient } from './apiClient';
import type { User } from '../types/user';
import type { ApiResponse, PaginatedResponse } from '../types/api';

export interface UserSearchResult {
  id: string;
  username: string;
  email: string;
  first_name?: string;
  last_name?: string;
  avatar_url?: string;
  is_online: boolean;
  last_seen?: string;
}

/**
 * User service for user-related operations
 */
export class UserService {
  /**
   * Search for users by username, email, or name
   */
  static async searchUsers(
    query: string,
    page: number = 1,
    size: number = 10
  ): Promise<ApiResponse<PaginatedResponse<UserSearchResult>>> {
    try {
      const url = `/users/search?query=${encodeURIComponent(query)}&page=${page}&size=${size}`;
      const response = await apiClient.get<ApiResponse<PaginatedResponse<UserSearchResult>>>(url);
      return response.data;
    } catch (error) {
      console.error('Error searching users:', error);
      throw error;
    }
  }

  /**
   * Get user by ID
   */
  static async getUserById(userId: string): Promise<ApiResponse<UserSearchResult>> {
    try {
      const response = await apiClient.get<ApiResponse<UserSearchResult>>(`/users/${userId}`);
      return response.data;
    } catch (error) {
      console.error('❌ UserService.getUserById: Error getting user:', error);
      throw error;
    }
  }

  /**
   * Get user by username
   */
  static async getUserByUsername(username: string): Promise<ApiResponse<UserSearchResult>> {
    try {
      const response = await apiClient.get<ApiResponse<UserSearchResult>>(`/users/username/${encodeURIComponent(username)}`);
      return response.data;
    } catch (error) {
      console.error('❌ UserService.getUserByUsername: Error getting user by username:', error);
      throw error;
    }
  }
}
