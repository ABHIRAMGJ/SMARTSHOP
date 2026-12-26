import {
  Heart,
  Search,
  ShoppingCart,
  User as UserIcon,
  X,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { apiRequest } from '../api/client';
import { useStore } from '../store/useStore';
import type { Category } from '../types/marketplace';
import { formatINR } from '../utils/commerce';
import { SwamiLogo } from './SwamiLogo';

interface SuggestionPayload {
  products: {
    id: string;
    title: string;
    slug: string;
    brand: string;
    price: number;
    categoryName: string;
    imageUrl: string;
  }[];
  categories: { name: string; slug: string }[];
  brands: string[];
}

interface NavbarProps {
  categories: Category[];
}

export function Navbar({ categories }: NavbarProps) {
  const navigate = useNavigate();
  const location = useLocation();
  const user = useStore((s) => s.user);
  const cartTotals = useStore((s) => s.cartTotals);
  const wishlistIds = useStore((s) => s.wishlistIds);

  const [query, setQuery] = useState('');
  const [suggestions, setSuggestions] = useState<SuggestionPayload | null>(null);
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const searchBoxRef = useRef<HTMLDivElement>(null);

  const activeCategorySlug = new URLSearchParams(location.search).get('category') || '';

  // Sync search bar value with ?q= when navigating to /products
  useEffect(() => {
    const params = new URLSearchParams(location.search);
    const q = params.get('q') || '';
    setQuery(q);
  }, [location.search]);

  // Debounced server-side suggestions
  useEffect(() => {
    const trimmed = query.trim();
    if (trimmed.length < 2) {
      setSuggestions(null);
      return;
    }

    const timer = setTimeout(async () => {
      try {
        const { data } = await apiRequest<SuggestionPayload>(
          `/products/suggestions?q=${encodeURIComponent(trimmed)}`
        );
        setSuggestions(data);
      } catch {
        setSuggestions(null);
      }
    }, 220);

    return () => clearTimeout(timer);
  }, [query]);

  // Close suggestions on outside click
  useEffect(() => {
    function handleOutside(e: MouseEvent) {
      if (searchBoxRef.current && !searchBoxRef.current.contains(e.target as Node)) {
        setDropdownOpen(false);
      }
    }
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  function handleSearchSubmit(e: React.FormEvent) {
    e.preventDefault();
    setDropdownOpen(false);
    const trimmed = query.trim();
    navigate(trimmed ? `/products?q=${encodeURIComponent(trimmed)}` : '/products');
  }

  const isAdminRoute = location.pathname.startsWith('/admin');
  const hasSuggestions =
    suggestions &&
    (suggestions.products.length > 0 ||
      suggestions.categories.length > 0 ||
      suggestions.brands.length > 0);

  return (
    <header className="sticky top-0 z-40 bg-[#122D2B] text-[#F8F6EF] shadow-sm">
      <div className="max-w-7xl mx-auto px-3 sm:px-6">
        <div className="h-16 sm:h-[70px] flex items-center justify-between gap-2 sm:gap-5 md:gap-8">
          {/* Zone 1: SWAMI Brand Wordmark */}
          <Link
            to="/"
            aria-label="SWAMI Home — Shop smart. Live well."
            className="inline-flex items-center shrink-0 rounded-md py-1 focus-visible:outline-[#C9A45D]"
          >
            <SwamiLogo variant="horizontal" theme="light" showTagline size="md" />
          </Link>

          {/* Zone 2: Live Server Search Bar (Desktop) */}
          <div ref={searchBoxRef} className="hidden md:block flex-1 max-w-xl relative">
            <form onSubmit={handleSearchSubmit} role="search" aria-label="Search marketplace">
              <div className="relative flex items-center">
                <Search className="w-4 h-4 text-[#52605D] absolute left-3.5 pointer-events-none" />
                <input
                  type="search"
                  value={query}
                  onFocus={() => setDropdownOpen(true)}
                  onChange={(e) => {
                    setQuery(e.target.value);
                    setDropdownOpen(true);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Escape') setDropdownOpen(false);
                  }}
                  placeholder="Search electronics, linen shirts, cookware, brands..."
                  aria-label="Search products, brands, and categories"
                  className="w-full h-10 pl-10 pr-24 text-sm bg-[#F8F6EF] border border-[#E4DFD3]/80 rounded-lg text-[#12201E] placeholder:text-[#52605D]/80 focus:bg-white focus:border-[#C9A45D] focus:outline-none transition-colors"
                />
                {query && (
                  <button
                    type="button"
                    onClick={() => {
                      setQuery('');
                      setSuggestions(null);
                    }}
                    aria-label="Clear search query"
                    className="absolute right-[72px] p-1 text-[#52605D] hover:text-[#12201E]"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
                <button
                  type="submit"
                  className="absolute right-1.5 px-3 py-1.5 text-xs font-bold bg-[#C9A45D] text-[#12201E] rounded-md hover:bg-[#B58E44] transition-colors whitespace-nowrap"
                >
                  Search
                </button>
              </div>
            </form>

            {dropdownOpen && hasSuggestions && (
              <div className="absolute left-0 right-0 top-12 bg-white text-[#12201E] border border-[#E4DFD3] rounded-xl shadow-xl overflow-hidden z-50">
                {suggestions.categories.length > 0 && (
                  <div className="px-3.5 py-2.5 border-b border-[#E4DFD3] bg-[#F8F6EF]">
                    <p className="text-[11px] font-semibold text-[#52605D] uppercase tracking-wider mb-1">
                      Categories
                    </p>
                    <div className="flex flex-wrap gap-x-3 gap-y-1">
                      {suggestions.categories.map((cat) => (
                        <Link
                          key={cat.slug}
                          to={`/products?category=${encodeURIComponent(cat.slug)}`}
                          onClick={() => setDropdownOpen(false)}
                          className="text-xs font-semibold text-[#122D2B] hover:text-[#B58E44] hover:underline"
                        >
                          {cat.name}
                        </Link>
                      ))}
                    </div>
                  </div>
                )}

                {suggestions.brands.length > 0 && (
                  <div className="px-3.5 py-2 border-b border-[#E4DFD3] flex items-center gap-2.5 flex-wrap">
                    <span className="text-[11px] font-semibold text-[#52605D] uppercase tracking-wider">
                      Brands:
                    </span>
                    {suggestions.brands.map((b) => (
                      <Link
                        key={b}
                        to={`/products?brand=${encodeURIComponent(b)}`}
                        onClick={() => setDropdownOpen(false)}
                        className="text-xs text-[#12201E] hover:text-[#122D2B] font-semibold"
                      >
                        {b}
                      </Link>
                    ))}
                  </div>
                )}

                <ul className="divide-y divide-[#E4DFD3]/70">
                  {suggestions.products.map((p) => (
                    <li key={p.id}>
                      <Link
                        to={`/product/${p.slug}`}
                        onClick={() => setDropdownOpen(false)}
                        className="flex items-center justify-between gap-3 px-3.5 py-2.5 hover:bg-[#F8F6EF] transition-colors"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          {p.imageUrl && (
                            <img
                              src={p.imageUrl}
                              alt=""
                              referrerPolicy="no-referrer"
                              className="w-10 h-10 rounded-md object-cover border border-[#E4DFD3] bg-[#F2EFE7] shrink-0"
                            />
                          )}
                          <div className="min-w-0">
                            <p className="text-sm font-semibold text-[#12201E] truncate">{p.title}</p>
                            <p className="text-xs text-[#52605D] truncate">
                              {p.brand} <span aria-hidden="true">·</span> {p.categoryName}
                            </p>
                          </div>
                        </div>
                        <span className="text-xs font-bold text-[#122D2B] font-mono-num shrink-0">
                          {formatINR(p.price)}
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>

          {/* Zone 3: Navigation Actions */}
          <nav className="flex items-center gap-1 sm:gap-2.5 shrink-0" aria-label="Account and shopping">
            <Link
              to={user ? (user.role === 'admin' ? '/admin' : '/account') : '/login'}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs sm:text-sm font-medium text-[#F8F6EF]/90 hover:text-[#C9A45D] rounded-lg hover:bg-[#1A3E3B] transition-colors whitespace-nowrap shrink-0"
            >
              <UserIcon className="w-4 h-4" />
              <span className="max-w-[76px] sm:max-w-[100px] truncate">
                {user ? user.name.split(' ')[0] : 'Sign In'}
              </span>
            </Link>

            <Link
              to="/wishlist"
              aria-label={`Wishlist (${wishlistIds.length} items)`}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs sm:text-sm font-medium text-[#F8F6EF]/90 hover:text-[#C9A45D] rounded-lg hover:bg-[#1A3E3B] transition-colors whitespace-nowrap shrink-0"
            >
              <Heart className="w-4 h-4" />
              <span className="hidden lg:inline">Wishlist</span>
              {wishlistIds.length > 0 && (
                <span className="text-xs font-bold text-[#C9A45D] tabular-nums">
                  ({wishlistIds.length})
                </span>
              )}
            </Link>

            <Link
              to="/cart"
              aria-label={`Cart (${cartTotals.totalUnits} items)`}
              className="inline-flex items-center gap-1.5 px-3 sm:px-3.5 py-2 text-xs sm:text-sm font-bold bg-[#C9A45D] text-[#12201E] rounded-lg hover:bg-[#B58E44] transition-colors whitespace-nowrap shrink-0"
            >
              <ShoppingCart className="w-4 h-4" />
              <span className="hidden sm:inline">Cart</span>
              <span className="font-mono-num">({cartTotals.totalUnits})</span>
            </Link>
          </nav>
        </div>

        {/* Mobile Search Row */}
        {!isAdminRoute && (
          <form onSubmit={handleSearchSubmit} className="md:hidden pb-3" role="search">
            <div className="relative flex items-center">
              <Search className="w-4 h-4 text-[#52605D] absolute left-3 pointer-events-none" />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search products, brands..."
                aria-label="Search products"
                className="w-full h-9 pl-9 pr-16 text-sm bg-[#F8F6EF] border border-[#E4DFD3] rounded-lg text-[#12201E] placeholder:text-[#52605D] focus:bg-white focus:border-[#C9A45D] focus:outline-none"
              />
              <button
                type="submit"
                className="absolute right-1 px-2.5 py-1 text-xs font-bold bg-[#C9A45D] text-[#12201E] rounded-md"
              >
                Go
              </button>
            </div>
          </form>
        )}
      </div>

      {/* Category Strip (Storefront pages only) */}
      {!isAdminRoute && categories.length > 0 && (
        <div className="border-b border-[#E4DFD3] bg-[#F8F6EF] text-[#12201E]">
          <div className="max-w-7xl mx-auto px-4 sm:px-6">
            <nav
              aria-label="Marketplace categories"
              className="flex items-center gap-6 overflow-x-auto py-2.5 text-xs font-semibold text-[#52605D] no-scrollbar"
            >
              <Link
                to="/products"
                className={`whitespace-nowrap shrink-0 transition-colors hover:text-[#122D2B] ${
                  location.pathname === '/products' && !activeCategorySlug
                    ? 'text-[#122D2B] underline decoration-[#C9A45D] decoration-2 underline-offset-4'
                    : ''
                }`}
              >
                All Products
              </Link>
              {categories.map((cat) => {
                const isActive = activeCategorySlug === cat.slug;
                return (
                  <Link
                    key={cat.id}
                    to={`/products?category=${encodeURIComponent(cat.slug)}`}
                    className={`whitespace-nowrap shrink-0 transition-colors hover:text-[#122D2B] ${
                      isActive
                        ? 'text-[#122D2B] underline decoration-[#C9A45D] decoration-2 underline-offset-4'
                        : ''
                    }`}
                  >
                    {cat.name}
                  </Link>
                );
              })}
            </nav>
          </div>
        </div>
      )}
    </header>
  );
}
