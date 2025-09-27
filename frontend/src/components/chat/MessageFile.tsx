import React, { useState, useEffect } from 'react';
import { apiClient } from '../../services/apiClient';

interface MessageFileProps {
  fileUrl: string;
  fileName: string;
  fileSize: number;
  mimeType: string;
  messageType: string;
}

export const MessageFile: React.FC<MessageFileProps> = ({
  fileUrl,
  fileName,
  fileSize,
  mimeType,
  messageType
}) => {
  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [audioRetryCount, setAudioRetryCount] = useState<number>(0);
  const [useDirectUrl, setUseDirectUrl] = useState<boolean>(false);

  // Normalize any variant of backend-provided file URL into a plain path like: image/foo.png
  const normalizeFilePath = (rawUrl: string): string => {
    let path = rawUrl.trim();

    // Early return for empty values
    if (!path) return path;

    // Known noisy prefixes → remove them progressively
    const stripPrefixes = [
      '/api/files/static/uploads/',
      '/api/files/staticuploads/',
      '/uploads/'
    ];

    for (const prefix of stripPrefixes) {
      if (path.startsWith(prefix)) {
        path = path.slice(prefix.length);
      }
    }

    // Handle duplicated uploads prefix like /uploads/uploads/...
    if (path.startsWith('uploads/')) {
      path = path.slice('uploads/'.length);
    }

    // Remove any leading slash left
    if (path.startsWith('/')) {
      path = path.slice(1);
    }

    return path;
  };

  // Build fully qualified URL to serve a file by path using static file serving
  const buildServeUrl = (rawUrl: string): string => {
    const baseUrl = (import.meta as any).env?.VITE_API_BASE_URL || 'http://localhost:8000/api';
    const serverBaseUrl = baseUrl.replace('/api', '');
    const normalized = normalizeFilePath(rawUrl);
    return `${serverBaseUrl}/uploads/${normalized}`;
  };

  const getAccessToken = (): string | null => {
    try {
      // Token is stored under 'accessToken' per apiClient tokenService
      return localStorage.getItem('accessToken');
    } catch {
      return null;
    }
  };

  useEffect(() => {
    const loadFile = async () => {
      try {
        setLoading(true);
        
        // Debug logging
        console.log('📁 MessageFile - Loading file:', {
          fileUrl,
          fileName,
          mimeType,
          messageType
        });
        
        if (messageType === 'image' || mimeType.startsWith('image/') || mimeType.startsWith('video/') || mimeType.startsWith('audio/')) {
          const fullUrl = buildServeUrl(fileUrl);
          console.log('🖼️ MessageFile - Loading from URL:', fullUrl);
          
          // No authentication required for static file serving
          const response = await fetch(fullUrl);
          
          if (!response.ok) {
            throw new Error(`Failed to load file: ${response.status}`);
          }
          
          const blob = await response.blob();
          const url = URL.createObjectURL(blob);
          console.log('📁 MessageFile - Media loaded as blob URL:', url);
          setImageUrl(url);
        }
      } catch (err) {
        setError('Failed to load file');
        console.error('File load error:', err);
      } finally {
        setLoading(false);
      }
    };

    if (fileUrl) {
      loadFile();
    } else {
      setLoading(false);
    }

    // Cleanup
    return () => {
      if (imageUrl && imageUrl.startsWith('blob:')) {
        URL.revokeObjectURL(imageUrl);
      }
    };
  }, [fileUrl, fileName, messageType]);

  const handleDownload = async () => {
    try {
      const fullUrl = buildServeUrl(fileUrl);
      
      // No authentication required for static file serving
      const response = await fetch(fullUrl);
      
      if (!response.ok) {
        throw new Error(`Download failed: ${response.status}`);
      }
      
      const blob = await response.blob();
      const downloadUrl = URL.createObjectURL(blob);
      
      // Create download link
      const link = document.createElement('a');
      link.href = downloadUrl;
      link.download = fileName;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      
      // Clean up
      URL.revokeObjectURL(downloadUrl);
    } catch (err) {
      console.error('Download failed:', err);
    }
  };

  const formatFileSize = (bytes: number): string => {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center p-4 bg-gray-100 rounded-lg">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-500"></div>
        <span className="ml-2">Loading file...</span>
      </div>
    );
  }

  if (error) {
    return (
      <div className="p-4 bg-red-100 border border-red-300 rounded-lg">
        <p className="text-red-700">{error}</p>
        <button
          onClick={handleDownload}
          className="mt-2 px-3 py-1 bg-red-500 text-white rounded hover:bg-red-600"
        >
          Try Download
        </button>
      </div>
    );
  }

  return (
    <div className="max-w-sm">
      {(messageType === 'image' || mimeType.startsWith('image/')) && imageUrl ? (
        <div className="relative group">
          <img
            src={imageUrl}
            alt={fileName}
            className="max-w-full h-auto rounded-lg shadow-md cursor-pointer hover:opacity-90 transition-opacity"
            onClick={handleDownload}
            onError={() => {
              console.error('🖼️ Image failed to load:', imageUrl);
              setError('Failed to load image');
            }}
          />
          <div className="absolute bottom-2 right-2 bg-black bg-opacity-50 text-white px-2 py-1 rounded text-sm">
            {formatFileSize(fileSize)}
          </div>
          <div className="absolute top-2 right-2 opacity-0 group-hover:opacity-100 transition-opacity">
            <button
              onClick={handleDownload}
              className="bg-black bg-opacity-50 text-white p-2 rounded-full hover:bg-opacity-70"
              title="Download image"
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
              </svg>
            </button>
          </div>
        </div>
      ) : (messageType === 'video' || mimeType.startsWith('video/')) && imageUrl ? (
        <div className="relative group">
          <video
            src={imageUrl}
            controls
            className="max-w-full h-auto rounded-lg shadow-md"
            preload="metadata"
            onError={(e) => {
              console.error('🎥 Video failed to load:', {
                src: imageUrl,
                error: e,
                mimeType: mimeType,
                fileName: fileName
              });
              setError('Failed to load video');
            }}
            onLoadStart={() => {
              console.log('🎥 Video loading started:', imageUrl);
            }}
            onCanPlay={() => {
              console.log('🎥 Video can play:', imageUrl);
            }}
          />
          <div className="absolute bottom-2 right-2 bg-black bg-opacity-50 text-white px-2 py-1 rounded text-sm">
            {formatFileSize(fileSize)}
          </div>
          <div className="absolute top-2 right-2 opacity-0 group-hover:opacity-100 transition-opacity">
            <button
              onClick={handleDownload}
              className="bg-black bg-opacity-50 text-white p-2 rounded-full hover:bg-opacity-70"
              title="Download video"
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
              </svg>
            </button>
          </div>
        </div>
      ) : (messageType === 'audio' || mimeType.startsWith('audio/')) && imageUrl ? (
        <div className="p-4 bg-gradient-to-r from-blue-50 to-purple-50 rounded-lg border-2 border-dashed border-blue-300 shadow-sm">
          <div className="flex items-center space-x-3">
            <div className="flex-shrink-0">
              <div className="w-12 h-12 bg-blue-100 rounded-full flex items-center justify-center">
                <svg className="h-6 w-6 text-blue-600" fill="currentColor" viewBox="0 0 20 20">
                  <path fillRule="evenodd" d="M9.383 3.076A1 1 0 0110 4v12a1 1 0 01-1.617.793L4.617 13H2a1 1 0 01-1-1V8a1 1 0 011-1h2.617l3.766-3.793a1 1 0 011.617.793zM14.657 2.929a1 1 0 011.414 0A9.972 9.972 0 0119 10a9.972 9.972 0 01-2.929 7.071 1 1 0 01-1.414-1.414A7.971 7.971 0 0017 10c0-2.21-.894-4.208-2.343-5.657a1 1 0 010-1.414zm-2.829 2.828a1 1 0 011.415 0A5.983 5.983 0 0115 10a5.984 5.984 0 01-1.757 4.243 1 1 0 01-1.415-1.415A3.984 3.984 0 0013 10a3.983 3.983 0 00-1.172-2.828 1 1 0 010-1.415z" clipRule="evenodd" />
                </svg>
              </div>
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium text-gray-900 truncate">
                {fileName}
              </p>
              <p className="text-sm text-gray-500">
                {formatFileSize(fileSize)}
              </p>
              <audio
                key={`audio-${audioRetryCount}-${useDirectUrl}`}
                src={useDirectUrl ? buildServeUrl(fileUrl) : imageUrl}
                controls
                className="w-full mt-2"
                preload="metadata"
                type={audioRetryCount === 0 ? (mimeType === 'audio/x-m4a' ? 'audio/mp4' : mimeType) : 
                      audioRetryCount === 1 ? 'audio/mpeg' : mimeType}
                onError={(e) => {
                  console.error('🎵 Audio failed to load:', {
                    src: imageUrl,
                    error: e,
                    mimeType: mimeType,
                    fileName: fileName,
                    type: mimeType === 'audio/x-m4a' ? 'audio/mp4' : mimeType,
                    retryCount: audioRetryCount
                  });
                  
                  // Retry with different MIME type for M4A files
                  if (mimeType === 'audio/x-m4a' && audioRetryCount < 2) {
                    console.log('🔄 Retrying audio with different MIME type...');
                    setAudioRetryCount(prev => prev + 1);
                    // Force re-render by updating the key
                    return;
                  }
                  
                  // Final fallback: try direct URL instead of blob
                  if (!useDirectUrl) {
                    console.log('🔄 Trying direct URL as final fallback...');
                    setUseDirectUrl(true);
                    return;
                  }
                  
                  setError('Failed to load audio');
                }}
                onLoadStart={() => {
                  console.log('🎵 Audio loading started:', useDirectUrl ? buildServeUrl(fileUrl) : imageUrl);
                }}
                onCanPlay={() => {
                  console.log('🎵 Audio can play:', useDirectUrl ? buildServeUrl(fileUrl) : imageUrl);
                }}
              />
            </div>
            <button
              onClick={handleDownload}
              className="flex-shrink-0 px-3 py-1 bg-blue-500 text-white rounded hover:bg-blue-600 text-sm transition-colors"
            >
              Download
            </button>
          </div>
        </div>
      ) : (
        <div className="p-4 bg-gradient-to-r from-gray-50 to-gray-100 rounded-lg border-2 border-dashed border-gray-300 shadow-sm">
          <div className="flex items-center space-x-3">
            <div className="flex-shrink-0">
              <div className="w-12 h-12 bg-gray-100 rounded-full flex items-center justify-center">
                <svg className="h-6 w-6 text-gray-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                </svg>
              </div>
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium text-gray-900 truncate">
                {fileName}
              </p>
              <p className="text-sm text-gray-500">
                {formatFileSize(fileSize)}
              </p>
              <div className="mt-2 flex items-center space-x-2">
                <button
                  onClick={handleDownload}
                  className="flex items-center space-x-1 px-3 py-1 bg-blue-500 text-white rounded hover:bg-blue-600 text-sm transition-colors"
                >
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                  </svg>
                  <span>Download</span>
                </button>
                <button
                  onClick={() => window.open(buildServeUrl(fileUrl), '_blank')}
                  className="flex items-center space-x-1 px-3 py-1 bg-gray-500 text-white rounded hover:bg-gray-600 text-sm transition-colors"
                >
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" />
                  </svg>
                  <span>Open</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
