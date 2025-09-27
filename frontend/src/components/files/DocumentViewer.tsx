import React, { useState, useCallback } from 'react';
import { cn } from '../../utils/cn';

// Build fully qualified URL to serve a file by path using static file serving
const buildServeUrl = (rawUrl: string): string => {
  const baseUrl = (import.meta as any).env?.VITE_API_BASE_URL || 'http://localhost:8000/api';
  const serverBaseUrl = baseUrl.replace('/api', '');
  
  // Normalize the URL
  let path = rawUrl.trim();
  
  // Remove leading slash if present
  if (path.startsWith('/')) {
    path = path.slice(1);
  }
  
  // If it already starts with uploads/, use it as is
  if (path.startsWith('uploads/')) {
    return `${serverBaseUrl}/${path}`;
  }
  
  // Otherwise, prepend uploads/
  return `${serverBaseUrl}/uploads/${path}`;
};

interface DocumentViewerProps {
  src: string;
  fileName: string;
  fileType: string;
  className?: string;
  enableDownload?: boolean;
  enableFullscreen?: boolean;
  onDownload?: () => void;
  onClose?: () => void;
  isModal?: boolean;
}

export const DocumentViewer: React.FC<DocumentViewerProps> = ({
  src,
  fileName,
  fileType,
  className,
  enableDownload = true,
  enableFullscreen = true,
  onDownload,
  onClose,
  isModal = false
}) => {
  const [isLoading, setIsLoading] = useState(true);
  const [hasError, setHasError] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [pdfLoadError, setPdfLoadError] = useState(false);
  const [useEmbeddedViewer, setUseEmbeddedViewer] = useState(false);

  // Timeout to detect if PDF iframe is blocked by browser
  React.useEffect(() => {
    if (fileType.includes('pdf') && !pdfLoadError && !useEmbeddedViewer) {
      const timeout = setTimeout(() => {
        console.log('PDF iframe timeout - likely blocked by browser');
        setPdfLoadError(true);
      }, 3000); // 3 second timeout

      return () => clearTimeout(timeout);
    }
  }, [fileType, pdfLoadError, useEmbeddedViewer]);

  const handleLoad = useCallback(() => {
    setIsLoading(false);
    setHasError(false);
  }, []);

  const handleError = useCallback(() => {
    setIsLoading(false);
    setHasError(true);
    setPdfLoadError(true);
  }, []);

  const handleDownload = useCallback(() => {
    if (onDownload) {
      onDownload();
    } else {
      const link = document.createElement('a');
      link.href = buildServeUrl(src);
      link.download = fileName;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    }
  }, [src, fileName, onDownload]);

  const handleFullscreen = useCallback(() => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen();
      setIsFullscreen(true);
    } else {
      document.exitFullscreen();
      setIsFullscreen(false);
    }
  }, []);

  const handleKeyDown = useCallback((e: KeyboardEvent) => {
    if (!isModal) return;

    switch (e.key) {
      case 'Escape':
        onClose?.();
        break;
      case 'f':
      case 'F':
        handleFullscreen();
        break;
      case 'd':
      case 'D':
        handleDownload();
        break;
    }
  }, [isModal, onClose, handleFullscreen, handleDownload]);

  React.useEffect(() => {
    if (isModal) {
      document.addEventListener('keydown', handleKeyDown);
      return () => document.removeEventListener('keydown', handleKeyDown);
    }
  }, [isModal, handleKeyDown]);

  React.useEffect(() => {
    const handleFullscreenChange = () => {
      setIsFullscreen(!!document.fullscreenElement);
    };

    document.addEventListener('fullscreenchange', handleFullscreenChange);
    return () => document.removeEventListener('fullscreenchange', handleFullscreenChange);
  }, []);

  const getFileIcon = () => {
    if (fileType.includes('pdf')) {
      return (
        <svg className="w-16 h-16 text-red-600" fill="currentColor" viewBox="0 0 20 20">
          <path fillRule="evenodd" d="M4 4a2 2 0 012-2h4.586A2 2 0 0112 2.586L15.414 6A2 2 0 0116 7.414V16a2 2 0 01-2 2H6a2 2 0 01-2-2V4zm2 6a1 1 0 011-1h6a1 1 0 110 2H7a1 1 0 01-1-1zm1 3a1 1 0 100 2h6a1 1 0 100-2H7z" clipRule="evenodd" />
        </svg>
      );
    }
    
    if (fileType.includes('word') || fileType.includes('document')) {
      return (
        <svg className="w-16 h-16 text-blue-600" fill="currentColor" viewBox="0 0 20 20">
          <path fillRule="evenodd" d="M4 4a2 2 0 012-2h4.586A2 2 0 0112 2.586L15.414 6A2 2 0 0116 7.414V16a2 2 0 01-2 2H6a2 2 0 01-2-2V4zm2 6a1 1 0 011-1h6a1 1 0 110 2H7a1 1 0 01-1-1zm1 3a1 1 0 100 2h6a1 1 0 100-2H7z" clipRule="evenodd" />
        </svg>
      );
    }
    
    if (fileType.includes('excel') || fileType.includes('spreadsheet')) {
      return (
        <svg className="w-16 h-16 text-green-600" fill="currentColor" viewBox="0 0 20 20">
          <path fillRule="evenodd" d="M4 4a2 2 0 012-2h4.586A2 2 0 0112 2.586L15.414 6A2 2 0 0116 7.414V16a2 2 0 01-2 2H6a2 2 0 01-2-2V4zm2 6a1 1 0 011-1h6a1 1 0 110 2H7a1 1 0 01-1-1zm1 3a1 1 0 100 2h6a1 1 0 100-2H7z" clipRule="evenodd" />
        </svg>
      );
    }
    
    if (fileType.includes('powerpoint') || fileType.includes('presentation')) {
      return (
        <svg className="w-16 h-16 text-orange-600" fill="currentColor" viewBox="0 0 20 20">
          <path fillRule="evenodd" d="M4 4a2 2 0 012-2h4.586A2 2 0 0112 2.586L15.414 6A2 2 0 0116 7.414V16a2 2 0 01-2 2H6a2 2 0 01-2-2V4zm2 6a1 1 0 011-1h6a1 1 0 110 2H7a1 1 0 01-1-1zm1 3a1 1 0 100 2h6a1 1 0 100-2H7z" clipRule="evenodd" />
        </svg>
      );
    }
    
    if (fileType.includes('text')) {
      return (
        <svg className="w-16 h-16 text-gray-600" fill="currentColor" viewBox="0 0 20 20">
          <path fillRule="evenodd" d="M4 4a2 2 0 012-2h4.586A2 2 0 0112 2.586L15.414 6A2 2 0 0116 7.414V16a2 2 0 01-2 2H6a2 2 0 01-2-2V4zm2 6a1 1 0 011-1h6a1 1 0 110 2H7a1 1 0 01-1-1zm1 3a1 1 0 100 2h6a1 1 0 100-2H7z" clipRule="evenodd" />
        </svg>
      );
    }
    
    return (
      <svg className="w-16 h-16 text-gray-500" fill="currentColor" viewBox="0 0 20 20">
        <path fillRule="evenodd" d="M4 4a2 2 0 012-2h4.586A2 2 0 0112 2.586L15.414 6A2 2 0 0116 7.414V16a2 2 0 01-2 2H6a2 2 0 01-2-2V4zm2 6a1 1 0 011-1h6a1 1 0 110 2H7a1 1 0 01-1-1zm1 3a1 1 0 100 2h6a1 1 0 100-2H7z" clipRule="evenodd" />
      </svg>
    );
  };

  const canPreview = fileType.includes('pdf') || fileType.includes('text');

  if (hasError) {
    return (
      <div className={cn(
        'flex flex-col items-center justify-center bg-gray-100 rounded-lg p-8',
        isModal ? 'w-full h-full' : 'w-64 h-48',
        className
      )}>
        <div className="text-center text-gray-500">
          {getFileIcon()}
          <p className="text-sm mt-2">Failed to load document</p>
          <p className="text-xs text-gray-400 mt-1">{fileName}</p>
        </div>
      </div>
    );
  }

  return (
    <div className={cn(
      'relative bg-white rounded-lg border overflow-hidden',
      isModal ? 'w-full h-full' : 'w-64 h-48',
      className
    )}>
      {/* Loading State */}
      {isLoading && (
        <div className="absolute inset-0 flex items-center justify-center bg-gray-50">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-500"></div>
        </div>
      )}

      {/* Document Preview */}
      {canPreview ? (
        <div className="w-full h-full">
          {fileType.includes('pdf') ? (
            pdfLoadError || useEmbeddedViewer ? (
              <div className="flex flex-col items-center justify-center h-full p-8 bg-gray-50">
                <div className="text-center">
                  <svg className="w-16 h-16 text-red-600 mx-auto mb-4" fill="currentColor" viewBox="0 0 20 20">
                    <path fillRule="evenodd" d="M4 4a2 2 0 012-2h4.586A2 2 0 0112 2.586L15.414 6A2 2 0 0116 7.414V16a2 2 0 01-2 2H6a2 2 0 01-2-2V4zm2 6a1 1 0 011-1h6a1 1 0 110 2H7a1 1 0 01-1-1zm1 3a1 1 0 100 2h6a1 1 0 100-2H7z" clipRule="evenodd" />
                  </svg>
                  <h3 className="text-lg font-medium text-gray-900 mb-2">PDF Preview Not Available</h3>
                  <p className="text-sm text-gray-500 mb-4">Your browser blocked the PDF preview</p>
                  <div className="space-y-2">
                    <button
                      onClick={() => window.open(buildServeUrl(src), '_blank')}
                      className="w-full px-4 py-2 bg-blue-500 text-white rounded hover:bg-blue-600 transition-colors"
                    >
                      Open PDF in New Tab
                    </button>
                    <button
                      onClick={() => {
                        const googleViewerUrl = `https://docs.google.com/gview?url=${encodeURIComponent(buildServeUrl(src))}&embedded=true`;
                        window.open(googleViewerUrl, '_blank');
                      }}
                      className="w-full px-4 py-2 bg-green-500 text-white rounded hover:bg-green-600 transition-colors"
                    >
                      View with Google Docs
                    </button>
                    <button
                      onClick={handleDownload}
                      className="w-full px-4 py-2 bg-gray-500 text-white rounded hover:bg-gray-600 transition-colors"
                    >
                      Download PDF
                    </button>
                  </div>
                </div>
              </div>
            ) : (
              <iframe
                src={`${buildServeUrl(src)}#toolbar=1&navpanes=1&scrollbar=1&view=FitH`}
                onLoad={handleLoad}
                onError={() => {
                  console.log('PDF iframe blocked by browser, showing fallback options');
                  setPdfLoadError(true);
                }}
                className="w-full h-full border-0"
                title={fileName}
                sandbox="allow-same-origin allow-scripts allow-forms"
                loading="lazy"
              />
            )
          ) : (
            <iframe
              src={`data:text/plain;base64,${btoa('Loading...')}`}
              onLoad={handleLoad}
              onError={handleError}
              className="w-full h-full border-0"
              title={fileName}
            />
          )}
        </div>
      ) : (
        <div className="flex flex-col items-center justify-center h-full p-8">
          {getFileIcon()}
          <h3 className="text-lg font-medium text-gray-900 mt-4 text-center">
            {fileName}
          </h3>
          <p className="text-sm text-gray-500 mt-2 text-center">
            Preview not available for this file type
          </p>
          <p className="text-xs text-gray-400 mt-1 text-center">
            {fileType}
          </p>
        </div>
      )}

      {/* Controls */}
      <div className="absolute top-2 right-2 flex space-x-1">
        {fileType.includes('pdf') && (
          <>
            <button
              onClick={() => window.open(buildServeUrl(src), '_blank')}
              className="p-1.5 bg-black bg-opacity-50 text-white rounded hover:bg-opacity-75 transition-colors"
              title="Open in New Tab"
            >
              <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 20 20">
                <path fillRule="evenodd" d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" clipRule="evenodd" />
              </svg>
            </button>
            <button
              onClick={() => {
                const googleViewerUrl = `https://docs.google.com/gview?url=${encodeURIComponent(buildServeUrl(src))}&embedded=true`;
                window.open(googleViewerUrl, '_blank');
              }}
              className="p-1.5 bg-black bg-opacity-50 text-white rounded hover:bg-opacity-75 transition-colors"
              title="View with Google Docs"
            >
              <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 20 20">
                <path fillRule="evenodd" d="M3 4a1 1 0 011-1h4a1 1 0 010 2H6.414l2.293 2.293a1 1 0 11-1.414 1.414L5 6.414V8a1 1 0 01-2 0V4zm9 1a1 1 0 010-2h4a1 1 0 011 1v4a1 1 0 01-2 0V6.414l-2.293 2.293a1 1 0 11-1.414 1.414L13.586 5H12zm-9 7a1 1 0 012 0v1.586l2.293-2.293a1 1 0 111.414 1.414L6.414 15H8a1 1 0 010 2H4a1 1 0 01-1-1v-4zm13-1a1 1 0 011 1v4a1 1 0 01-1 1h-4a1 1 0 010-2h1.586l-2.293-2.293a1 1 0 111.414-1.414L15 13.586V12a1 1 0 011-1z" clipRule="evenodd" />
              </svg>
            </button>
          </>
        )}

        {enableFullscreen && (
          <button
            onClick={handleFullscreen}
            className="p-1.5 bg-black bg-opacity-50 text-white rounded hover:bg-opacity-75 transition-colors"
            title="Fullscreen"
          >
            <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 20 20">
              <path fillRule="evenodd" d="M3 4a1 1 0 011-1h4a1 1 0 010 2H6.414l2.293 2.293a1 1 0 11-1.414 1.414L5 6.414V8a1 1 0 01-2 0V4zm9 1a1 1 0 010-2h4a1 1 0 011 1v4a1 1 0 01-2 0V6.414l-2.293 2.293a1 1 0 11-1.414 1.414L13.586 5H12zm-9 7a1 1 0 012 0v1.586l2.293-2.293a1 1 0 111.414 1.414L6.414 15H8a1 1 0 010 2H4a1 1 0 01-1-1v-4zm13-1a1 1 0 011 1v4a1 1 0 01-1 1h-4a1 1 0 010-2h1.586l-2.293-2.293a1 1 0 111.414-1.414L15 13.586V12a1 1 0 011-1z" clipRule="evenodd" />
            </svg>
          </button>
        )}

        {enableDownload && (
          <button
            onClick={handleDownload}
            className="p-1.5 bg-black bg-opacity-50 text-white rounded hover:bg-opacity-75 transition-colors"
            title="Download"
          >
            <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 20 20">
              <path fillRule="evenodd" d="M3 17a1 1 0 011-1h12a1 1 0 110 2H4a1 1 0 01-1-1zm3.293-7.707a1 1 0 011.414 0L9 10.586V3a1 1 0 112 0v7.586l1.293-1.293a1 1 0 111.414 1.414l-3 3a1 1 0 01-1.414 0l-3-3a1 1 0 010-1.414z" clipRule="evenodd" />
            </svg>
          </button>
        )}

        {onClose && (
          <button
            onClick={onClose}
            className="p-1.5 bg-black bg-opacity-50 text-white rounded hover:bg-opacity-75 transition-colors"
            title="Close"
          >
            <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 20 20">
              <path fillRule="evenodd" d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z" clipRule="evenodd" />
            </svg>
          </button>
        )}
      </div>

      {/* Instructions */}
      {isModal && (
        <div className="absolute bottom-2 right-2 px-2 py-1 bg-black bg-opacity-50 text-white text-xs rounded">
          <div>ESC: Close | F: Fullscreen | D: Download</div>
        </div>
      )}
    </div>
  );
};
