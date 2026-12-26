import { useEffect, useState } from 'react';
import { apiRequest } from '../../api/client';
import type { AdminMetrics } from '../../types/marketplace';
import { formatINR } from '../../utils/commerce';

export function AdminOverview() {
  const [metrics, setMetrics] = useState<AdminMetrics | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiRequest<{ metrics: AdminMetrics }>('/admin/metrics')
      .then(({ data }) => setMetrics(data.metrics))
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="h-28 bg-white border border-[#E4DFD3] rounded-lg animate-pulse" />
        ))}
      </div>
    );
  }

  if (!metrics) {
    return <p className="text-sm text-rose-700">Failed to load admin metrics.</p>;
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-editorial text-xl font-semibold text-[#12201E]">Marketplace Overview</h2>
        <p className="text-xs text-[#52605D]">Live aggregates computed directly from database records</p>
      </div>

      {/* KPI Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="bg-white border border-[#E4DFD3] rounded-lg p-4">
          <p className="text-xs font-medium text-slate-500">Simulated Revenue</p>
          <p className="mt-1.5 text-2xl font-extrabold text-slate-900 font-mono-num">
            {formatINR(metrics.totalRevenue)}
          </p>
          <p className="mt-1 text-xs text-slate-500 tabular-nums">
            Across {metrics.totalOrders} active orders
          </p>
        </div>

        <div className="bg-white border border-[#E4DFD3] rounded-lg p-4">
          <p className="text-xs font-medium text-slate-500">Active Catalog SKUs</p>
          <p className="mt-1.5 text-2xl font-extrabold text-slate-900 font-mono-num">
            {metrics.activeProducts}
          </p>
          <p className="mt-1 text-xs text-amber-700 tabular-nums">
            {metrics.lowStockProducts} low stock <span aria-hidden="true">·</span> {metrics.outOfStockProducts} out of stock
          </p>
        </div>

        <div className="bg-white border border-[#E4DFD3] rounded-lg p-4">
          <p className="text-xs font-medium text-slate-500">Registered Shoppers</p>
          <p className="mt-1.5 text-2xl font-extrabold text-slate-900 font-mono-num">
            {metrics.totalCustomers}
          </p>
          <p className="mt-1 text-xs text-slate-500">Customer accounts</p>
        </div>

        <div className="bg-white border border-[#E4DFD3] rounded-lg p-4">
          <p className="text-xs font-medium text-slate-500">Reviews Awaiting Review</p>
          <p className="mt-1.5 text-2xl font-extrabold text-slate-900 font-mono-num">
            {metrics.pendingReviews}
          </p>
          <p className="mt-1 text-xs text-slate-500">Moderation queue</p>
        </div>
      </div>

      {/* Category Revenue & Order Status */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 bg-white border border-[#E4DFD3] rounded-lg p-5">
          <h3 className="text-sm font-bold text-slate-900 mb-3">Revenue by Category</h3>
          {metrics.revenueByCategory.length === 0 ? (
            <p className="text-xs text-slate-500">No completed order revenue yet.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="border-b border-[#E4DFD3] text-slate-500 text-left">
                    <th className="py-2 font-semibold">Category</th>
                    <th className="py-2 font-semibold text-right">Units Sold</th>
                    <th className="py-2 font-semibold text-right">Revenue (INR)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {metrics.revenueByCategory.map((row) => (
                    <tr key={row.categoryName}>
                      <td className="py-2.5 font-medium text-slate-900">{row.categoryName}</td>
                      <td className="py-2.5 text-right font-mono-num text-slate-700">{row.units}</td>
                      <td className="py-2.5 text-right font-mono-num font-semibold text-slate-900">
                        {formatINR(row.revenue)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div className="lg:col-span-5 bg-white border border-[#E4DFD3] rounded-lg p-5">
          <h3 className="text-sm font-bold text-slate-900 mb-3">Orders by Status</h3>
          <div className="space-y-2.5">
            {metrics.ordersByStatus.map((s) => (
              <div key={s.status} className="flex items-center justify-between text-xs py-1.5 border-b border-slate-100 last:border-0">
                <span className="capitalize font-medium text-slate-700">{s.status}</span>
                <span className="font-mono-num font-bold text-slate-900">{s.count}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Recent Orders */}
      <div className="bg-white border border-[#E4DFD3] rounded-lg p-5">
        <h3 className="text-sm font-bold text-slate-900 mb-3">Recent Orders</h3>
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="border-b border-[#E4DFD3] text-slate-500 text-left">
                <th className="py-2 font-semibold">Order #</th>
                <th className="py-2 font-semibold">Customer</th>
                <th className="py-2 font-semibold">Status</th>
                <th className="py-2 font-semibold text-right">Total</th>
                <th className="py-2 font-semibold text-right">Date</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {metrics.recentOrders.map((ord) => (
                <tr key={ord.id}>
                  <td className="py-2.5 font-mono-num font-semibold text-slate-900">{ord.orderNumber}</td>
                  <td className="py-2.5 text-slate-700">{ord.customerName || ord.customerEmail}</td>
                  <td className="py-2.5 capitalize font-medium text-slate-700">{ord.status}</td>
                  <td className="py-2.5 text-right font-mono-num font-semibold text-slate-900">
                    {formatINR(ord.total)}
                  </td>
                  <td className="py-2.5 text-right font-mono-num text-slate-500">
                    {new Date(ord.createdAt).toLocaleDateString('en-IN')}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
