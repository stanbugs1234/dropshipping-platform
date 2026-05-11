import { useQuery, useMutation } from '@tanstack/react-query';
import { Play, RefreshCw, Server, Clock, CheckCircle } from 'lucide-react';
import toast from 'react-hot-toast';
import { settingsApi } from '../services/api';

const JOBS = [
  { id: 'priceMonitor', label: 'Price Monitor', description: 'Checks and updates product prices from all suppliers', icon: '💰' },
  { id: 'inventorySync', label: 'Inventory Sync', description: 'Syncs stock levels and auto-lists/delists products', icon: '📦' },
  { id: 'orderProcessor', label: 'Order Processor', description: 'Auto-fulfills pending orders and updates tracking', icon: '🚀' },
];

export default function Settings() {
  const { data: system, isLoading, refetch } = useQuery({
    queryKey: ['system'],
    queryFn: () => settingsApi.system().then((r) => r.data),
    refetchInterval: 30_000,
  });

  const runJob = useMutation({
    mutationFn: (job: string) => settingsApi.runJob(job),
    onSuccess: (_, job) => { toast.success(`${job} completed`); refetch(); },
    onError: () => toast.error('Job failed'),
  });

  return (
    <div className="flex flex-col">
      <div className="bg-white border-b border-gray-200 px-6 py-4">
        <h2 className="text-xl font-semibold text-gray-900">Settings</h2>
        <p className="text-sm text-gray-500 mt-0.5">System configuration and automation controls</p>
      </div>

      <div className="p-6 space-y-6">
        <div className="bg-white rounded-xl border border-gray-200 p-6 shadow-sm">
          <div className="flex items-center gap-2 mb-4">
            <Server size={18} className="text-blue-600" />
            <h3 className="font-semibold text-gray-900">System Status</h3>
            <button onClick={() => refetch()} className="ml-auto text-gray-400 hover:text-gray-600">
              <RefreshCw size={16} />
            </button>
          </div>
          {isLoading ? (
            <p className="text-gray-500 text-sm">Loading...</p>
          ) : (
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <div className="bg-gray-50 rounded-lg p-3 text-center">
                <p className="text-2xl font-bold text-gray-900">{system?.counts?.suppliers || 0}</p>
                <p className="text-xs text-gray-500">Suppliers</p>
              </div>
              <div className="bg-gray-50 rounded-lg p-3 text-center">
                <p className="text-2xl font-bold text-gray-900">{system?.counts?.products || 0}</p>
                <p className="text-xs text-gray-500">Products</p>
              </div>
              <div className="bg-gray-50 rounded-lg p-3 text-center">
                <p className="text-2xl font-bold text-gray-900">{system?.counts?.orders || 0}</p>
                <p className="text-xs text-gray-500">Orders</p>
              </div>
              <div className="bg-gray-50 rounded-lg p-3 text-center">
                <p className="text-2xl font-bold text-green-600">{Math.round((system?.uptime || 0) / 60)}m</p>
                <p className="text-xs text-gray-500">Uptime</p>
              </div>
            </div>
          )}

          <div className="mt-4 flex items-center gap-2">
            <div className="w-2 h-2 rounded-full bg-green-500 animate-pulse" />
            <span className="text-sm text-gray-600">
              API Server running · v{system?.version} · {system?.environment}
            </span>
          </div>
        </div>

        <div className="bg-white rounded-xl border border-gray-200 p-6 shadow-sm">
          <div className="flex items-center gap-2 mb-4">
            <Clock size={18} className="text-purple-600" />
            <h3 className="font-semibold text-gray-900">Automation Jobs</h3>
          </div>
          <p className="text-sm text-gray-500 mb-4">
            These jobs run automatically on their schedule. You can also trigger them manually for testing.
          </p>
          <div className="space-y-4">
            {JOBS.map((job) => {
              const jobStatus = system?.jobs?.find((j: any) => j.name === job.id);
              return (
                <div key={job.id} className="flex items-center justify-between p-4 border border-gray-200 rounded-lg hover:border-blue-300 transition-colors">
                  <div className="flex items-start gap-3">
                    <span className="text-2xl">{job.icon}</span>
                    <div>
                      <div className="flex items-center gap-2">
                        <p className="text-sm font-medium text-gray-900">{job.label}</p>
                        {jobStatus?.running && (
                          <span className="flex items-center gap-1 text-xs text-green-600">
                            <div className="w-1.5 h-1.5 rounded-full bg-green-500 animate-pulse" />
                            Running
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-gray-500 mt-0.5">{job.description}</p>
                    </div>
                  </div>
                  <button
                    onClick={() => runJob.mutate(job.id)}
                    disabled={runJob.isPending}
                    className="flex items-center gap-2 bg-blue-50 hover:bg-blue-100 text-blue-700 text-sm px-3 py-2 rounded-lg transition-colors disabled:opacity-50"
                  >
                    {runJob.isPending && runJob.variables === job.id ? (
                      <RefreshCw size={14} className="animate-spin" />
                    ) : (
                      <Play size={14} />
                    )}
                    Run Now
                  </button>
                </div>
              );
            })}
          </div>
        </div>

        <div className="bg-white rounded-xl border border-gray-200 p-6 shadow-sm">
          <h3 className="font-semibold text-gray-900 mb-4">Default Credentials</h3>
          <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
            <p className="text-sm font-medium text-blue-900 mb-1">Admin Account</p>
            <p className="text-sm text-blue-700 font-mono">admin@roadpro.com / Admin1234!</p>
          </div>
          <p className="text-xs text-gray-500 mt-3">
            Change these credentials immediately in a production environment via the API or database.
          </p>
        </div>

        <div className="bg-white rounded-xl border border-gray-200 p-6 shadow-sm">
          <h3 className="font-semibold text-gray-900 mb-2">Environment Variables</h3>
          <p className="text-sm text-gray-500 mb-4">
            Configure supplier API credentials in your <code className="bg-gray-100 px-1 rounded">.env</code> file.
            See <code className="bg-gray-100 px-1 rounded">.env.example</code> for all available options.
          </p>
          <div className="space-y-2">
            {[
              { label: 'Amazon SP-API', keys: ['AMAZON_CLIENT_ID', 'AMAZON_CLIENT_SECRET', 'AMAZON_REFRESH_TOKEN'] },
              { label: 'Best Buy API', keys: ['BESTBUY_API_KEY'] },
              { label: 'Walmart API', keys: ['WALMART_CLIENT_ID', 'WALMART_CLIENT_SECRET'] },
              { label: 'eBay API', keys: ['EBAY_APP_ID', 'EBAY_CERT_ID', 'EBAY_USER_TOKEN'] },
            ].map((section) => (
              <div key={section.label} className="border border-gray-100 rounded-lg p-3">
                <p className="text-xs font-semibold text-gray-700 mb-2">{section.label}</p>
                <div className="flex flex-wrap gap-2">
                  {section.keys.map((k) => (
                    <code key={k} className="text-xs bg-gray-50 border border-gray-200 px-2 py-0.5 rounded text-gray-600">{k}</code>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
