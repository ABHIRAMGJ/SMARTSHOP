import { ArrowRight, Minus, Plus, ShoppingBag, Trash2 } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { ProductImage } from '../components/ProductImage';
import { useStore } from '../store/useStore';
import { formatINR } from '../utils/commerce';

export function CartPage() {
  const navigate = useNavigate();
  const user = useStore((s) => s.user);
  const cartItems = useStore((s) => s.cartItems);
  const cartTotals = useStore((s) => s.cartTotals);
  const updateCartQty = useStore((s) => s.updateCartQty);
  const removeFromCart = useStore((s) => s.removeFromCart);

  if (cartItems.length === 0) {
    return (
      <main className="max-w-4xl mx-auto px-4 sm:px-6 py-16">
        <div className="bg-white border border-[#E4DFD3] rounded-xl p-10 text-center">
          <ShoppingBag className="w-10 h-10 text-[#C9A45D] mx-auto" />
          <h1 className="mt-3 font-editorial text-2xl font-semibold text-[#12201E]">Your cart is empty</h1>
          <p className="mt-1.5 text-sm text-[#52605D]">
            Explore curated electronics, linen fashion, home essentials, and everyday gear on SWAMI.
          </p>
          <Link
            to="/products"
            className="mt-5 inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold bg-[#122D2B] text-[#F8F6EF] rounded-lg hover:bg-[#1A3E3B]"
          >
            Browse Catalog
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
      </main>
    );
  }

  return (
    <main className="max-w-7xl mx-auto px-4 sm:px-6 py-6">
      <h1 className="text-xl sm:text-2xl font-bold text-slate-900 mb-6">
        Shopping Cart ({cartTotals.totalUnits} {cartTotals.totalUnits === 1 ? 'item' : 'items'})
      </h1>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Cart Items */}
        <div className="lg:col-span-8 space-y-3">
          {!user && (
            <div className="bg-[#F2EFE7] border border-[#C9A45D]/50 rounded-xl p-3.5 text-xs text-[#12201E] flex items-center justify-between gap-3">
              <span>
                Your guest cart is saved in this browser and will merge automatically when you sign in.
              </span>
              <Link to="/login?returnTo=/checkout" className="font-bold text-[#122D2B] underline whitespace-nowrap">
                Sign in
              </Link>
            </div>
          )}

          {cartItems.map((item) => (
            <article
              key={item.productId}
              className="bg-white border border-[#E4DFD3] rounded-lg p-4 flex flex-col sm:flex-row gap-4 items-start sm:items-center"
            >
              <Link to={`/product/${item.slug}`} className="w-28 shrink-0 rounded overflow-hidden">
                <ProductImage src={item.imageUrl} alt={item.title} />
              </Link>

              <div className="flex-1 min-w-0">
                <p className="text-xs text-slate-500">{item.brand}</p>
                <Link
                  to={`/product/${item.slug}`}
                  className="text-sm font-semibold text-[#12201E] hover:text-[#122D2B] line-clamp-2"
                >
                  {item.title}
                </Link>
                <div className="mt-1.5 flex items-baseline gap-2">
                  <span className="text-base font-bold text-slate-900 font-mono-num">
                    {formatINR(item.price)}
                  </span>
                  {item.mrp > item.price && (
                    <span className="text-xs text-slate-400 line-through font-mono-num">
                      {formatINR(item.mrp)}
                    </span>
                  )}
                  {item.discountPercent > 0 && (
                    <span className="text-xs font-semibold text-emerald-700">
                      {item.discountPercent}% off
                    </span>
                  )}
                </div>
                {item.stock <= 5 && item.stock > 0 && (
                  <p className="mt-1 text-xs text-amber-700 font-medium">
                    Only {item.stock} remaining in stock
                  </p>
                )}
              </div>

              <div className="flex items-center gap-3 self-end sm:self-center">
                <div className="inline-flex items-center border border-[#E4DFD3] rounded-md bg-slate-50">
                  <button
                    type="button"
                    onClick={() => updateCartQty(item.productId, item.quantity - 1)}
                    aria-label={`Decrease quantity of ${item.title}`}
                    className="p-2 text-slate-700 hover:bg-slate-100"
                  >
                    <Minus className="w-3.5 h-3.5" />
                  </button>
                  <span className="px-3 text-xs font-bold font-mono-num">{item.quantity}</span>
                  <button
                    type="button"
                    disabled={item.quantity >= item.stock}
                    onClick={() => updateCartQty(item.productId, item.quantity + 1)}
                    aria-label={`Increase quantity of ${item.title}`}
                    className="p-2 text-slate-700 hover:bg-slate-100 disabled:opacity-40"
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => removeFromCart(item.productId)}
                  aria-label={`Remove ${item.title} from cart`}
                  className="p-2 text-slate-400 hover:text-rose-600 rounded-md hover:bg-rose-50 transition-colors"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </article>
          ))}
        </div>

        {/* Summary Card */}
        <aside className="lg:col-span-4 bg-white border border-[#E4DFD3] rounded-lg p-5 sticky top-28 space-y-4">
          <h2 className="text-base font-bold text-slate-900 pb-3 border-b border-slate-100">
            Price Summary
          </h2>

          <dl className="space-y-2.5 text-sm">
            <div className="flex justify-between">
              <dt className="text-slate-600">Total MRP ({cartTotals.totalUnits} items)</dt>
              <dd className="font-mono-num text-slate-900">{formatINR(cartTotals.mrpTotal)}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-slate-600">Catalog Discount</dt>
              <dd className="font-mono-num text-emerald-700 font-semibold">
                −{formatINR(cartTotals.totalSavings)}
              </dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-slate-600">Standard Demo Delivery</dt>
              <dd className="font-mono-num text-slate-900">
                {cartTotals.deliveryFee === 0 ? 'Free' : formatINR(cartTotals.deliveryFee)}
              </dd>
            </div>
            <div className="pt-3 border-t border-[#E4DFD3] flex justify-between text-base font-bold text-slate-900">
              <dt>Total Payable (Demo)</dt>
              <dd className="font-mono-num">{formatINR(cartTotals.grandTotal)}</dd>
            </div>
          </dl>

          {cartTotals.totalSavings > 0 && (
            <p className="text-xs font-medium text-emerald-700 bg-emerald-50 border border-emerald-200 rounded px-3 py-2">
              You save {formatINR(cartTotals.totalSavings)} on this order.
            </p>
          )}

          <button
            type="button"
            onClick={() => {
              if (!user) {
                navigate('/login?returnTo=/checkout');
              } else {
                navigate('/checkout');
              }
            }}
            className="w-full py-3 px-4 text-sm font-semibold bg-[#122D2B] text-[#F8F6EF] rounded-lg hover:bg-[#1A3E3B] transition-colors flex items-center justify-center gap-2"
          >
            {user ? 'Proceed to Simulated Checkout' : 'Sign In to Checkout'}
            <ArrowRight className="w-4 h-4" />
          </button>
        </aside>
      </div>
    </main>
  );
}
