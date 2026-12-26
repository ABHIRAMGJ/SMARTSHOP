import {
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Clock,
  ShieldCheck,
  Tag,
  Truck,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { apiRequest } from '../api/client';
import { ProductCard } from '../components/ProductCard';
import { ProductImage } from '../components/ProductImage';
import type { Banner, Category, Product } from '../types/marketplace';
import { readRecentlyViewedProducts } from '../utils/recentlyViewed';

interface HomePageProps {
  categories: Category[];
}

function pickVisuallyDiverse(items: Product[], count: number): Product[] {
  const seen = new Set<string>();
  const diverse: Product[] = [];
  const leftovers: Product[] = [];

  for (const item of items) {
    const thumb = item.images?.[0] || item.id;
    if (!seen.has(thumb)) {
      seen.add(thumb);
      diverse.push(item);
    } else {
      leftovers.push(item);
    }
    if (diverse.length >= count) break;
  }

  while (diverse.length < count && leftovers.length > 0) {
    diverse.push(leftovers.shift()!);
  }
  return diverse;
}

export function HomePage({ categories }: HomePageProps) {
  const [banners, setBanners] = useState<Banner[]>([]);
  const [heroIdx, setHeroIdx] = useState(0);
  const [electronics, setElectronics] = useState<Product[]>([]);
  const [topDeals, setTopDeals] = useState<Product[]>([]);
  const [lifestyle, setLifestyle] = useState<Product[]>([]);
  const [recentlyViewed, setRecentlyViewed] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  async function loadHomeData() {
    setLoading(true);
    setError(null);
    try {
      const [banRes, elecRes, dealsRes, lifeRes] = await Promise.all([
        apiRequest<{ items: Banner[] }>('/banners'),
        apiRequest<{ items: Product[] }>('/products?category=electronics&sort=popularity&limit=12'),
        apiRequest<{ items: Product[] }>('/products?minDiscount=20&sort=popularity&limit=12'),
        apiRequest<{ items: Product[] }>('/products?category=home-living&sort=rating&limit=12'),
      ]);
      setBanners(banRes.data.items);
      setElectronics(pickVisuallyDiverse(elecRes.data.items, 4));
      setTopDeals(pickVisuallyDiverse(dealsRes.data.items, 4));
      setLifestyle(pickVisuallyDiverse(lifeRes.data.items, 4));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load storefront catalog.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadHomeData();
    setRecentlyViewed(readRecentlyViewedProducts().slice(0, 4));
  }, []);

  const heroBanners = banners.filter((b) => b.placement === 'hero');
  const activeHero = heroBanners[heroIdx % Math.max(1, heroBanners.length)];

  return (
    <main className="max-w-7xl mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-12">
      {/* Section 1: Architectural Hero Showcase & Assurance Bar */}
      <section aria-label="Featured promotions" className="space-y-5">
        {loading ? (
          <div className="h-[340px] sm:h-[420px] rounded-2xl bg-[#E4DFD3]/60 animate-pulse" />
        ) : activeHero ? (
          <div className="relative rounded-2xl overflow-hidden bg-[#122D2B] border border-[#1A3E3B] shadow-lg">
            <div className="grid grid-cols-1 lg:grid-cols-12 items-stretch min-h-[360px] lg:min-h-[420px]">
              <div className="lg:col-span-5 p-7 sm:p-11 flex flex-col justify-center bg-[#122D2B] text-[#F8F6EF] relative overflow-hidden">
                <div
                  aria-hidden="true"
                  className="absolute -top-24 -left-24 w-72 h-72 rounded-full bg-[#C9A45D]/12 blur-3xl pointer-events-none"
                />
                <p className="relative text-xs font-bold uppercase tracking-[0.16em] text-[#C9A45D]">
                  SWAMI Curated Edit
                </p>
                <h1 className="relative mt-3 font-editorial text-3xl sm:text-4xl lg:text-[2.6rem] font-semibold tracking-tight leading-[1.12] text-balance text-[#F8F6EF]">
                  {activeHero.title}
                </h1>
                <p className="relative mt-3.5 text-sm sm:text-[15px] text-[#F8F6EF]/80 leading-relaxed max-w-md">
                  {activeHero.subtitle}
                </p>
                <div className="relative mt-7 flex flex-wrap items-center gap-3">
                  <Link
                    to={activeHero.targetRoute}
                    className="inline-flex items-center gap-2 px-5 py-3 text-sm font-bold rounded-lg bg-[#C9A45D] text-[#12201E] hover:bg-[#B58E44] transition-colors whitespace-nowrap"
                  >
                    {activeHero.ctaLabel}
                    <ArrowRight className="w-4 h-4" />
                  </Link>
                  <Link
                    to="/products"
                    className="px-4 py-3 text-sm font-semibold text-[#F8F6EF] border border-[#F8F6EF]/25 rounded-lg hover:bg-[#1A3E3B] transition-colors whitespace-nowrap"
                  >
                    Explore All
                  </Link>
                </div>
              </div>

              <div className="lg:col-span-7 relative min-h-[240px] lg:min-h-[420px] bg-[#1A3E3B]">
                <img
                  src={activeHero.imageUrl}
                  alt={activeHero.title}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
                <div
                  aria-hidden="true"
                  className="hidden lg:block absolute inset-y-0 left-0 w-16 bg-gradient-to-r from-[#122D2B] to-transparent pointer-events-none"
                />
              </div>
            </div>

            {heroBanners.length > 1 && (
              <div className="absolute bottom-4 right-4 flex items-center gap-2">
                <span className="px-2.5 py-1 rounded-md bg-[#122D2B]/80 backdrop-blur-sm text-[11px] font-mono-num text-[#F8F6EF]">
                  {(heroIdx % heroBanners.length) + 1} / {heroBanners.length}
                </span>
                <button
                  type="button"
                  onClick={() => setHeroIdx((i) => (i - 1 + heroBanners.length) % heroBanners.length)}
                  aria-label="Previous promotion"
                  className="w-8 h-8 rounded-lg bg-[#F8F6EF]/95 text-[#12201E] flex items-center justify-center hover:bg-white shadow-sm transition-colors"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setHeroIdx((i) => (i + 1) % heroBanners.length)}
                  aria-label="Next promotion"
                  className="w-8 h-8 rounded-lg bg-[#F8F6EF]/95 text-[#12201E] flex items-center justify-center hover:bg-white shadow-sm transition-colors"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            )}
          </div>
        ) : null}

        {/* Minimal Assurance Strip */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="bg-white border border-[#E4DFD3] rounded-xl p-4 flex items-start gap-3.5">
            <div className="p-2 rounded-lg bg-[#F2EFE7] text-[#122D2B] shrink-0">
              <Truck className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-[#12201E]">Free Standard Demo Delivery</h2>
              <p className="text-xs text-[#52605D] mt-0.5 leading-relaxed">
                On cart subtotals of ₹499 or more across serviceable Indian pincodes.
              </p>
            </div>
          </div>
          <div className="bg-white border border-[#E4DFD3] rounded-xl p-4 flex items-start gap-3.5">
            <div className="p-2 rounded-lg bg-[#F2EFE7] text-[#122D2B] shrink-0">
              <Tag className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-[#12201E]">Transparent INR Pricing</h2>
              <p className="text-xs text-[#52605D] mt-0.5 leading-relaxed">
                Server-validated stock, clear MRP savings, and stored order snapshots.
              </p>
            </div>
          </div>
          <div className="bg-white border border-[#E4DFD3] rounded-xl p-4 flex items-start gap-3.5">
            <div className="p-2 rounded-lg bg-[#F2EFE7] text-[#122D2B] shrink-0">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-[#12201E]">Simulated Safe Checkout</h2>
              <p className="text-xs text-[#52605D] mt-0.5 leading-relaxed">
                Test complete order placement and live status timelines with zero card risk.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Section 2: Shop by Department */}
      {categories.length > 0 && (
        <section aria-label="Shop by category">
          <div className="flex items-end justify-between gap-4 mb-5">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#B58E44]">
                Departments
              </p>
              <h2 className="mt-1 font-editorial text-2xl sm:text-[1.65rem] font-semibold text-[#12201E]">
                Shop by Category
              </h2>
            </div>
            <Link
              to="/products"
              className="text-xs sm:text-sm font-bold text-[#122D2B] hover:text-[#B58E44] inline-flex items-center gap-1 transition-colors whitespace-nowrap"
            >
              View full catalog
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
            {categories.map((cat) => (
              <Link
                key={cat.id}
                to={`/products?category=${encodeURIComponent(cat.slug)}`}
                className="bg-white border border-[#E4DFD3] rounded-xl p-3 hover:border-[#C9A45D] hover:shadow-sm transition-all group flex items-center gap-4"
              >
                <div className="w-20 shrink-0 rounded-lg overflow-hidden">
                  <ProductImage
                    src={cat.imageUrl}
                    alt={cat.name}
                    className="group-hover:scale-[1.04]"
                  />
                </div>
                <div className="min-w-0">
                  <p className="text-sm font-bold text-[#12201E] group-hover:text-[#122D2B] leading-snug">
                    {cat.name}
                  </p>
                  <p className="text-xs text-[#52605D] font-mono-num mt-1">
                    {cat.productCount ?? 0} curated items
                  </p>
                </div>
              </Link>
            ))}
          </div>
        </section>
      )}

      {error && (
        <div className="bg-rose-50 border border-rose-200 rounded-xl p-4 flex items-center justify-between gap-4">
          <p className="text-sm text-rose-800">{error}</p>
          <button
            type="button"
            onClick={loadHomeData}
            className="px-3.5 py-1.5 text-xs font-semibold bg-rose-700 text-white rounded-lg hover:bg-rose-800"
          >
            Retry
          </button>
        </div>
      )}

      {/* Section 3: Curated Collections & Deals */}
      <div className="space-y-12 pt-2 border-t border-[#E4DFD3]">
        {/* Top Value Deals (20%+ off) */}
        <section aria-label="Value deals">
          <div className="flex items-end justify-between gap-4 mb-5">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#B58E44]">
                Best Savings
              </p>
              <h2 className="mt-1 font-editorial text-2xl sm:text-[1.65rem] font-semibold text-[#12201E]">
                Top Value Deals
              </h2>
              <p className="text-xs text-[#52605D] mt-0.5">
                20% or higher savings on verified in-stock items
              </p>
            </div>
            <Link
              to="/products?minDiscount=20"
              className="text-xs sm:text-sm font-bold text-[#122D2B] hover:text-[#B58E44] inline-flex items-center gap-1 whitespace-nowrap transition-colors"
            >
              See all deals
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          {loading ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {Array.from({ length: 4 }).map((_, i) => (
                <div key={i} className="h-80 bg-white border border-[#E4DFD3] rounded-xl animate-pulse" />
              ))}
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {topDeals.slice(0, 4).map((p) => (
                <ProductCard key={p.id} product={p} />
              ))}
            </div>
          )}
        </section>

        {/* Flagship Electronics */}
        <section aria-label="Flagship Electronics">
          <div className="flex items-end justify-between gap-4 mb-5">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#B58E44]">
                Tech &amp; Audio
              </p>
              <h2 className="mt-1 font-editorial text-2xl sm:text-[1.65rem] font-semibold text-[#12201E]">
                Popular in Electronics
              </h2>
              <p className="text-xs text-[#52605D] mt-0.5">
                Studio audio, laptops, 5G phones, and precision wearables
              </p>
            </div>
            <Link
              to="/products?category=electronics"
              className="text-xs sm:text-sm font-bold text-[#122D2B] hover:text-[#B58E44] inline-flex items-center gap-1 whitespace-nowrap transition-colors"
            >
              Shop Electronics
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          {loading ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {Array.from({ length: 4 }).map((_, i) => (
                <div key={i} className="h-80 bg-white border border-[#E4DFD3] rounded-xl animate-pulse" />
              ))}
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {electronics.map((p) => (
                <ProductCard key={p.id} product={p} />
              ))}
            </div>
          )}
        </section>

        {/* Home & Living */}
        {lifestyle.length > 0 && (
          <section aria-label="Home and Living favorites">
            <div className="flex items-end justify-between gap-4 mb-5">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#B58E44]">
                  Crafted Spaces
                </p>
                <h2 className="mt-1 font-editorial text-2xl sm:text-[1.65rem] font-semibold text-[#12201E]">
                  Home &amp; Living Favorites
                </h2>
                <p className="text-xs text-[#52605D] mt-0.5">
                  Highest-rated lighting, bath linens, cookware, and ceramics
                </p>
              </div>
              <Link
                to="/products?category=home-living"
                className="text-xs sm:text-sm font-bold text-[#122D2B] hover:text-[#B58E44] inline-flex items-center gap-1 whitespace-nowrap transition-colors"
              >
                Explore Home
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {lifestyle.map((p) => (
                <ProductCard key={p.id} product={p} />
              ))}
            </div>
          </section>
        )}

        {/* Recently Viewed (Populated from genuine local product history) */}
        {recentlyViewed.length > 0 && (
          <section aria-label="Recently viewed products" className="pt-8 border-t border-[#E4DFD3]">
            <div className="flex items-end justify-between gap-4 mb-5">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#B58E44] inline-flex items-center gap-1">
                  <Clock className="w-3 h-3" />
                  Your Browsing History
                </p>
                <h2 className="mt-1 font-editorial text-2xl sm:text-[1.65rem] font-semibold text-[#12201E]">
                  Recently Viewed
                </h2>
              </div>
              <Link
                to="/products"
                className="text-xs sm:text-sm font-bold text-[#122D2B] hover:text-[#B58E44] inline-flex items-center gap-1 whitespace-nowrap transition-colors"
              >
                Continue exploring
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {recentlyViewed.map((p) => (
                <ProductCard key={p.id} product={p} />
              ))}
            </div>
          </section>
        )}
      </div>
    </main>
  );
}
