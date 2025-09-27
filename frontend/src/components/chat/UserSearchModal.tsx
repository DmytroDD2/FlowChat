import React, { useState, useEffect, useCallback } from 'react';
import { UserService, type UserSearchResult } from '../../services/userService';
import { Avatar } from '../common/Avatar';

interface UserSearchModalProps {
  isOpen: boolean;
  onClose: () => void;
  onUserSelect: (user: UserSearchResult) => void;
  currentUserId?: string;
}

export const UserSearchModal: React.FC<UserSearchModalProps> = ({
  isOpen,
  onClose,
  onUserSelect,
  currentUserId
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [users, setUsers] = useState<UserSearchResult[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Search users when query changes
  const searchUsers = useCallback(async (query: string) => {
    if (!query.trim()) {
      setUsers([]);
      return;
    }

    setIsLoading(true);
    setError(null);

    try {
      const response = await UserService.searchUsers(query, 1, 20);
      
      // Check if response has data (backend returns data directly, not wrapped in success/data)
      if (response && (response.data || response.items)) {
        const userData = response.data || response;
        // Filter out current user
        const filteredUsers = userData.items.filter(user => user.id !== currentUserId);
        setUsers(filteredUsers);
      } else {
        setError('Failed to search users');
        setUsers([]);
      }
    } catch (err) {
      console.error('Error searching users:', err);
      setError('Error searching users');
      setUsers([]);
    } finally {
      setIsLoading(false);
    }
  }, [currentUserId]);

  // Debounce search
  useEffect(() => {
    const timeoutId = setTimeout(() => {
      searchUsers(searchQuery);
    }, 300);

    return () => clearTimeout(timeoutId);
  }, [searchQuery, searchUsers]);

  // Handle user selection
  const handleUserSelect = (user: UserSearchResult) => {
    onUserSelect(user);
    onClose();
  };

  // Handle modal close
  const handleClose = () => {
    setSearchQuery('');
    setUsers([]);
    setError(null);
    onClose();
  };

  // Handle escape key
  useEffect(() => {
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isOpen) {
        handleClose();
      }
    };

    if (isOpen) {
      document.addEventListener('keydown', handleEscape);
      return () => document.removeEventListener('keydown', handleEscape);
    }
  }, [isOpen]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 flex items-center justify-center z-50">
      <div className="bg-white rounded-lg shadow-xl w-full max-w-md mx-4 max-h-[80vh] flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between p-4 border-b border-gray-200">
          <h2 className="text-lg font-semibold text-gray-900">Start New Chat</h2>
          <button
            onClick={handleClose}
            className="text-gray-400 hover:text-gray-600 transition-colors"
          >
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        {/* Search Input */}
        <div className="p-4 border-b border-gray-200">
          <div className="relative">
            <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
              <svg className="h-4 w-4 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
              </svg>
            </div>
            <input
              type="text"
              placeholder="Search users by name or username..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              autoFocus
            />
          </div>
        </div>

        {/* Results */}
        <div className="flex-1 overflow-y-auto">
          {isLoading && (
            <div className="p-4 text-center">
              <div className="text-gray-500">Searching...</div>
            </div>
          )}

          {error && (
            <div className="p-4 text-center">
              <div className="text-red-500">{error}</div>
            </div>
          )}

          {!isLoading && !error && searchQuery.trim() && users.length === 0 && (
            <div className="p-4 text-center">
              <div className="text-gray-500">No users found</div>
            </div>
          )}

          {!isLoading && !error && !searchQuery.trim() && (
            <div className="p-4 text-center">
              <div className="text-gray-500">Type to search for users</div>
            </div>
          )}

          {users.length > 0 && (
            <div className="p-2">
              {users.map((user) => (
                <button
                  key={user.id}
                  onClick={() => handleUserSelect(user)}
                  className="w-full flex items-center space-x-3 p-3 rounded-lg hover:bg-gray-100 transition-colors text-left"
                >
                  <Avatar
                    src={user.avatar_url}
                    name={user.username}
                    size="md"
                    variant="circle"
                    showStatus={true}
                    status={user.is_online ? 'online' : 'offline'}
                  />
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between">
                      <h4 className="text-sm font-medium text-gray-900 truncate">
                        {user.first_name && user.last_name 
                          ? `${user.first_name} ${user.last_name}`
                          : user.username
                        }
                      </h4>
                      {user.is_online && (
                        <div className="w-2 h-2 bg-green-500 rounded-full flex-shrink-0"></div>
                      )}
                    </div>
                    <p className="text-xs text-gray-500 truncate">@{user.username}</p>
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
