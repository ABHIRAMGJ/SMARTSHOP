import { Plus, Trash2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import { apiRequest } from '../../api/client';
import { useStore } from '../../store/useStore';
import type { AuditLog, Banner, Category, Order, User } from '../../types/marketplace';
import { formatINR } from '../../utils/commerce';

export function AdminCategoriesPanel({ onChanged }: { onChanged: () => void }) {
  const showToast = useStore((s) => s.showToast);
  const [items, setItems] = useState<Category[]>([]);
  const [name, setName] = useState('');
  const [desc, setDesc] = useState('');

  async function load() {
    const { data } = await apiRequest<{ items: Category[] }>('/admin/categories');
    setItems(data.items);
  }
  useEffect(() => {
    load();
  }, []);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    try {
      await apiRequest('/admin/categories', {
        method: 'POST',
        body: JSON.stringify({ name, description: desc }),
      });
      setName('');
      setDesc('');
      showToast('Category created.', 'success');
      await load();
      onChanged();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to create category.', 'error');
    }
  }

  async function toggleActive(cat: Category) {
    await apiRequest(`/admin/categories/${cat.id}`, {
      method: 'PATCH',
      body: JSON.stringify({ isActive: !cat.isActive }),
    });
    await load();
    onChanged();
  }

  return (
    <div className="space-y-5">
      <h2 className="text-lg font-bold text-slate-900">Categories</h2>
      <form onSubmit={handleCreate} className="bg-white border border-[#E4DFD3] rounded-lg p-4 flex flex-wrap gap-3">
        <input
          required
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="New category name"
          className="px-3 py-2 text-xs border border-[#E4DFD3] rounded flex-1 min-w-[180px]"
        />
        <input
          value={desc}
          onChange={(e) => setDesc(e.target.value)}
          placeholder="Short description"
          className="px-3 py-2 text-xs border border-[#E4DFD3] rounded flex-1 min-w-[200px]"
        />
        <button
          type="submit"
          className="inline-flex items-center gap-1 px-4 py-2 text-xs font-semibold bg-[#122D2B] text-[#F8F6EF] rounded-lg hover:bg-[#1A3E3B]"
        >
          <Plus className="w-3.5 h-3.5" />
          Add Category
        </button>
      </form>

      <div className="bg-white border border-[#E4DFD3] rounded-lg overflow-hidden">
        <table className="w-full text-xs">
          <thead className="bg-slate-50 border-b border-[#E4DFD3] text-slate-500 text-left">
            <tr>
              <th className="py-2.5 px-4 font-semibold">Category</th>
              <th className="py-2.5 px-3 font-semibold">Slug</th>
              <th className="py-2.5 px-3 font-semibold text-right">Products</th>
              <th className="py-2.5 px-4 font-semibold text-right">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {items.map((c) => (
              <tr key={c.id}>
                <td className="py-2.5 px-4 font-semibold text-slate-900">{c.name}</td>
                <td className="py-2.5 px-3 font-mono-num text-slate-500">{c.slug}</td>
                <td className="py-2.5 px-3 text-right font-mono-num">{c.productCount ?? 0}</td>
                <td className="py-2.5 px-4 text-right">
                  <button
                    type="button"
                    onClick={() => toggleActive(c)}
                    className={`font-semibold ${c.isActive ? 'text-emerald-700' : 'text-slate-400'}`}
                  >
                    {c.isActive ? 'Active' : 'Hidden'}
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function AdminOrdersPanel() {
  const showToast = useStore((s) => s.showToast);
  const [orders, setOrders] = useState<Order[]>([]);
  const [filter, setFilter] = useState('all');

  async function load() {
    const { data } = await apiRequest<{ items: Order[] }>(`/admin/orders?status=${filter}`);
    setOrders(data.items);
  }
  useEffect(() => {
    load();
  }, [filter]);

  async function updateStatus(orderId: string, status: string) {
    try {
      await apiRequest(`/admin/orders/${orderId}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status, note: `Marked ${status} from Admin Console` }),
      });
      showToast(`Order status updated to ${status}.`, 'success');
      await load();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Status update failed.', 'error');
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-lg font-bold text-slate-900">Orders Management</h2>
        <select
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
          className="px-3 py-1.5 text-xs border border-[#E4DFD3] rounded bg-white"
        >
          <option value="all">All Statuses</option>
          <option value="placed">Placed</option>
          <option value="confirmed">Confirmed</option>
          <option value="packed">Packed</option>
          <option value="shipped">Shipped</option>
          <option value="delivered">Delivered</option>
          <option value="cancelled">Cancelled</option>
        </select>
      </div>

      <div className="bg-white border border-[#E4DFD3] rounded-lg overflow-x-auto">
        <table className="w-full text-xs">
          <thead className="bg-slate-50 border-b border-[#E4DFD3] text-slate-500 text-left">
            <tr>
              <th className="py-2.5 px-4 font-semibold">Order #</th>
              <th className="py-2.5 px-3 font-semibold">Customer</th>
              <th className="py-2.5 px-3 font-semibold">Items</th>
              <th className="py-2.5 px-3 font-semibold text-right">Total</th>
              <th className="py-2.5 px-4 font-semibold text-right">Workflow Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {orders.map((o) => (
              <tr key={o.id}>
                <td className="py-2.5 px-4 font-mono-num font-semibold text-slate-900">{o.orderNumber}</td>
                <td className="py-2.5 px-3 text-slate-700">{o.customerName || o.customerEmail}</td>
                <td className="py-2.5 px-3 text-slate-600">{o.items.length} item(s)</td>
                <td className="py-2.5 px-3 text-right font-mono-num font-semibold">{formatINR(o.total)}</td>
                <td className="py-2.5 px-4 text-right">
                  <select
                    value={o.status}
                    onChange={(e) => updateStatus(o.id, e.target.value)}
                    aria-label={`Update status for ${o.orderNumber}`}
                    className="px-2.5 py-1 border border-[#E4DFD3] rounded bg-white text-xs font-medium"
                  >
                    <option value="placed">Placed</option>
                    <option value="confirmed">Confirmed</option>
                    <option value="packed">Packed</option>
                    <option value="shipped">Shipped</option>
                    <option value="delivered">Delivered</option>
                    <option value="cancelled">Cancelled</option>
                  </select>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function AdminUsersPanel() {
  const showToast = useStore((s) => s.showToast);
  const currentUser = useStore((s) => s.user);
  const [users, setUsers] = useState<User[]>([]);
  const [q, setQ] = useState('');

  async function load() {
    const { data } = await apiRequest<{ items: User[] }>(`/admin/users?q=${encodeURIComponent(q)}`);
    setUsers(data.items);
  }
  useEffect(() => {
    load();
  }, [q]);

  async function updateUser(id: string, patch: { status?: 'active' | 'suspended'; role?: 'customer' | 'admin' }) {
    try {
      await apiRequest(`/admin/users/${id}`, {
        method: 'PATCH',
        body: JSON.stringify(patch),
      });
      showToast('User account updated.', 'success');
      await load();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Update failed.', 'error');
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-lg font-bold text-slate-900">User Accounts &amp; Roles</h2>
        <input
          type="search"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Search name or email..."
          className="px-3 py-1.5 text-xs border border-[#E4DFD3] rounded bg-white w-64"
        />
      </div>

      <div className="bg-white border border-[#E4DFD3] rounded-lg overflow-x-auto">
        <table className="w-full text-xs">
          <thead className="bg-slate-50 border-b border-[#E4DFD3] text-slate-500 text-left">
            <tr>
              <th className="py-2.5 px-4 font-semibold">Name</th>
              <th className="py-2.5 px-3 font-semibold">Email</th>
              <th className="py-2.5 px-3 font-semibold">Role</th>
              <th className="py-2.5 px-3 font-semibold">Status</th>
              <th className="py-2.5 px-4 font-semibold text-right">Controls</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {users.map((u) => {
              const isSelf = u.id === currentUser?.id;
              return (
                <tr key={u.id}>
                  <td className="py-2.5 px-4 font-semibold text-slate-900">{u.name}</td>
                  <td className="py-2.5 px-3 text-slate-600">{u.email}</td>
                  <td className="py-2.5 px-3">
                    <select
                      disabled={isSelf}
                      value={u.role}
                      onChange={(e) => updateUser(u.id, { role: e.target.value as 'customer' | 'admin' })}
                      className="px-2 py-1 border border-[#E4DFD3] rounded bg-white disabled:opacity-50"
                    >
                      <option value="customer">customer</option>
                      <option value="admin">admin</option>
                    </select>
                  </td>
                  <td className="py-2.5 px-3 capitalize font-medium text-slate-700">{u.status}</td>
                  <td className="py-2.5 px-4 text-right">
                    {!isSelf && u.status !== 'deletion_requested' && (
                      <button
                        type="button"
                        onClick={() =>
                          updateUser(u.id, { status: u.status === 'active' ? 'suspended' : 'active' })
                        }
                        className={`font-semibold ${
                          u.status === 'active' ? 'text-rose-700 hover:underline' : 'text-emerald-700 hover:underline'
                        }`}
                      >
                        {u.status === 'active' ? 'Suspend' : 'Activate'}
                      </button>
                    )}
                    {isSelf && <span className="text-slate-400">Current session</span>}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

interface AdminReviewRow {
  id: string;
  productTitle: string;
  userName: string;
  rating: number;
  title: string;
  body: string;
  moderationStatus: 'approved' | 'pending' | 'hidden';
}

export function AdminReviewsPanel() {
  const showToast = useStore((s) => s.showToast);
  const [reviews, setReviews] = useState<AdminReviewRow[]>([]);

  async function load() {
    const { data } = await apiRequest<{ items: AdminReviewRow[] }>('/admin/reviews');
    setReviews(data.items);
  }
  useEffect(() => {
    load();
  }, []);

  async function moderate(id: string, moderationStatus: 'approved' | 'pending' | 'hidden') {
    await apiRequest(`/admin/reviews/${id}`, {
      method: 'PATCH',
      body: JSON.stringify({ moderationStatus }),
    });
    showToast('Review moderation updated and rating recalculated.', 'success');
    await load();
  }

  return (
    <div className="space-y-5">
      <h2 className="text-lg font-bold text-slate-900">Reviews Moderation</h2>
      <div className="bg-white border border-[#E4DFD3] rounded-lg divide-y divide-slate-100">
        {reviews.map((r) => (
          <div key={r.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="text-xs space-y-1">
              <p className="font-bold text-slate-900">
                {r.productTitle} <span className="text-slate-400 font-normal">· {r.rating}★ by {r.userName}</span>
              </p>
              <p className="font-semibold text-slate-800">{r.title}</p>
              <p className="text-slate-600">{r.body}</p>
            </div>
            <select
              value={r.moderationStatus}
              onChange={(e) =>
                moderate(r.id, e.target.value as 'approved' | 'pending' | 'hidden')
              }
              className="px-3 py-1.5 text-xs border border-[#E4DFD3] rounded bg-white self-start sm:self-center"
            >
              <option value="approved">Approved</option>
              <option value="pending">Pending</option>
              <option value="hidden">Hidden</option>
            </select>
          </div>
        ))}
      </div>
    </div>
  );
}

export function AdminBannersPanel() {
  const showToast = useStore((s) => s.showToast);
  const [banners, setBanners] = useState<Banner[]>([]);
  const [title, setTitle] = useState('');
  const [subtitle, setSubtitle] = useState('');
  const [ctaLabel, setCtaLabel] = useState('Shop Now');
  const [targetRoute, setTargetRoute] = useState('/products');
  const [imageUrl, setImageUrl] = useState('/src/assets/images/hero_electronics_banner_1797241345042.jpg');

  async function load() {
    const { data } = await apiRequest<{ items: Banner[] }>('/admin/banners');
    setBanners(data.items);
  }
  useEffect(() => {
    load();
  }, []);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    await apiRequest('/admin/banners', {
      method: 'POST',
      body: JSON.stringify({ title, subtitle, ctaLabel, targetRoute, imageUrl, placement: 'hero' }),
    });
    setTitle('');
    setSubtitle('');
    showToast('Banner added.', 'success');
    await load();
  }

  async function toggleActive(b: Banner) {
    await apiRequest(`/admin/banners/${b.id}`, {
      method: 'PATCH',
      body: JSON.stringify({ isActive: !b.isActive }),
    });
    await load();
  }

  async function removeBanner(id: string) {
    await apiRequest(`/admin/banners/${id}`, { method: 'DELETE' });
    showToast('Banner deleted.', 'info');
    await load();
  }

  return (
    <div className="space-y-5">
      <h2 className="text-lg font-bold text-slate-900">Homepage Banners</h2>
      <form onSubmit={handleCreate} className="bg-white border border-[#E4DFD3] rounded-lg p-4 grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
        <input
          required
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Banner headline"
          className="px-3 py-2 border border-[#E4DFD3] rounded"
        />
        <input
          required
          value={ctaLabel}
          onChange={(e) => setCtaLabel(e.target.value)}
          placeholder="Button label"
          className="px-3 py-2 border border-[#E4DFD3] rounded"
        />
        <input
          required
          value={subtitle}
          onChange={(e) => setSubtitle(e.target.value)}
          placeholder="Subtitle"
          className="sm:col-span-2 px-3 py-2 border border-[#E4DFD3] rounded"
        />
        <input
          required
          value={targetRoute}
          onChange={(e) => setTargetRoute(e.target.value)}
          placeholder="Target route (e.g., /products?category=fashion)"
          className="px-3 py-2 border border-[#E4DFD3] rounded"
        />
        <select
          value={imageUrl}
          onChange={(e) => setImageUrl(e.target.value)}
          className="px-3 py-2 border border-[#E4DFD3] rounded bg-white"
        >
          <option value="/src/assets/images/hero_electronics_banner_1797241345042.jpg">
            Electronics Studio Banner
          </option>
          <option value="/src/assets/images/hero_fashion_home_1797241346849.jpg">
            Fashion &amp; Home Studio Banner
          </option>
        </select>
        <div className="sm:col-span-2">
          <button
            type="submit"
            className="px-4 py-2 bg-[#122D2B] text-[#F8F6EF] font-semibold rounded-lg hover:bg-[#1A3E3B]"
          >
            Create Banner
          </button>
        </div>
      </form>

      <div className="bg-white border border-[#E4DFD3] rounded-lg divide-y divide-slate-100">
        {banners.map((b) => (
          <div key={b.id} className="p-4 flex items-center justify-between gap-4 text-xs">
            <div className="min-w-0">
              <p className="font-bold text-slate-900">{b.title}</p>
              <p className="text-slate-500 truncate">
                {b.placement} <span aria-hidden="true">·</span> {b.targetRoute}
              </p>
            </div>
            <div className="flex items-center gap-3 shrink-0">
              <button
                type="button"
                onClick={() => toggleActive(b)}
                className={`font-semibold ${b.isActive ? 'text-emerald-700' : 'text-slate-400'}`}
              >
                {b.isActive ? 'Active' : 'Paused'}
              </button>
              <button
                type="button"
                onClick={() => removeBanner(b.id)}
                aria-label={`Delete banner ${b.title}`}
                className="p-1 text-slate-400 hover:text-rose-700"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export function AdminAuditPanel() {
  const [logs, setLogs] = useState<AuditLog[]>([]);

  useEffect(() => {
    apiRequest<{ items: AuditLog[] }>('/admin/audit-logs').then(({ data }) => setLogs(data.items));
  }, []);

  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-lg font-bold text-slate-900">Admin Audit Log</h2>
        <p className="text-xs text-slate-500">Chronological trail of privileged mutations (credentials excluded)</p>
      </div>
      <div className="bg-white border border-[#E4DFD3] rounded-lg overflow-x-auto">
        <table className="w-full text-xs">
          <thead className="bg-slate-50 border-b border-[#E4DFD3] text-slate-500 text-left">
            <tr>
              <th className="py-2.5 px-4 font-semibold">Timestamp</th>
              <th className="py-2.5 px-3 font-semibold">Actor</th>
              <th className="py-2.5 px-3 font-semibold">Action</th>
              <th className="py-2.5 px-3 font-semibold">Target</th>
              <th className="py-2.5 px-4 font-semibold">Metadata</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {logs.map((l) => (
              <tr key={l.id}>
                <td className="py-2.5 px-4 font-mono-num text-slate-500 whitespace-nowrap">
                  {new Date(l.createdAt).toLocaleString('en-IN')}
                </td>
                <td className="py-2.5 px-3 text-slate-700">{l.actorEmail}</td>
                <td className="py-2.5 px-3 font-mono-num font-semibold text-slate-900">{l.action}</td>
                <td className="py-2.5 px-3 font-mono-num text-slate-600">
                  {l.resource}:{l.resourceId}
                </td>
                <td className="py-2.5 px-4 font-mono-num text-slate-500 max-w-xs truncate">
                  {JSON.stringify(l.metadata)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
