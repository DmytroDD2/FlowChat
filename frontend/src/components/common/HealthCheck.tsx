import React, { useEffect, useState } from 'react';

interface HealthStatus {
  status: string;
  timestamp: number;
  version: string;
  uptime: number;
  checks?: {
    database?: {
      status: string;
      response_time?: string;
      error?: string;
    };
    cache?: {
      status: string;
      error?: string;
    };
    system?: {
      cpu_percent: number;
      memory_percent: number;
      disk_percent: number;
    };
  };
}

/**
 * Health check component for monitoring and diagnostics
 */
export const HealthCheck: React.FC = () => {
  const [healthStatus, setHealthStatus] = useState<HealthStatus | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const fetchHealthStatus = async () => {
      try {
        const response = await fetch('/api/health/detailed');
        if (!response.ok) {
          throw new Error(`HTTP error! status: ${response.status}`);
        }
        const data = await response.json();
        setHealthStatus(data);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Unknown error');
      } finally {
        setLoading(false);
      }
    };

    fetchHealthStatus();
  }, []);

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-100 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-32 w-32 border-b-2 border-blue-500 mx-auto"></div>
          <p className="mt-4 text-gray-600">Checking health status...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen bg-gray-100 flex items-center justify-center">
        <div className="text-center">
          <div className="text-red-500 text-6xl mb-4">⚠️</div>
          <h1 className="text-2xl font-bold text-red-600 mb-2">Health Check Failed</h1>
          <p className="text-gray-600">{error}</p>
        </div>
      </div>
    );
  }

  const getStatusColor = (status: string) => {
    switch (status.toLowerCase()) {
      case 'healthy':
        return 'text-green-600 bg-green-100';
      case 'degraded':
        return 'text-yellow-600 bg-yellow-100';
      case 'unhealthy':
        return 'text-red-600 bg-red-100';
      default:
        return 'text-gray-600 bg-gray-100';
    }
  };

  const formatUptime = (seconds: number) => {
    const days = Math.floor(seconds / 86400);
    const hours = Math.floor((seconds % 86400) / 3600);
    const minutes = Math.floor((seconds % 3600) / 60);
    return `${days}d ${hours}h ${minutes}m`;
  };

  return (
    <div className="min-h-screen bg-gray-100 py-8">
      <div className="max-w-4xl mx-auto px-4">
        <div className="bg-white rounded-lg shadow-lg p-6">
          <div className="flex items-center justify-between mb-6">
            <h1 className="text-3xl font-bold text-gray-800">FlowChat Health Status</h1>
            <div className={`px-4 py-2 rounded-full text-sm font-medium ${getStatusColor(healthStatus?.status || 'unknown')}`}>
              {healthStatus?.status?.toUpperCase() || 'UNKNOWN'}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-6">
            <div className="bg-gray-50 rounded-lg p-4">
              <h3 className="text-lg font-semibold text-gray-700 mb-2">Application Info</h3>
              <div className="space-y-2">
                <div className="flex justify-between">
                  <span className="text-gray-600">Version:</span>
                  <span className="font-mono text-sm">{healthStatus?.version || 'N/A'}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-600">Uptime:</span>
                  <span className="font-mono text-sm">{formatUptime(healthStatus?.uptime || 0)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-600">Last Check:</span>
                  <span className="font-mono text-sm">
                    {healthStatus?.timestamp ? new Date(healthStatus.timestamp * 1000).toLocaleString() : 'N/A'}
                  </span>
                </div>
              </div>
            </div>

            {healthStatus?.checks?.system && (
              <div className="bg-gray-50 rounded-lg p-4">
                <h3 className="text-lg font-semibold text-gray-700 mb-2">System Resources</h3>
                <div className="space-y-2">
                  <div className="flex justify-between">
                    <span className="text-gray-600">CPU Usage:</span>
                    <span className="font-mono text-sm">{healthStatus.checks.system.cpu_percent.toFixed(1)}%</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-600">Memory Usage:</span>
                    <span className="font-mono text-sm">{healthStatus.checks.system.memory_percent.toFixed(1)}%</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-600">Disk Usage:</span>
                    <span className="font-mono text-sm">{healthStatus.checks.system.disk_percent.toFixed(1)}%</span>
                  </div>
                </div>
              </div>
            )}
          </div>

          <div className="space-y-4">
            <h3 className="text-lg font-semibold text-gray-700">Service Status</h3>
            
            {healthStatus?.checks?.database && (
              <div className="bg-gray-50 rounded-lg p-4">
                <div className="flex items-center justify-between">
                  <div>
                    <h4 className="font-medium text-gray-800">Database</h4>
                    <p className="text-sm text-gray-600">
                      {healthStatus.checks.database.response_time || 'Connection check'}
                    </p>
                  </div>
                  <div className={`px-3 py-1 rounded-full text-sm font-medium ${getStatusColor(healthStatus.checks.database.status)}`}>
                    {healthStatus.checks.database.status.toUpperCase()}
                  </div>
                </div>
                {healthStatus.checks.database.error && (
                  <p className="text-sm text-red-600 mt-2">{healthStatus.checks.database.error}</p>
                )}
              </div>
            )}

            {healthStatus?.checks?.cache && (
              <div className="bg-gray-50 rounded-lg p-4">
                <div className="flex items-center justify-between">
                  <div>
                    <h4 className="font-medium text-gray-800">Cache (Redis)</h4>
                    <p className="text-sm text-gray-600">In-memory data store</p>
                  </div>
                  <div className={`px-3 py-1 rounded-full text-sm font-medium ${getStatusColor(healthStatus.checks.cache.status)}`}>
                    {healthStatus.checks.cache.status.toUpperCase()}
                  </div>
                </div>
                {healthStatus.checks.cache.error && (
                  <p className="text-sm text-red-600 mt-2">{healthStatus.checks.cache.error}</p>
                )}
              </div>
            )}
          </div>

          <div className="mt-6 text-center">
            <button
              onClick={() => window.location.reload()}
              className="bg-blue-500 hover:bg-blue-600 text-white px-6 py-2 rounded-lg transition-colors"
            >
              Refresh Status
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
