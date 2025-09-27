import React from 'react';
import { cn } from '../../utils/cn';

/**
 * Loading size types
 */
export type LoadingSize = 'sm' | 'md' | 'lg' | 'xl';

/**
 * Loading variant types
 */
export type LoadingVariant = 'spinner' | 'dots' | 'pulse' | 'skeleton';

/**
 * Spinner props interface
 */
export interface SpinnerProps {
  size?: LoadingSize;
  className?: string;
}

/**
 * Dots loading props interface
 */
export interface DotsLoadingProps {
  size?: LoadingSize;
  className?: string;
}

/**
 * Pulse loading props interface
 */
export interface PulseLoadingProps {
  size?: LoadingSize;
  className?: string;
}

/**
 * Skeleton loading props interface
 */
export interface SkeletonLoadingProps {
  lines?: number;
  className?: string;
}

/**
 * Loading component props interface
 */
export interface LoadingProps {
  variant?: LoadingVariant;
  size?: LoadingSize;
  className?: string;
  text?: string;
  fullScreen?: boolean;
}

/**
 * Spinner component
 */
export const Spinner: React.FC<SpinnerProps> = ({ size = 'md', className }) => {
  const sizeClasses = {
    sm: 'h-4 w-4',
    md: 'h-6 w-6',
    lg: 'h-8 w-8',
    xl: 'h-12 w-12',
  };

  return (
    <div
      className={cn(
        'animate-spin rounded-full border-2 border-current border-t-transparent',
        sizeClasses[size],
        className,
      )}
    />
  );
};

/**
 * Dots loading component
 */
export const DotsLoading: React.FC<DotsLoadingProps> = ({ size = 'md', className }) => {
  const sizeClasses = {
    sm: 'h-1 w-1',
    md: 'h-2 w-2',
    lg: 'h-3 w-3',
    xl: 'h-4 w-4',
  };

  return (
    <div className={cn('flex space-x-1', className)}>
      {[0, 1, 2].map((index) => (
        <div
          key={index}
          className={cn(
            'rounded-full bg-current animate-pulse',
            sizeClasses[size],
          )}
          style={{
            animationDelay: `${index * 0.2}s`,
            animationDuration: '1s',
          }}
        />
      ))}
    </div>
  );
};

/**
 * Pulse loading component
 */
export const PulseLoading: React.FC<PulseLoadingProps> = ({ size = 'md', className }) => {
  const sizeClasses = {
    sm: 'h-4 w-4',
    md: 'h-6 w-6',
    lg: 'h-8 w-8',
    xl: 'h-12 w-12',
  };

  return (
    <div
      className={cn(
        'rounded-full bg-current animate-pulse',
        sizeClasses[size],
        className,
      )}
    />
  );
};

/**
 * Skeleton loading component
 */
export const SkeletonLoading: React.FC<SkeletonLoadingProps> = ({ 
  lines = 3, 
  className 
}) => {
  return (
    <div className={cn('space-y-2', className)}>
      {Array.from({ length: lines }).map((_, index) => (
        <div
          key={index}
          className={cn(
            'h-4 bg-secondary-200 rounded animate-pulse',
            index === lines - 1 ? 'w-3/4' : 'w-full',
          )}
        />
      ))}
    </div>
  );
};

/**
 * Main Loading component
 */
export const Loading: React.FC<LoadingProps> = ({
  variant = 'spinner',
  size = 'md',
  className,
  text,
  fullScreen = false,
}) => {
  const content = (
    <div className={cn('flex flex-col items-center justify-center space-y-2', className)}>
      {variant === 'spinner' && <Spinner size={size} />}
      {variant === 'dots' && <DotsLoading size={size} />}
      {variant === 'pulse' && <PulseLoading size={size} />}
      {variant === 'skeleton' && <SkeletonLoading lines={3} />}
      {text && (
        <p className="text-sm text-secondary-600 animate-pulse">{text}</p>
      )}
    </div>
  );

  if (fullScreen) {
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-white/80 backdrop-blur-sm">
        {content}
      </div>
    );
  }

  return content;
};

/**
 * Loading overlay component
 */
export interface LoadingOverlayProps {
  isLoading: boolean;
  children: React.ReactNode;
  text?: string;
  className?: string;
}

export const LoadingOverlay: React.FC<LoadingOverlayProps> = ({
  isLoading,
  children,
  text,
  className,
}) => {
  return (
    <div className={cn('relative', className)}>
      {children}
      {isLoading && (
        <div className="absolute inset-0 z-10 flex items-center justify-center bg-white/80 backdrop-blur-sm">
          <Loading text={text} />
        </div>
      )}
    </div>
  );
};
