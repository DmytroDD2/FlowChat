import React, { Suspense } from 'react';
import { ErrorBoundary } from './ErrorBoundary';
import { Loading } from './Loading';

interface LazyWrapperProps {
  children: React.ReactNode;
  fallback?: React.ReactNode;
  errorFallback?: React.ReactNode;
  componentName?: string;
}

export const LazyWrapper: React.FC<LazyWrapperProps> = ({
  children,
  fallback,
  errorFallback,
  componentName = 'Component'
}) => {
  const defaultFallback = fallback || (
    <div className="flex items-center justify-center p-8">
      <Loading size="md" message={`Loading ${componentName}...`} />
    </div>
  );

  const defaultErrorFallback = errorFallback || (
    <div className="p-4 bg-red-50 border border-red-200 rounded-lg">
      <div className="flex items-center text-red-600">
        <span className="text-sm">
          Failed to load {componentName}
        </span>
      </div>
    </div>
  );

  return (
    <ErrorBoundary fallback={defaultErrorFallback}>
      <Suspense fallback={defaultFallback}>
        {children}
      </Suspense>
    </ErrorBoundary>
  );
};

// Higher-order component for lazy loading
export const withLazyLoading = <P extends object>(
  LazyComponent: React.LazyExoticComponent<React.ComponentType<P>>,
  componentName?: string,
  fallback?: React.ReactNode,
  errorFallback?: React.ReactNode
) => {
  const WrappedComponent = (props: P) => (
    <LazyWrapper
      fallback={fallback}
      errorFallback={errorFallback}
      componentName={componentName}
    >
      <LazyComponent {...props} />
    </LazyWrapper>
  );

  WrappedComponent.displayName = `withLazyLoading(${componentName || 'Component'})`;
  
  return WrappedComponent;
};
