import {
  Check,
  Heart,
  MapPin,
  Minus,
  Plus,
  ShieldCheck,
  ShoppingCart,
  Star,
  Store,
  Truck,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { apiRequest } from '../api/client';
import { ProductCard } from '../components/ProductCard';
import { ProductImage } from '../components/ProductImage';
import { useStore } from '../store/useStore';
import type { Product, ProductReview } from '../types/marketplace';
import {
  checkPincodeDelivery,
  formatINR,
  type PincodeDeliveryEstimate,
} from '../utils/commerce';
import { recordRecentlyViewedProduct } from '../utils/recentlyViewed';

export function ProductDetailPage() {
  const { slug } = useParams<{ slug: string }>();
  const navigate = useNavigate();

  const user = useStore((s) => s.user);
  const addToCart = useStore((s) => s.addToCart);
  const toggleWishlist = useStore((s) => s.toggleWishlist);
  const wishlistIds = useStore((s) => s.wishlistIds);
  const showToast = useStore((s) => s.showToast);

  const [product, setProduct] = useState<Product | null>(null);
  const [related, setRelated] = useState<Product[]>([]);
  const [reviews, setReviews] = useState<ProductReview[]>([]);
  const [selectedImg, setSelectedImg] = useState(0);
  const [qty, setQty] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);

  // Review form state
  const [revRating, setRevRating] = useState(5);
  const [revTitle, setRevTitle] = useState('');
  const [revBody, setRevBody] = useState('');
  const [submittingRev, setSubmittingRev] = useState(false);

  // Delivery pincode check
  const [pincode, setPincode] = useState('');
  const [pincodeResult, setPincodeResult] = useState<PincodeDeliveryEstimate | null>(null);

  async function loadProduct() {
    if (!slug) return;
    setLoading(true);
    setError(null);
    setSelectedImg(0);
    setQty(1);
    try {
      const { data } = await apiRequest<{ product: Product; related: Product[] }>(
        `/products/${encodeURIComponent(slug)}`
      );
      setProduct(data.product);
      setRelated(data.related);
      recordRecentlyViewedProduct(data.product);
      const revRes = await apiRequest<{ items: ProductReview[] }>(
        `/products/${encodeURIComponent(data.product.id)}/reviews`
      );
      setReviews(revRes.data.items);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Product could not be loaded.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadProduct();
  }, [slug]);

  if (loading) {
    return (
      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          <div className="lg:col-span-5 h-96 bg-white border border-[#E4DFD3] rounded-lg animate-pulse" />
          <div className="lg:col-span-7 h-96 bg-white border border-[#E4DFD3] rounded-lg animate-pulse" />
        </div>
      </main>
    );
  }

  if (error || !product) {
    return (
      <main className="max-w-3xl mx-auto px-4 sm:px-6 py-16 text-center">
        <h1 className="text-xl font-bold text-slate-900">Product Unavailable</h1>
        <p className="mt-2 text-sm text-slate-600">{error || 'This item was not found.'}</p>
        <Link
          to="/products"
          className="mt-5 inline-block px-5 py-2.5 text-sm font-semibold bg-[#122D2B] text-[#F8F6EF] rounded-lg hover:bg-[#1A3E3B]"
        >
          Back to Catalog
        </Link>
      </main>
    );
  }

  const isOutOfStock = product.stock <= 0;
  const isWishlisted = wishlistIds.includes(product.id);
  const maxSelectable = Math.min(10, Math.max(1, product.stock));

  async function handleAddToCart(redirectCheckout = false) {
    if (!product || isOutOfStock || adding) return;
    setAdding(true);
    try {
      await addToCart(product.id, qty);
      if (redirectCheckout) {
        navigate('/cart');
      }
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to add item.', 'error');
    } finally {
      setAdding(false);
    }
  }

  async function handleReviewSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!product || submittingRev) return;
    setSubmittingRev(true);
    try {
      const { data } = await apiRequest<{ review: ProductReview }>(
        `/products/${encodeURIComponent(product.id)}/reviews`,
        {
          method: 'POST',
          body: JSON.stringify({
            rating: revRating,
            title: revTitle,
            body: revBody,
          }),
        }
      );
      setReviews((prev) => [data.review, ...prev]);
      setRevTitle('');
      setRevBody('');
      showToast('Review submitted and rating updated.', 'success');
      await loadProduct();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to submit review.', 'error');
    } finally {
      setSubmittingRev(false);
    }
  }

  return (
    <main className="max-w-7xl mx-auto px-4 sm:px-6 py-6 space-y-12">
      {/* Breadcrumb */}
      <nav aria-label="Breadcrumb" className="text-xs text-slate-500 flex items-center gap-2 flex-wrap">
        <Link to="/" className="hover:text-[#122D2B]">
          Home
        </Link>
        <span aria-hidden="true">/</span>
        <Link to={`/products?category=${encodeURIComponent(product.categorySlug)}`} className="hover:text-[#122D2B]">
          {product.categoryName}
        </Link>
        <span aria-hidden="true">/</span>
        <span className="text-slate-900 font-medium truncate">{product.title}</span>
      </nav>

      {/* Main Product Split */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Gallery Left */}
        <div className="lg:col-span-5 lg:sticky lg:top-28 space-y-3">
          <div className="bg-white border border-[#E4DFD3] rounded-lg overflow-hidden p-2">
            <ProductImage
              src={product.images[selectedImg] || product.images[0]}
              alt={product.title}
              className="rounded"
            />
          </div>

          {product.images.length > 1 && (
            <div className="flex items-center gap-2.5 overflow-x-auto pb-1">
              {product.images.map((img, idx) => (
                <button
                  key={`${img}-${idx}`}
                  type="button"
                  onClick={() => setSelectedImg(idx)}
                  aria-label={`View image ${idx + 1} of ${product.title}`}
                  className={`w-20 shrink-0 rounded-lg overflow-hidden border-2 transition-colors ${
                    selectedImg === idx ? 'border-[#122D2B]' : 'border-[#E4DFD3] hover:border-[#C9A45D]'
                  }`}
                >
                  <ProductImage src={img} alt={`${product.title} view ${idx + 1}`} />
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Purchase Module Right */}
        <div className="lg:col-span-7 space-y-6">
          <div className="bg-white border border-[#E4DFD3] rounded-xl p-6 sm:p-7">
            <p className="text-xs font-bold text-[#B58E44] uppercase tracking-wider">
              {product.brand} <span aria-hidden="true">·</span> SKU: <span className="font-mono-num">{product.sku}</span>
            </p>
            <h1 className="mt-2 font-editorial text-2xl sm:text-3xl font-semibold text-[#12201E] text-balance">
              {product.title}
            </h1>

            <div className="mt-2.5 flex flex-wrap items-center gap-3 text-xs text-slate-600">
              <span className="inline-flex items-center gap-1 font-semibold text-slate-900 tabular-nums">
                <Star className="w-4 h-4 fill-[#C9A45D] text-[#C9A45D]" />
                {product.ratingAvg.toFixed(1)}
              </span>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums">{product.ratingCount} ratings</span>
              <span aria-hidden="true">·</span>
              <span className={isOutOfStock ? 'text-rose-700 font-semibold' : 'text-emerald-700 font-semibold'}>
                {isOutOfStock
                  ? 'Currently out of stock'
                  : product.stock <= 5
                    ? `Low stock (${product.stock} left)`
                    : `In stock (${product.stock} available)`}
              </span>
            </div>

            <div className="mt-5 pt-5 border-t border-slate-100">
              <div className="flex items-baseline gap-3 flex-wrap">
                <span className="text-2xl sm:text-3xl font-extrabold text-slate-900 font-mono-num">
                  {formatINR(product.price)}
                </span>
                {product.mrp > product.price && (
                  <span className="text-sm text-slate-400 line-through font-mono-num">
                    MRP {formatINR(product.mrp)}
                  </span>
                )}
                {product.discountPercent > 0 && (
                  <span className="text-sm font-bold text-emerald-700 tabular-nums">
                    {product.discountPercent}% off
                  </span>
                )}
              </div>
              <p className="mt-1 text-xs text-slate-500">
                Inclusive of demo catalog pricing · Free standard demo delivery above ₹499
              </p>
            </div>

            {/* Quantity & Actions */}
            <div className="mt-6 flex flex-wrap items-center gap-3">
              <div className="inline-flex items-center border border-[#E4DFD3] rounded-md bg-slate-50">
                <button
                  type="button"
                  disabled={qty <= 1 || isOutOfStock}
                  onClick={() => setQty((q) => Math.max(1, q - 1))}
                  aria-label="Decrease quantity"
                  className="p-2.5 text-slate-700 hover:bg-slate-100 disabled:opacity-40"
                >
                  <Minus className="w-4 h-4" />
                </button>
                <span className="px-4 text-sm font-semibold font-mono-num" aria-live="polite">
                  {qty}
                </span>
                <button
                  type="button"
                  disabled={qty >= maxSelectable || isOutOfStock}
                  onClick={() => setQty((q) => Math.min(maxSelectable, q + 1))}
                  aria-label="Increase quantity"
                  className="p-2.5 text-slate-700 hover:bg-slate-100 disabled:opacity-40"
                >
                  <Plus className="w-4 h-4" />
                </button>
              </div>

              <button
                type="button"
                disabled={isOutOfStock || adding}
                onClick={() => handleAddToCart(false)}
                className="flex-1 min-w-[160px] inline-flex items-center justify-center gap-2 px-5 py-3 text-sm font-semibold rounded-lg bg-[#122D2B] text-[#F8F6EF] hover:bg-[#1A3E3B] disabled:bg-[#E4DFD3] disabled:text-[#52605D] transition-colors"
              >
                <ShoppingCart className="w-4 h-4" />
                {isOutOfStock ? 'Out of Stock' : adding ? 'Adding...' : 'Add to Cart'}
              </button>

              <button
                type="button"
                disabled={isOutOfStock || adding}
                onClick={() => handleAddToCart(true)}
                className="px-5 py-3 text-sm font-bold rounded-lg bg-[#C9A45D] text-[#12201E] hover:bg-[#B58E44] disabled:bg-[#E4DFD3] disabled:text-[#52605D] transition-colors whitespace-nowrap"
              >
                Buy Now (Demo)
              </button>

              <button
                type="button"
                onClick={() => toggleWishlist(product.id)}
                aria-label={isWishlisted ? 'Remove from wishlist' : 'Save to wishlist'}
                className={`p-3 rounded-md border transition-colors ${
                  isWishlisted
                    ? 'border-rose-200 bg-rose-50 text-rose-600'
                    : 'border-[#E4DFD3] bg-white text-slate-600 hover:text-rose-600'
                }`}
              >
                <Heart className={`w-5 h-5 ${isWishlisted ? 'fill-rose-600' : ''}`} />
              </button>
            </div>

            {/* Seller & Delivery Estimate + Pincode Checker */}
            <div className="mt-6 pt-5 border-t border-slate-100 grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs text-slate-600">
              <div className="flex items-start gap-2.5">
                <Truck className="w-4 h-4 text-[#122D2B] shrink-0 mt-0.5" />
                <div className="flex-1 min-w-0">
                  <p className="font-semibold text-slate-900">Delivery &amp; Pincode Check</p>
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      setPincodeResult(checkPincodeDelivery(pincode));
                    }}
                    className="mt-1.5 flex items-center gap-1.5"
                  >
                    <div className="relative flex-1 max-w-[160px]">
                      <MapPin className="w-3.5 h-3.5 text-slate-400 absolute left-2 top-2 pointer-events-none" />
                      <input
                        type="text"
                        inputMode="numeric"
                        maxLength={6}
                        value={pincode}
                        onChange={(e) => setPincode(e.target.value.replace(/[^0-9]/g, ''))}
                        placeholder="Enter pincode"
                        aria-label="Check delivery pincode"
                        className="w-full pl-7 pr-2 py-1.5 text-xs border border-[#E4DFD3] rounded bg-[#F8F6EF] focus:bg-white focus:border-[#122D2B] focus:outline-none font-mono-num"
                      />
                    </div>
                    <button
                      type="submit"
                      className="px-2.5 py-1.5 text-xs font-bold text-[#122D2B] hover:bg-[#F2EFE7] rounded transition-colors"
                    >
                      Check
                    </button>
                  </form>
                  {pincodeResult ? (
                    pincodeResult.valid ? (
                      <p className="mt-1.5 text-emerald-700 font-medium">
                        {pincodeResult.estimatedText}
                      </p>
                    ) : (
                      <p className="mt-1.5 text-rose-700 font-medium">{pincodeResult.error}</p>
                    )
                  ) : (
                    <p className="mt-1.5">{product.deliveryNote}</p>
                  )}
                </div>
              </div>
              <div className="flex items-start gap-2.5">
                <Store className="w-4 h-4 text-[#122D2B] shrink-0 mt-0.5" />
                <div>
                  <p className="font-semibold text-slate-900">Sold By</p>
                  <p className="mt-0.5">{product.sellerName}</p>
                  <p className="mt-0.5 text-slate-500">7-day simulated replacement policy</p>
                </div>
              </div>
            </div>
          </div>

          {/* Description, Highlights & Specs */}
          <div className="bg-white border border-[#E4DFD3] rounded-lg p-6 space-y-6">
            <div>
              <h2 className="text-base font-bold text-slate-900">Product Description</h2>
              <p className="mt-2 text-sm text-slate-600 leading-relaxed">{product.description}</p>
            </div>

            {product.highlights.length > 0 && (
              <div className="pt-5 border-t border-slate-100">
                <h2 className="text-base font-bold text-slate-900 mb-3">Key Highlights</h2>
                <ul className="space-y-2">
                  {product.highlights.map((h) => (
                    <li key={h} className="flex items-start gap-2 text-sm text-slate-700">
                      <Check className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
                      <span>{h}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {product.specifications.length > 0 && (
              <div className="pt-5 border-t border-slate-100">
                <h2 className="text-base font-bold text-slate-900 mb-3">Specifications</h2>
                <dl className="divide-y divide-slate-100 border border-[#E4DFD3] rounded-md">
                  {product.specifications.map((spec) => (
                    <div
                      key={spec.key}
                      className="grid grid-cols-1 sm:grid-cols-3 gap-2 px-4 py-2.5 text-xs"
                    >
                      <dt className="font-semibold text-slate-500">{spec.key}</dt>
                      <dd className="sm:col-span-2 text-slate-900">{spec.value}</dd>
                    </div>
                  ))}
                </dl>
              </div>
            )}
          </div>

          {/* Customer Reviews */}
          <section id="reviews" className="bg-white border border-[#E4DFD3] rounded-lg p-6 space-y-6">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-base font-bold text-slate-900">Customer Reviews</h2>
                <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
                  {product.ratingAvg.toFixed(1)} average from {product.ratingCount} ratings
                </p>
              </div>
            </div>

            {user ? (
              <form
                onSubmit={handleReviewSubmit}
                className="bg-slate-50 border border-[#E4DFD3] rounded-md p-4 space-y-3"
              >
                <h3 className="text-xs font-bold text-slate-900">Write a Review</h3>
                <div className="flex items-center gap-2">
                  <label htmlFor="rev-rating" className="text-xs text-slate-600">
                    Rating:
                  </label>
                  <select
                    id="rev-rating"
                    value={revRating}
                    onChange={(e) => setRevRating(Number(e.target.value))}
                    className="px-2 py-1 text-xs bg-white border border-[#E4DFD3] rounded"
                  >
                    <option value={5}>5 — Excellent</option>
                    <option value={4}>4 — Very Good</option>
                    <option value={3}>3 — Good</option>
                    <option value={2}>2 — Fair</option>
                    <option value={1}>1 — Poor</option>
                  </select>
                </div>
                <input
                  type="text"
                  required
                  minLength={3}
                  maxLength={120}
                  value={revTitle}
                  onChange={(e) => setRevTitle(e.target.value)}
                  placeholder="Review headline"
                  className="w-full px-3 py-2 text-xs bg-white border border-[#E4DFD3] rounded"
                />
                <textarea
                  required
                  minLength={10}
                  maxLength={1000}
                  rows={3}
                  value={revBody}
                  onChange={(e) => setRevBody(e.target.value)}
                  placeholder="Share your experience with build quality, value, and usability..."
                  className="w-full px-3 py-2 text-xs bg-white border border-[#E4DFD3] rounded"
                />
                <button
                  type="submit"
                  disabled={submittingRev}
                  className="px-4 py-2 text-xs font-semibold bg-[#122D2B] text-[#F8F6EF] rounded-lg hover:bg-[#1A3E3B] disabled:opacity-50"
                >
                  {submittingRev ? 'Submitting...' : 'Submit Review'}
                </button>
              </form>
            ) : (
              <p className="text-xs text-slate-600 bg-slate-50 border border-[#E4DFD3] rounded-md p-3">
                <Link to={`/login?returnTo=${encodeURIComponent(`/product/${product.slug}`)}`} className="text-[#122D2B] font-semibold hover:underline">
                  Sign in
                </Link>{' '}
                to post a verified customer review.
              </p>
            )}

            {reviews.length === 0 ? (
              <p className="text-sm text-slate-500">No reviews yet. Be the first to review this item.</p>
            ) : (
              <div className="divide-y divide-slate-100">
                {reviews.map((rev) => (
                  <article key={rev.id} className="py-4 first:pt-0 last:pb-0">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 text-xs">
                        <span className="inline-flex items-center gap-1 font-bold text-slate-900 tabular-nums">
                          <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                          {rev.rating}
                        </span>
                        <span className="font-semibold text-slate-900">{rev.title}</span>
                      </div>
                      <span className="text-[11px] text-slate-400">
                        {new Date(rev.createdAt).toLocaleDateString('en-IN')}
                      </span>
                    </div>
                    <p className="mt-1.5 text-sm text-slate-700 leading-relaxed">{rev.body}</p>
                    <p className="mt-1.5 text-xs text-slate-500 flex items-center gap-2">
                      <span>{rev.userName}</span>
                      {rev.isVerifiedPurchase && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="inline-flex items-center gap-1 text-emerald-700 font-medium">
                            <ShieldCheck className="w-3.5 h-3.5" />
                            Verified Buyer
                          </span>
                        </>
                      )}
                    </p>
                  </article>
                ))}
              </div>
            )}
          </section>
        </div>
      </div>

      {/* Related Products */}
      {related.length > 0 && (
        <section aria-label="Related products">
          <h2 className="text-lg font-bold text-slate-900 mb-4">Similar Products</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {related.map((p) => (
              <ProductCard key={p.id} product={p} />
            ))}
          </div>
        </section>
      )}
    </main>
  );
}
