import { CheckCircle2, Info, MapPin, Plus, ShieldAlert } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { apiRequest } from '../api/client';
import { useStore } from '../store/useStore';
import type { Address, Order } from '../types/marketplace';
import { calculateCartTotals, formatINR } from '../utils/commerce';

export function CheckoutPage() {
  const navigate = useNavigate();
  const user = useStore((s) => s.user);
  const authReady = useStore((s) => s.authReady);
  const cartItems = useStore((s) => s.cartItems);
  const refreshCart = useStore((s) => s.refreshCart);
  const showToast = useStore((s) => s.showToast);

  const [addresses, setAddresses] = useState<Address[]>([]);
  const [selectedAddressId, setSelectedAddressId] = useState('');
  const [deliveryOption, setDeliveryOption] = useState<'standard_demo' | 'express_demo'>('standard_demo');
  const [notes, setNotes] = useState('');
  const [showAddAddress, setShowAddAddress] = useState(false);
  const [placingOrder, setPlacingOrder] = useState(false);
  const [confirmedOrder, setConfirmedOrder] = useState<Order | null>(null);

  // New address form
  const [label, setLabel] = useState('Home');
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [line1, setLine1] = useState('');
  const [line2, setLine2] = useState('');
  const [city, setCity] = useState('');
  const [stateName, setStateName] = useState('');
  const [pincode, setPincode] = useState('');

  useEffect(() => {
    if (authReady && !user) {
      navigate('/login?returnTo=/checkout');
    }
  }, [authReady, user, navigate]);

  async function loadAddresses() {
    try {
      const { data } = await apiRequest<{ items: Address[] }>('/addresses');
      setAddresses(data.items);
      if (data.items.length > 0 && !selectedAddressId) {
        setSelectedAddressId(data.items[0].id);
      }
      if (data.items.length === 0) {
        setShowAddAddress(true);
      }
    } catch {
      // ignore
    }
  }

  useEffect(() => {
    if (user) {
      loadAddresses();
      setFullName(user.name);
      setPhone(user.phone || '');
    }
  }, [user]);

  async function handleSaveAddress(e: React.FormEvent) {
    e.preventDefault();
    try {
      const { data } = await apiRequest<{ address: Address }>('/addresses', {
        method: 'POST',
        body: JSON.stringify({
          label,
          fullName,
          phone,
          line1,
          line2,
          city,
          state: stateName,
          pincode,
          isDefault: true,
        }),
      });
      setAddresses((prev) => [data.address, ...prev]);
      setSelectedAddressId(data.address.id);
      setShowAddAddress(false);
      showToast('Shipping address saved.', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to save address.', 'error');
    }
  }

  async function handlePlaceOrder() {
    if (!selectedAddressId) {
      showToast('Please select or add a delivery address.', 'error');
      return;
    }
    setPlacingOrder(true);
    try {
      const { data } = await apiRequest<{ order: Order }>('/orders', {
        method: 'POST',
        body: JSON.stringify({
          addressId: selectedAddressId,
          deliveryOption,
          notes,
        }),
      });
      setConfirmedOrder(data.order);
      await refreshCart();
      showToast(`Simulated order ${data.order.orderNumber} placed.`, 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not place simulated order.', 'error');
    } finally {
      setPlacingOrder(false);
    }
  }

  if (confirmedOrder) {
    return (
      <main className="max-w-3xl mx-auto px-4 sm:px-6 py-10">
        <div className="bg-white border border-[#E4DFD3] rounded-lg p-6 sm:p-8 space-y-6">
          <div className="flex items-start gap-3">
            <CheckCircle2 className="w-7 h-7 text-emerald-700 shrink-0 mt-0.5" />
            <div>
              <p className="text-xs font-semibold text-emerald-700">
                Simulated Order Confirmed (No Real Payment Processed)
              </p>
              <h1 className="mt-1 text-2xl font-bold text-slate-900">
                Order {confirmedOrder.orderNumber}
              </h1>
              <p className="mt-1 text-sm text-slate-600">
                Inventory has been reserved and a snapshot of your items &amp; INR prices has been recorded.
              </p>
            </div>
          </div>

          <div className="bg-slate-50 border border-[#E4DFD3] rounded-md p-4 text-xs space-y-1">
            <p className="font-semibold text-slate-900">Delivering to {confirmedOrder.addressSnapshot.fullName}</p>
            <p className="text-slate-600">
              {confirmedOrder.addressSnapshot.line1}
              {confirmedOrder.addressSnapshot.line2 ? `, ${confirmedOrder.addressSnapshot.line2}` : ''},{' '}
              {confirmedOrder.addressSnapshot.city}, {confirmedOrder.addressSnapshot.state} —{' '}
              {confirmedOrder.addressSnapshot.pincode}
            </p>
            <p className="text-slate-600 font-mono-num">Phone: {confirmedOrder.addressSnapshot.phone}</p>
          </div>

          <div className="divide-y divide-slate-100 border border-[#E4DFD3] rounded-md">
            {confirmedOrder.items.map((item) => (
              <div key={item.productId} className="p-3.5 flex items-center justify-between gap-4 text-sm">
                <div className="min-w-0">
                  <p className="font-semibold text-slate-900 truncate">{item.title}</p>
                  <p className="text-xs text-slate-500">
                    Qty {item.quantity} × {formatINR(item.unitPrice)}
                  </p>
                </div>
                <span className="font-bold text-slate-900 font-mono-num shrink-0">
                  {formatINR(item.lineTotal)}
                </span>
              </div>
            ))}
          </div>

          <div className="flex justify-between items-center pt-2 text-base font-bold text-slate-900">
            <span>Total Simulated Order Value</span>
            <span className="font-mono-num">{formatINR(confirmedOrder.total)}</span>
          </div>

          <div className="flex flex-wrap gap-3 pt-2">
            <Link
              to={`/account?tab=orders&track=${encodeURIComponent(confirmedOrder.orderNumber)}`}
              className="px-5 py-2.5 text-sm font-semibold bg-[#122D2B] text-[#F8F6EF] rounded-lg hover:bg-[#1A3E3B]"
            >
              Track Order &amp; Delivery Timeline
            </Link>
            <Link
              to="/products"
              className="px-5 py-2.5 text-sm font-semibold border border-[#E4DFD3] text-slate-700 rounded-md hover:bg-slate-50"
            >
              Continue Shopping
            </Link>
          </div>
        </div>
      </main>
    );
  }

  if (cartItems.length === 0) {
    return (
      <main className="max-w-3xl mx-auto px-4 sm:px-6 py-16 text-center">
        <h1 className="text-xl font-bold text-slate-900">Nothing to checkout</h1>
        <p className="mt-2 text-sm text-slate-600">Add items to your cart before proceeding to checkout.</p>
        <Link
          to="/products"
          className="mt-5 inline-block px-5 py-2.5 text-sm font-semibold bg-[#122D2B] text-[#F8F6EF] rounded-lg hover:bg-[#1A3E3B]"
        >
          Browse Catalog
        </Link>
      </main>
    );
  }

  const liveTotals = calculateCartTotals(cartItems, deliveryOption);

  return (
    <main className="max-w-7xl mx-auto px-4 sm:px-6 py-6 space-y-6">
      {/* Clear Simulated Checkout Banner */}
      <div className="bg-amber-50 border border-amber-200 rounded-lg p-4 flex items-start gap-3">
        <ShieldAlert className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" />
        <div className="text-xs sm:text-sm text-amber-950">
          <p className="font-bold">Simulated Demo Checkout — No Real Payment Processed</p>
          <p className="mt-0.5 text-amber-900">
            This environment validates stock, delivery address, and INR totals on the server to
            create a realistic order snapshot without collecting card, UPI, or bank credentials.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-8 space-y-6">
          {/* Step 1: Delivery Address */}
          <section className="bg-white border border-[#E4DFD3] rounded-lg p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h1 className="text-base font-bold text-slate-900 flex items-center gap-2">
                <MapPin className="w-4 h-4 text-[#122D2B]" />
                1. Delivery Address
              </h1>
              <button
                type="button"
                onClick={() => setShowAddAddress((v) => !v)}
                className="text-xs font-semibold text-[#122D2B] hover:underline inline-flex items-center gap-1"
              >
                <Plus className="w-3.5 h-3.5" />
                {showAddAddress ? 'Cancel' : 'Add New Address'}
              </button>
            </div>

            {addresses.length > 0 && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {addresses.map((addr) => (
                  <label
                    key={addr.id}
                    className={`border rounded-lg p-3.5 cursor-pointer transition-colors block ${
                      selectedAddressId === addr.id
                        ? 'border-[#122D2B] bg-[#F2EFE7]/70'
                        : 'border-[#E4DFD3] hover:border-slate-300'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-slate-900">
                        {addr.fullName} <span className="text-slate-500 font-normal">({addr.label})</span>
                      </span>
                      <input
                        type="radio"
                        name="shippingAddress"
                        checked={selectedAddressId === addr.id}
                        onChange={() => setSelectedAddressId(addr.id)}
                      />
                    </div>
                    <p className="mt-1.5 text-xs text-slate-600">
                      {addr.line1}
                      {addr.line2 ? `, ${addr.line2}` : ''}, {addr.city}, {addr.state} — {addr.pincode}
                    </p>
                    <p className="mt-1 text-xs text-slate-500 font-mono-num">Phone: {addr.phone}</p>
                  </label>
                ))}
              </div>
            )}

            {showAddAddress && (
              <form onSubmit={handleSaveAddress} className="pt-3 border-t border-slate-100 grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Address Label</label>
                  <input
                    required
                    value={label}
                    onChange={(e) => setLabel(e.target.value)}
                    placeholder="Home / Office"
                    className="w-full px-3 py-2 text-xs border border-[#E4DFD3] rounded bg-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Full Name</label>
                  <input
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    className="w-full px-3 py-2 text-xs border border-[#E4DFD3] rounded bg-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">10-Digit Mobile</label>
                  <input
                    required
                    pattern="\d{10}"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="9876543210"
                    className="w-full px-3 py-2 text-xs border border-[#E4DFD3] rounded bg-white font-mono-num"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">6-Digit PIN Code</label>
                  <input
                    required
                    pattern="\d{6}"
                    value={pincode}
                    onChange={(e) => setPincode(e.target.value)}
                    placeholder="560038"
                    className="w-full px-3 py-2 text-xs border border-[#E4DFD3] rounded bg-white font-mono-num"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-slate-700 mb-1">Address Line 1</label>
                  <input
                    required
                    value={line1}
                    onChange={(e) => setLine1(e.target.value)}
                    placeholder="House / Flat / Building, Street"
                    className="w-full px-3 py-2 text-xs border border-[#E4DFD3] rounded bg-white"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-slate-700 mb-1">Landmark / Locality (Optional)</label>
                  <input
                    value={line2}
                    onChange={(e) => setLine2(e.target.value)}
                    className="w-full px-3 py-2 text-xs border border-[#E4DFD3] rounded bg-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">City</label>
                  <input
                    required
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    className="w-full px-3 py-2 text-xs border border-[#E4DFD3] rounded bg-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">State</label>
                  <input
                    required
                    value={stateName}
                    onChange={(e) => setStateName(e.target.value)}
                    className="w-full px-3 py-2 text-xs border border-[#E4DFD3] rounded bg-white"
                  />
                </div>
                <div className="sm:col-span-2">
                  <button
                    type="submit"
                    className="px-4 py-2 text-xs font-semibold bg-slate-900 text-white rounded hover:bg-slate-800"
                  >
                    Save &amp; Select Address
                  </button>
                </div>
              </form>
            )}
          </section>

          {/* Step 2: Delivery Placeholder */}
          <section className="bg-white border border-[#E4DFD3] rounded-lg p-5 space-y-3">
            <h2 className="text-base font-bold text-slate-900">2. Delivery Option (Demo Placeholder)</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label
                className={`border rounded-lg p-3.5 cursor-pointer flex items-start justify-between gap-2 ${
                  deliveryOption === 'standard_demo' ? 'border-[#122D2B] bg-[#F2EFE7]/70' : 'border-[#E4DFD3]'
                }`}
              >
                <div>
                  <p className="text-xs font-bold text-slate-900">Standard Demo Delivery</p>
                  <p className="text-xs text-slate-500 mt-0.5">2–4 business days · Free over ₹499</p>
                </div>
                <input
                  type="radio"
                  name="deliveryOption"
                  checked={deliveryOption === 'standard_demo'}
                  onChange={() => setDeliveryOption('standard_demo')}
                />
              </label>

              <label
                className={`border rounded-lg p-3.5 cursor-pointer flex items-start justify-between gap-2 ${
                  deliveryOption === 'express_demo' ? 'border-[#122D2B] bg-[#F2EFE7]/70' : 'border-[#E4DFD3]'
                }`}
              >
                <div>
                  <p className="text-xs font-bold text-slate-900">Express Demo Delivery (₹99)</p>
                  <p className="text-xs text-slate-500 mt-0.5">Next-day priority simulation</p>
                </div>
                <input
                  type="radio"
                  name="deliveryOption"
                  checked={deliveryOption === 'express_demo'}
                  onChange={() => setDeliveryOption('express_demo')}
                />
              </label>
            </div>

            <div>
              <label htmlFor="order-notes" className="block text-xs font-medium text-slate-700 mb-1">
                Order Instructions (Optional)
              </label>
              <input
                id="order-notes"
                type="text"
                maxLength={300}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="e.g., Leave parcel at reception"
                className="w-full px-3 py-2 text-xs border border-[#E4DFD3] rounded bg-white"
              />
            </div>
          </section>
        </div>

        {/* Order Review Summary */}
        <aside className="lg:col-span-4 bg-white border border-[#E4DFD3] rounded-lg p-5 sticky top-28 space-y-4">
          <h2 className="text-base font-bold text-slate-900 pb-3 border-b border-slate-100">
            3. Order Review
          </h2>

          <ul className="divide-y divide-slate-100 max-h-60 overflow-y-auto">
            {cartItems.map((it) => (
              <li key={it.productId} className="py-2.5 flex justify-between gap-3 text-xs">
                <span className="text-slate-700 truncate">
                  {it.title} × {it.quantity}
                </span>
                <span className="font-mono-num font-semibold text-slate-900 shrink-0">
                  {formatINR(it.price * it.quantity)}
                </span>
              </li>
            ))}
          </ul>

          <dl className="pt-3 border-t border-[#E4DFD3] space-y-2 text-sm">
            <div className="flex justify-between">
              <dt className="text-slate-600">Subtotal</dt>
              <dd className="font-mono-num">{formatINR(liveTotals.subtotal)}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-slate-600">Delivery Fee</dt>
              <dd className="font-mono-num">
                {liveTotals.deliveryFee === 0 ? 'Free' : formatINR(liveTotals.deliveryFee)}
              </dd>
            </div>
            <div className="pt-2 border-t border-[#E4DFD3] flex justify-between text-base font-bold text-slate-900">
              <dt>Simulated Total</dt>
              <dd className="font-mono-num">{formatINR(liveTotals.grandTotal)}</dd>
            </div>
          </dl>

          <p className="text-[11px] text-slate-500 flex items-start gap-1.5">
            <Info className="w-3.5 h-3.5 shrink-0 mt-0.5 text-[#122D2B]" />
            <span>Prices and stock are revalidated on the server when you confirm.</span>
          </p>

          <button
            type="button"
            disabled={placingOrder || !selectedAddressId}
            onClick={handlePlaceOrder}
            className="w-full py-3 px-4 text-sm font-semibold bg-[#122D2B] text-[#F8F6EF] rounded-lg hover:bg-[#1A3E3B] disabled:bg-[#E4DFD3] disabled:text-[#52605D] transition-colors"
          >
            {placingOrder ? 'Placing Simulated Order...' : 'Place Simulated Test Order'}
          </button>
        </aside>
      </div>
    </main>
  );
}
