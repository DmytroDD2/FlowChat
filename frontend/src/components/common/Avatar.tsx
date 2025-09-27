import React from 'react';
import { cn } from '../../utils/cn';
import { getAvatarUrl } from '../../utils/fileUrl';

/**
 * Avatar size types
 */
export type AvatarSize = 'xs' | 'sm' | 'md' | 'lg' | 'xl' | '2xl';

/**
 * Avatar variant types
 */
export type AvatarVariant = 'circle' | 'square' | 'rounded';

/**
 * Avatar props interface
 */
export interface AvatarProps {
  src?: string;
  alt?: string;
  name?: string;
  size?: AvatarSize;
  variant?: AvatarVariant;
  className?: string;
  fallback?: React.ReactNode;
  status?: 'online' | 'offline' | 'away' | 'busy';
  showStatus?: boolean;
  onClick?: () => void;
}

/**
 * Get initials from name
 */
function getInitials(name: string): string {
  if (!name || name.trim() === '') {
    return 'U';
  }
  return name
    .split(' ')
    .map((word) => word.charAt(0))
    .join('')
    .toUpperCase()
    .slice(0, 2);
}

/**
 * Get background color for initials
 */
function getBackgroundColor(name: string): string {
  const colors = [
    'bg-red-500',
    'bg-blue-500',
    'bg-green-500',
    'bg-yellow-500',
    'bg-purple-500',
    'bg-pink-500',
    'bg-indigo-500',
    'bg-teal-500',
  ];
  
  let hash = 0;
  for (let i = 0; i < name.length; i++) {
    hash = name.charCodeAt(i) + ((hash << 5) - hash);
  }
  
  return colors[Math.abs(hash) % colors.length];
}

/**
 * Status indicator component
 */
interface StatusIndicatorProps {
  status: 'online' | 'offline' | 'away' | 'busy';
  size: AvatarSize;
}

const StatusIndicator: React.FC<StatusIndicatorProps> = ({ status, size }) => {
  const statusColors = {
    online: 'bg-success-500',
    offline: 'bg-secondary-400',
    away: 'bg-warning-500',
    busy: 'bg-error-500',
  };

  const indicatorSizes = {
    xs: 'h-2 w-2',
    sm: 'h-2.5 w-2.5',
    md: 'h-3 w-3',
    lg: 'h-3.5 w-3.5',
    xl: 'h-4 w-4',
    '2xl': 'h-5 w-5',
  };

  return (
    <div
      className={cn(
        'absolute bottom-0 right-0 rounded-full border-2 border-white',
        statusColors[status],
        indicatorSizes[size],
      )}
    />
  );
};

/**
 * Avatar component for user profile pictures
 */
export const Avatar: React.FC<AvatarProps> = ({
  src,
  alt,
  name = 'User',
  size = 'md',
  variant = 'circle',
  className,
  fallback,
  status,
  showStatus = false,
  onClick,
}) => {
  const sizeClasses = {
    xs: 'h-6 w-6 text-xs',
    sm: 'h-8 w-8 text-sm',
    md: 'h-10 w-10 text-base',
    lg: 'h-12 w-12 text-lg',
    xl: 'h-16 w-16 text-xl',
    '2xl': 'h-20 w-20 text-2xl',
  };

  const variantClasses = {
    circle: 'rounded-full',
    square: 'rounded-none',
    rounded: 'rounded-lg',
  };

  const initials = getInitials(name);
  const backgroundColor = getBackgroundColor(name);

  return (
    <div
      className={cn(
        'relative inline-flex items-center justify-center overflow-hidden bg-secondary-100 text-secondary-600',
        sizeClasses[size],
        variantClasses[variant],
        onClick && 'cursor-pointer hover:opacity-80 transition-opacity',
        className,
      )}
      onClick={onClick}
      role={onClick ? 'button' : 'img'}
      tabIndex={onClick ? 0 : undefined}
      aria-label={alt || name}
    >
      {src ? (
        <img
          src={getAvatarUrl(src)}
          alt={alt || name}
          className="h-full w-full object-cover"
          onError={(e) => {
            // Fallback to initials if image fails to load
            const target = e.target as HTMLImageElement;
            target.style.display = 'none';
            const parent = target.parentElement;
            if (parent) {
              parent.innerHTML = `
                <div class="flex h-full w-full items-center justify-center ${backgroundColor} text-white font-medium">
                  ${initials}
                </div>
              `;
            }
          }}
        />
      ) : fallback ? (
        fallback
      ) : (
        <div
          className={cn(
            'flex h-full w-full items-center justify-center font-medium text-white',
            backgroundColor,
          )}
        >
          {initials}
        </div>
      )}
      
      {showStatus && status && (
        <StatusIndicator status={status} size={size} />
      )}
    </div>
  );
};

/**
 * Avatar group component for displaying multiple avatars
 */
export interface AvatarGroupProps {
  avatars: Array<{
    src?: string;
    name: string;
    alt?: string;
  }>;
  max?: number;
  size?: AvatarSize;
  variant?: AvatarVariant;
  className?: string;
  spacing?: 'tight' | 'normal' | 'loose';
}

export const AvatarGroup: React.FC<AvatarGroupProps> = ({
  avatars,
  max = 3,
  size = 'md',
  variant = 'circle',
  className,
  spacing = 'normal',
}) => {
  const spacingClasses = {
    tight: '-space-x-1',
    normal: '-space-x-2',
    loose: '-space-x-3',
  };

  const visibleAvatars = avatars.slice(0, max);
  const remainingCount = avatars.length - max;

  return (
    <div className={cn('flex', spacingClasses[spacing], className)}>
      {visibleAvatars.map((avatar, index) => (
        <Avatar
          key={index}
          src={avatar.src}
          name={avatar.name}
          alt={avatar.alt}
          size={size}
          variant={variant}
          className="border-2 border-white"
        />
      ))}
      
      {remainingCount > 0 && (
        <div
          className={cn(
            'flex items-center justify-center rounded-full bg-secondary-200 text-secondary-600 border-2 border-white',
            size === 'xs' && 'h-6 w-6 text-xs',
            size === 'sm' && 'h-8 w-8 text-sm',
            size === 'md' && 'h-10 w-10 text-base',
            size === 'lg' && 'h-12 w-12 text-lg',
            size === 'xl' && 'h-16 w-16 text-xl',
            size === '2xl' && 'h-20 w-20 text-2xl',
          )}
        >
          +{remainingCount}
        </div>
      )}
    </div>
  );
};
