/**
 * Utility functions for handling file URLs
 */

/**
 * Get the base URL for static file serving
 */
const getStaticBaseUrl = (): string => {
  const apiBaseUrl = import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000/api';
  // Convert API URL to static file URL by removing /api and adding /uploads
  return apiBaseUrl.replace('/api', '');
};

/**
 * Convert a file path to a full URL for static file serving
 * @param filePath - The file path (e.g., "uploads/image/file.png")
 * @returns Full URL for the file
 */
export const getFileUrl = (filePath: string): string => {
  if (!filePath) {
    return '';
  }

  // If the path already starts with http, return as is
  if (filePath.startsWith('http')) {
    return filePath;
  }

  // If the path starts with /api/files/static/, construct the full URL
  if (filePath.startsWith('/api/files/static/')) {
    const baseUrl = import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000/api';
    const serverBaseUrl = baseUrl.replace('/api', '');
    // URL encode the file path to handle spaces and special characters
    const encodedPath = filePath.split('/').map(segment => encodeURIComponent(segment)).join('/');
    return `${serverBaseUrl}${encodedPath}`;
  }

  // If the path starts with uploads/, use static file serving
  if (filePath.startsWith('uploads/')) {
    // URL encode the file path to handle spaces and special characters
    const encodedPath = filePath.split('/').map(segment => encodeURIComponent(segment)).join('/');
    return `${getStaticBaseUrl()}/${encodedPath}`;
  }

  // If the path doesn't start with uploads/, assume it's a relative path and prepend uploads/
  const encodedPath = filePath.split('/').map(segment => encodeURIComponent(segment)).join('/');
  return `${getStaticBaseUrl()}/uploads/${encodedPath}`;
};

/**
 * Get avatar URL for user avatars
 * @param avatarPath - The avatar path from user data
 * @returns Full URL for the avatar image
 */
export const getAvatarUrl = (avatarPath?: string | null): string => {
  if (!avatarPath) {
    return '';
  }
  
  return getFileUrl(avatarPath);
};

/**
 * Check if a file path is an image
 * @param filePath - The file path
 * @returns True if the file is an image
 */
export const isImageFile = (filePath: string): boolean => {
  if (!filePath) {
    return false;
  }
  
  const imageExtensions = ['.jpg', '.jpeg', '.png', '.gif', '.webp', '.svg', '.bmp'];
  const lowerPath = filePath.toLowerCase();
  return imageExtensions.some(ext => lowerPath.endsWith(ext));
};

/**
 * Get thumbnail URL for a file
 * @param filePath - The file path
 * @returns Full URL for the thumbnail
 */
export const getThumbnailUrl = (filePath: string): string => {
  if (!filePath) {
    return '';
  }
  
  // For now, return the same URL as the file
  // In a real implementation, you might have a separate thumbnail endpoint
  return getFileUrl(filePath);
};

