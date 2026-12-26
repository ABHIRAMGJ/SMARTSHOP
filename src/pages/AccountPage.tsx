import {
  AlertTriangle,
  ArrowRight,
  LogOut,
  MapPin,
  Package,
  Plus,
  Trash2,
  Truck,
  User as UserIcon,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { apiRequest } from '../api/client';
import { OrderTrackingPanel } from '../components/OrderTrackingPanel';
import { useStore } from '../store/useStore';
import type { Address, Order } from '../types/marketplace';
import {
  ORDER_STATUS_LABELS,
  buildOrderTrackingSummary,
  canCancelOrder,
  formatINR,
} from '../utils/commerce';

export function AccountPage() {
  const navigate = useNavigate();
  const user = useStore((s) => s.user);
  const authReady = useStore((s) => s.authReady);
  const setUser = useStore((s) => s.setUser);
  const logout = useStore((s) => s.logout);
  const showToast = useStore((s) => s.showToast);

  const [searchParams, setSearchParams] = useSearchParams();
  const rawTab = searchParams.get('tab');
  const tab: 'orders' | 'addresses' | 'profile' =
    rawTab === 'addresses' || rawTab === 'profile' ? rawTab : 'orders';
  const trackedQuery = searchParams.get('track')?.trim() || '';

  const [orders, setOrders] = useState<Order[]>([]);
  const [addresses, setAddresses] = useState<Address[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshingOrderId, setRefreshingOrderId] = useState<string | null>(null);

  function setTab(nextTab: 'orders' | 'addresses' | 'profile') {
    const next = new URLSearchParams(searchParams);
    if (nextTab === 'orders') {
      next.delete('tab');
    } else {
      next.set('tab', nextTab);
      next.delete('track');
    }
    setSearchParams(next);
  }

  function openOrderTracking(orderNumber: string) {
    const next = new URLSearchParams(searchParams);
    next.delete('tab');
    next.set('track', orderNumber);
    setSearchParams(next);
  }

  function closeOrderTracking() {
    const next = new URLSearchParams(searchParams);
    next.delete('track');
    setSearchParams(next);
  }

  // Profile edit
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmDelete, setConfirmDelete] = useState(false);

  // Add address form
  const [showAddAddress, setShowAddAddress] = useState(false);
  const [addrLabel, setAddrLabel] = useState('Home');
  const [addrName, setAddrName] = useState('');
  const [addrPhone, setAddrPhone] = useState('');
  const [addrLine1, setAddrLine1] = useState('');
  const [addrCity, setAddrCity] = useState('');
  const [addrState, setAddrState] = useState('');
  const [addrPin, setAddrPin] = useState('');

  useEffect(() => {
    if (authReady && !user) {
      navigate('/login?returnTo=/account', { replace: true });
    }
  }, [authReady, user, navigate]);

  async function loadAccountData() {
    setLoading(true);
    try {
      const [ordRes, addrRes] = await Promise.all([
        apiRequest<{ items: Order[] }>('/orders'),
        apiRequest<{ items: Address[] }>('/addresses'),
      ]);
      setOrders(ordRes.data.items);
      setAddresses(addrRes.data.items);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (user) {
      setName(user.name);
      setPhone(user.phone || '');
      setAddrName(user.name);
      setAddrPhone(user.phone || '');
      loadAccountData();
    }
  }, [user]);

  async function handleRefreshOrder(orderId: string) {
    setRefreshingOrderId(orderId);
    try {
      const { data } = await apiRequest<{ order: Order }>(`/orders/${encodeURIComponent(orderId)}`);
      setOrders((prev) => prev.map((o) => (o.id === orderId ? data.order : o)));
      showToast('Order tracking status updated.', 'info');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to refresh order status.', 'error');
    } finally {
      setRefreshingOrderId(null);
    }
  }

  async function handleCancelOrder(orderId: string) {
    try {
      const { data } = await apiRequest<{ order: Order }>(`/orders/${orderId}/cancel`, {
        method: 'POST',
      });
      setOrders((prev) => prev.map((o) => (o.id === orderId ? data.order : o)));
      showToast('Order cancelled and stock restored.', 'info');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not cancel order.', 'error');
    }
  }

  async function handleAddAddress(e: React.FormEvent) {
    e.preventDefault();
    try {
      const { data } = await apiRequest<{ address: Address }>('/addresses', {
        method: 'POST',
        body: JSON.stringify({
          label: addrLabel,
          fullName: addrName,
          phone: addrPhone,
          line1: addrLine1,
          city: addrCity,
          state: addrState,
          pincode: addrPin,
          isDefault: addresses.length === 0,
        }),
      });
      setAddresses((prev) => [data.address, ...prev]);
      setShowAddAddress(false);
      setAddrLine1('');
      setAddrCity('');
      setAddrState('');
      setAddrPin('');
      showToast('Address added.', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to save address.', 'error');
    }
  }

  async function handleDeleteAddress(id: string) {
    try {
      await apiRequest(`/addresses/${id}`, { method: 'DELETE' });
      setAddresses((prev) => prev.filter((a) => a.id !== id));
      showToast('Address removed.', 'info');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to remove address.', 'error');
    }
  }

  async function handleProfileUpdate(e: React.FormEvent) {
    e.preventDefault();
    try {
      const { data } = await apiRequest<{ user: typeof user }>('/auth/profile', {
        method: 'PATCH',
        body: JSON.stringify({ name, phone }),
      });
      if (data.user) setUser(data.user);
      showToast('Profile details updated.', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Update failed.', 'error');
    }
  }

  async function handlePasswordChange(e: React.FormEvent) {
    e.preventDefault();
    try {
      await apiRequest('/auth/change-password', {
        method: 'POST',
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      setCurrentPassword('');
      setNewPassword('');
      showToast('Password updated successfully.', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Password change failed.', 'error');
    }
  }

  async function handleAccountDeletion() {
    try {
      await apiRequest('/auth/delete-account', { method: 'POST' });
      await logout();
      navigate('/');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to process request.', 'error');
    }
  }

  if (!user) return null;

  return (
    <main className="max-w-6xl mx-auto px-4 sm:px-6 py-6 space-y-6">
      {/* Header Summary */}
      <div className="bg-white border border-[#E4DFD3] rounded-lg p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-slate-900">{user.name}</h1>
          <p className="text-xs text-slate-500 mt-0.5">{user.email}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={async () => {
              await logout();
              navigate('/');
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold border border-[#E4DFD3] text-slate-700 rounded-md hover:bg-slate-50"
          >
            <LogOut className="w-4 h-4" />
            Sign Out
          </button>
        </div>
      </div>

      {/* Section Tabs */}
      <div className="flex items-center gap-1 p-1 bg-[#F2EFE7] rounded-lg w-fit">
        <button
          type="button"
          onClick={() => setTab('orders')}
          className={`inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-md transition-colors ${
            tab === 'orders' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <Package className="w-3.5 h-3.5" />
          Orders ({orders.length})
        </button>
        <button
          type="button"
          onClick={() => setTab('addresses')}
          className={`inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-md transition-colors ${
            tab === 'addresses' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <MapPin className="w-3.5 h-3.5" />
          Addresses ({addresses.length})
        </button>
        <button
          type="button"
          onClick={() => setTab('profile')}
          className={`inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-md transition-colors ${
            tab === 'profile' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <UserIcon className="w-3.5 h-3.5" />
          Profile &amp; Security
        </button>
      </div>

      {/* Tab 1: Orders & Dedicated Tracking Timeline */}
      {tab === 'orders' && (() => {
        const trackedOrder = trackedQuery
          ? orders.find((o) => o.orderNumber === trackedQuery || o.id === trackedQuery)
          : undefined;

        if (loading) {
          return (
            <section aria-label="Order history" className="space-y-4">
              <div className="h-44 bg-white border border-[#E4DFD3] rounded-lg animate-pulse" />
            </section>
          );
        }

        if (trackedQuery && trackedOrder) {
          return (
            <OrderTrackingPanel
              order={trackedOrder}
              refreshing={refreshingOrderId === trackedOrder.id}
              onBack={closeOrderTracking}
              onRefresh={handleRefreshOrder}
              onCancelOrder={handleCancelOrder}
            />
          );
        }

        if (trackedQuery && !trackedOrder) {
          return (
            <section aria-label="Order tracking not found" className="bg-white border border-[#E4DFD3] rounded-lg p-8 text-center space-y-3">
              <p className="text-sm font-semibold text-slate-900">
                Could not find order <span className="font-mono-num">{trackedQuery}</span> in your account.
              </p>
              <button
                type="button"
                onClick={closeOrderTracking}
                className="px-4 py-2 text-xs font-semibold bg-[#122D2B] text-[#F8F6EF] rounded-lg hover:bg-[#1A3E3B]"
              >
                Back to All Orders
              </button>
            </section>
          );
        }

        return (
          <section aria-label="Order history" className="space-y-4">
            {orders.length === 0 ? (
              <div className="bg-white border border-[#E4DFD3] rounded-lg p-10 text-center">
                <p className="text-sm text-slate-600">You have not placed any simulated orders yet.</p>
                <Link
                  to="/products"
                  className="mt-4 inline-block px-4 py-2 text-xs font-semibold bg-[#122D2B] text-[#F8F6EF] rounded-lg hover:bg-[#1A3E3B]"
                >
                  Start Shopping
                </Link>
              </div>
            ) : (
              orders.map((order) => {
                const tracking = buildOrderTrackingSummary(order);
                const latestEvent = order.statusHistory[order.statusHistory.length - 1];

                return (
                  <article key={order.id} className="bg-white border border-[#E4DFD3] rounded-lg p-5 space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-100">
                      <div className="text-xs space-y-0.5">
                        <p className="font-bold text-slate-900 font-mono-num">{order.orderNumber}</p>
                        <p className="text-slate-500">
                          Placed {new Date(order.createdAt).toLocaleString('en-IN')}{' '}
                          <span aria-hidden="true">·</span> Simulated Payment
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-2.5 sm:gap-3">
                        <span
                          className={`text-xs font-bold ${
                            order.status === 'cancelled'
                              ? 'text-rose-700'
                              : order.status === 'delivered'
                                ? 'text-emerald-700'
                                : 'text-[#122D2B]'
                          }`}
                        >
                          {ORDER_STATUS_LABELS[order.status] || order.status}
                        </span>
                        <span className="text-sm font-bold text-slate-900 font-mono-num">
                          {formatINR(order.total)}
                        </span>
                        <button
                          type="button"
                          onClick={() => openOrderTracking(order.orderNumber)}
                          aria-label={`Track order ${order.orderNumber}`}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-[#122D2B] text-[#F8F6EF] rounded-md hover:bg-[#1A3E3B]"
                        >
                          <Truck className="w-3.5 h-3.5" />
                          Track Order
                        </button>
                        {canCancelOrder(order.status) && (
                          <button
                            type="button"
                            onClick={() => handleCancelOrder(order.id)}
                            aria-label={`Cancel order ${order.orderNumber}`}
                            className="px-3 py-1.5 text-xs font-semibold border border-rose-200 text-rose-700 rounded hover:bg-rose-50"
                          >
                            Cancel Order
                          </button>
                        )}
                      </div>
                    </div>

                    {/* Items Snapshot */}
                    <div className="divide-y divide-slate-100">
                      {order.items.map((it) => (
                        <div key={it.productId} className="py-2 flex items-center justify-between gap-4 text-xs">
                          <div className="min-w-0">
                            <Link
                              to={`/product/${it.slug}`}
                              className="font-semibold text-slate-900 hover:text-[#122D2B] truncate block"
                            >
                              {it.title}
                            </Link>
                            <p className="text-slate-500 font-mono-num">
                              SKU: {it.sku} <span aria-hidden="true">·</span> Qty {it.quantity} × {formatINR(it.unitPrice)}
                            </p>
                          </div>
                          <span className="font-mono-num font-semibold text-slate-900 shrink-0">
                            {formatINR(it.lineTotal)}
                          </span>
                        </div>
                      ))}
                    </div>

                    {/* Compact Delivery Progress Footer */}
                    <div className="pt-3 border-t border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="flex-1 space-y-1.5">
                        <div className="flex items-center justify-between gap-2 text-xs">
                          <span className="font-semibold text-slate-800">
                            {tracking.estimatedDeliveryText}
                          </span>
                          <span className="font-mono-num text-[11px] text-slate-500 shrink-0">
                            {tracking.isCancelled
                              ? 'Cancelled'
                              : `Step ${tracking.currentStepNumber}/${tracking.totalSteps}`}
                          </span>
                        </div>
                        <div className="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden">
                          <div
                            className={`h-full ${
                              tracking.isCancelled
                                ? 'bg-rose-600'
                                : tracking.isDelivered
                                  ? 'bg-emerald-600'
                                  : 'bg-[#122D2B]'
                            }`}
                            style={{ width: `${tracking.progressPercent}%` }}
                          />
                        </div>
                        {latestEvent && (
                          <p className="text-[11px] text-slate-500">
                            Latest update: <strong className="text-slate-700">{ORDER_STATUS_LABELS[latestEvent.status] || latestEvent.status}</strong> — {latestEvent.note}
                          </p>
                        )}
                      </div>

                      <button
                        type="button"
                        onClick={() => openOrderTracking(order.orderNumber)}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-[#122D2B] hover:text-[#B58E44] shrink-0 self-start sm:self-center"
                      >
                        Full Delivery Timeline
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </article>
                );
              })
            )}
          </section>
        );
      })()}

      {/* Tab 2: Addresses */}
      {tab === 'addresses' && (
        <section aria-label="Saved addresses" className="space-y-4">
          <div className="flex justify-between items-center">
            <h2 className="text-base font-bold text-slate-900">Saved Delivery Addresses</h2>
            <button
              type="button"
              onClick={() => setShowAddAddress((v) => !v)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-[#122D2B] text-[#F8F6EF] rounded-lg hover:bg-[#1A3E3B]"
            >
              <Plus className="w-3.5 h-3.5" />
              {showAddAddress ? 'Cancel' : 'Add Address'}
            </button>
          </div>

          {showAddAddress && (
            <form
              onSubmit={handleAddAddress}
              className="bg-white border border-[#E4DFD3] rounded-lg p-5 grid grid-cols-1 sm:grid-cols-2 gap-3"
            >
              <input
                required
                value={addrLabel}
                onChange={(e) => setAddrLabel(e.target.value)}
                placeholder="Label (Home / Office)"
                className="px-3 py-2 text-xs border border-[#E4DFD3] rounded"
              />
              <input
                required
                value={addrName}
                onChange={(e) => setAddrName(e.target.value)}
                placeholder="Recipient Full Name"
                className="px-3 py-2 text-xs border border-[#E4DFD3] rounded"
              />
              <input
                required
                pattern="\d{10}"
                value={addrPhone}
                onChange={(e) => setAddrPhone(e.target.value)}
                placeholder="10-digit Mobile"
                className="px-3 py-2 text-xs border border-[#E4DFD3] rounded font-mono-num"
              />
              <input
                required
                pattern="\d{6}"
                value={addrPin}
                onChange={(e) => setAddrPin(e.target.value)}
                placeholder="6-digit PIN Code"
                className="px-3 py-2 text-xs border border-[#E4DFD3] rounded font-mono-num"
              />
              <input
                required
                value={addrLine1}
                onChange={(e) => setAddrLine1(e.target.value)}
                placeholder="Street / House / Flat"
                className="sm:col-span-2 px-3 py-2 text-xs border border-[#E4DFD3] rounded"
              />
              <input
                required
                value={addrCity}
                onChange={(e) => setAddrCity(e.target.value)}
                placeholder="City"
                className="px-3 py-2 text-xs border border-[#E4DFD3] rounded"
              />
              <input
                required
                value={addrState}
                onChange={(e) => setAddrState(e.target.value)}
                placeholder="State"
                className="px-3 py-2 text-xs border border-[#E4DFD3] rounded"
              />
              <div className="sm:col-span-2">
                <button
                  type="submit"
                  className="px-4 py-2 text-xs font-semibold bg-slate-900 text-white rounded hover:bg-slate-800"
                >
                  Save Address
                </button>
              </div>
            </form>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {addresses.map((addr) => (
              <div key={addr.id} className="bg-white border border-[#E4DFD3] rounded-lg p-4 flex justify-between gap-3">
                <div className="text-xs space-y-1">
                  <p className="font-bold text-slate-900">
                    {addr.fullName} <span className="text-slate-500 font-normal">({addr.label})</span>
                  </p>
                  <p className="text-slate-600">
                    {addr.line1}, {addr.city}, {addr.state} — {addr.pincode}
                  </p>
                  <p className="text-slate-500 font-mono-num">Phone: {addr.phone}</p>
                </div>
                <button
                  type="button"
                  onClick={() => handleDeleteAddress(addr.id)}
                  aria-label={`Delete ${addr.label} address`}
                  className="p-1.5 text-slate-400 hover:text-rose-600 self-start"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Tab 3: Profile & Security */}
      {tab === 'profile' && (
        <section aria-label="Profile and security settings" className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <form onSubmit={handleProfileUpdate} className="bg-white border border-[#E4DFD3] rounded-lg p-5 space-y-4">
            <h2 className="text-base font-bold text-slate-900">Profile Details</h2>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Full Name</label>
              <input
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-[#E4DFD3] rounded"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Phone Number</label>
              <input
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-[#E4DFD3] rounded font-mono-num"
              />
            </div>
            <button
              type="submit"
              className="px-4 py-2 text-xs font-semibold bg-[#122D2B] text-[#F8F6EF] rounded-lg hover:bg-[#1A3E3B]"
            >
              Save Profile
            </button>
          </form>

          <div className="space-y-6">
            <form onSubmit={handlePasswordChange} className="bg-white border border-[#E4DFD3] rounded-lg p-5 space-y-4">
              <h2 className="text-base font-bold text-slate-900">Change Password</h2>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Current Password</label>
                <input
                  type="password"
                  required
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-[#E4DFD3] rounded"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">New Password</label>
                <input
                  type="password"
                  required
                  minLength={8}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="Min 8 chars with letters + numbers"
                  className="w-full px-3 py-2 text-sm border border-[#E4DFD3] rounded"
                />
              </div>
              <button
                type="submit"
                className="px-4 py-2 text-xs font-semibold bg-slate-900 text-white rounded hover:bg-slate-800"
              >
                Update Password
              </button>
            </form>

            <div className="bg-white border border-rose-200 rounded-lg p-5 space-y-3">
              <h2 className="text-sm font-bold text-rose-900 flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 text-rose-600" />
                Account Deletion Request
              </h2>
              <p className="text-xs text-slate-600">
                Requesting account deletion revokes all active sessions and marks your profile for closure.
              </p>
              {!confirmDelete ? (
                <button
                  type="button"
                  onClick={() => setConfirmDelete(true)}
                  className="px-3.5 py-2 text-xs font-semibold border border-rose-300 text-rose-700 rounded hover:bg-rose-50"
                >
                  Request Account Deletion
                </button>
              ) : (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleAccountDeletion}
                    className="px-3.5 py-2 text-xs font-semibold bg-rose-700 text-white rounded hover:bg-rose-800"
                  >
                    Confirm Account Deletion
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmDelete(false)}
                    className="px-3 py-2 text-xs font-medium text-slate-600"
                  >
                    Cancel
                  </button>
                </div>
              )}
            </div>
          </div>
        </section>
      )}
    </main>
  );
}
