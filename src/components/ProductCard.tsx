import { Heart, ShoppingCart, Star } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useStore } from '../store/useStore';
import type { Product } from '../types/marketplace';
import { formatINR } from '../utils/commerce';
import { ProductImage } from './ProductImage';

interface ProductCardProps {
  product: Product;
  layout?: 'grid' | 'list';
}

export function ProductCard({ product, layout = 'grid' }: ProductCardProps) {
  const addToCart = useStore((s) => s.addToCart);
  const toggleWishlist = useStore((s) => s.toggleWishlist);
  const wishlistIds = useStore((s) => s.wishlistIds);
  const showToast = useStore((s) => s.showToast);

  const [adding, setAdding] = useState(false);
  const isWishlisted = wishlistIds.includes(product.id);
  const isOutOfStock = product.stock <= 0;
  const isLowStock = product.stock > 0 && product.stock <= 5;

  async function handleAddToCart() {
    if (isOutOfStock || adding) return;
    setAdding(true);
    try {
      await addToCart(product.id, 1);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to add item.', 'error');
    } finally {
      setAdding(false);
    }
  }

  async function handleWishlist() {
    try {
      await toggleWishlist(product.id);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to update wishlist.', 'error');
    }
  }

  if (layout === 'list') {
    return (
      <article className="bg-white border border-[#E4DFD3] rounded-xl p-4 flex flex-col sm:flex-row gap-5 hover:border-[#C9A45D] transition-colors">
        <Link to={`/product/${product.slug}`} className="sm:w-56 shrink-0 rounded-lg overflow-hidden group">
          <ProductImage
            src={product.images[0]}
            alt={product.title}
            className="group-hover:scale-[1.03] transition-transform duration-300"
          />
        </Link>

        <div className="flex-1 min-w-0 flex flex-col justify-between gap-3">
          <div>
            <div className="flex items-center justify-between gap-3">
              <p className="text-xs text-[#52605D] font-medium truncate">
                {product.brand} <span aria-hidden="true">·</span> {product.categoryName}
              </p>
              <button
                type="button"
                onClick={handleWishlist}
                aria-label={isWishlisted ? `Remove ${product.title} from wishlist` : `Save ${product.title} to wishlist`}
                className="p-2 -m-1 rounded-lg text-[#52605D] hover:text-rose-600 hover:bg-[#F8F6EF] transition-colors"
              >
                <Heart className={`w-4 h-4 ${isWishlisted ? 'fill-rose-600 text-rose-600' : ''}`} />
              </button>
            </div>

            <Link
              to={`/product/${product.slug}`}
              className="mt-1 block text-base font-bold text-[#12201E] hover:text-[#122D2B] transition-colors line-clamp-2"
            >
              {product.title}
            </Link>

            <div className="mt-1.5 flex items-center gap-2 text-xs text-[#52605D]">
              <span className="inline-flex items-center gap-1 font-bold text-[#12201E] tabular-nums">
                <Star className="w-3.5 h-3.5 fill-[#C9A45D] text-[#C9A45D]" />
                {product.ratingAvg.toFixed(1)}
              </span>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums">{product.ratingCount} ratings</span>
              {isLowStock && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="text-amber-700 font-semibold">Only {product.stock} left</span>
                </>
              )}
              {isOutOfStock && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="text-rose-700 font-semibold">Out of stock</span>
                </>
              )}
            </div>

            {product.highlights.length > 0 && (
              <ul className="mt-2.5 space-y-1 text-xs text-[#52605D]">
                {product.highlights.slice(0, 2).map((h) => (
                  <li key={h} className="truncate">
                    • {h}
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-4 pt-3 border-t border-[#E4DFD3]/70">
            <div className="flex items-baseline gap-2.5">
              <span className="text-lg font-bold text-[#12201E] font-mono-num">
                {formatINR(product.price)}
              </span>
              {product.mrp > product.price && (
                <span className="text-xs text-[#52605D]/70 line-through font-mono-num">
                  {formatINR(product.mrp)}
                </span>
              )}
              {product.discountPercent > 0 && (
                <span className="text-xs font-bold text-emerald-800 tabular-nums">
                  {product.discountPercent}% off
                </span>
              )}
            </div>

            <button
              type="button"
              disabled={isOutOfStock || adding}
              onClick={handleAddToCart}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-lg bg-[#122D2B] text-[#F8F6EF] hover:bg-[#1A3E3B] disabled:bg-[#E4DFD3] disabled:text-[#52605D] transition-colors whitespace-nowrap shrink-0"
            >
              <ShoppingCart className="w-3.5 h-3.5" />
              {isOutOfStock ? 'Out of Stock' : adding ? 'Adding...' : 'Add to Cart'}
            </button>
          </div>
        </div>
      </article>
    );
  }

  return (
    <article className="bg-white border border-[#E4DFD3] rounded-xl overflow-hidden flex flex-col hover:border-[#C9A45D] hover:-translate-y-0.5 hover:shadow-md transition-all duration-200">
      <div className="relative">
        <Link to={`/product/${product.slug}`} className="block group">
          <ProductImage
            src={product.images[0]}
            alt={product.title}
            className="group-hover:scale-[1.03] transition-transform duration-300"
          />
        </Link>
        <button
          type="button"
          onClick={handleWishlist}
          aria-label={isWishlisted ? `Remove ${product.title} from wishlist` : `Save ${product.title} to wishlist`}
          className="absolute top-2.5 right-2.5 w-8 h-8 rounded-lg bg-white/95 backdrop-blur-sm border border-[#E4DFD3] flex items-center justify-center text-[#52605D] hover:text-rose-600 transition-colors"
        >
          <Heart className={`w-4 h-4 ${isWishlisted ? 'fill-rose-600 text-rose-600' : ''}`} />
        </button>
      </div>

      <div className="p-4 flex-1 flex flex-col justify-between gap-3">
        <div>
          <p className="text-[11px] font-medium text-[#52605D] truncate">
            {product.brand} <span aria-hidden="true">·</span> {product.categoryName}
          </p>

          <Link
            to={`/product/${product.slug}`}
            className="mt-1 block text-sm font-bold text-[#12201E] hover:text-[#122D2B] transition-colors line-clamp-2 min-h-[2.5rem]"
          >
            {product.title}
          </Link>

          <div className="mt-2 flex items-center gap-1.5 text-xs text-[#52605D]">
            <span className="inline-flex items-center gap-1 font-bold text-[#12201E] tabular-nums">
              <Star className="w-3.5 h-3.5 fill-[#C9A45D] text-[#C9A45D]" />
              {product.ratingAvg.toFixed(1)}
            </span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">{product.ratingCount}</span>
            {isLowStock && (
              <>
                <span aria-hidden="true">·</span>
                <span className="text-amber-700 font-semibold">Only {product.stock} left</span>
              </>
            )}
            {isOutOfStock && (
              <>
                <span aria-hidden="true">·</span>
                <span className="text-rose-700 font-semibold">Out of stock</span>
              </>
            )}
          </div>
        </div>

        <div className="pt-3 border-t border-[#E4DFD3]/70 flex items-center justify-between gap-2">
          <div className="min-w-0">
            <div className="flex items-baseline gap-1.5 flex-wrap">
              <span className="text-base font-bold text-[#12201E] font-mono-num">
                {formatINR(product.price)}
              </span>
              {product.mrp > product.price && (
                <span className="text-xs text-[#52605D]/70 line-through font-mono-num">
                  {formatINR(product.mrp)}
                </span>
              )}
            </div>
            {product.discountPercent > 0 ? (
              <p className="text-xs font-bold text-emerald-800 tabular-nums">
                {product.discountPercent}% off
              </p>
            ) : (
              <p className="text-xs text-[#52605D]/80">Best price</p>
            )}
          </div>

          <button
            type="button"
            disabled={isOutOfStock || adding}
            onClick={handleAddToCart}
            aria-label={`Add ${product.title} to cart`}
            className="px-3.5 py-2 text-xs font-semibold rounded-lg bg-[#122D2B] text-[#F8F6EF] hover:bg-[#1A3E3B] disabled:bg-[#E4DFD3] disabled:text-[#52605D] transition-colors whitespace-nowrap shrink-0"
          >
            {isOutOfStock ? 'Unavailable' : adding ? 'Adding' : 'Add'}
          </button>
        </div>
      </div>
    </article>
  );
}
