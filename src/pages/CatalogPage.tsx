import {
  ChevronLeft,
  ChevronRight,
  Filter,
  LayoutGrid,
  List,
  RotateCcw,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { apiRequest } from '../api/client';
import { ProductCard } from '../components/ProductCard';
import type {
  CatalogFacets,
  Category,
  PaginationMeta,
  Product,
} from '../types/marketplace';
import {
  buildCatalogQuery,
  formatINR,
  parseCatalogQuery,
  type CatalogFilterState,
  type SortOption,
} from '../utils/commerce';

interface CatalogPageProps {
  categories: Category[];
}

export function CatalogPage({ categories }: CatalogPageProps) {
  const [searchParams, setSearchParams] = useSearchParams();
  const filterState = parseCatalogQuery(searchParams.toString());

  const [products, setProducts] = useState<Product[]>([]);
  const [facets, setFacets] = useState<{
    brands: CatalogFacets['brands'];
    priceRange: CatalogFacets['priceRange'];
  }>({ brands: [], priceRange: { min: 0, max: 150000 } });
  const [pagination, setPagination] = useState<PaginationMeta>({
    page: 1,
    limit: 24,
    total: 0,
    totalPages: 1,
    hasNext: false,
    hasPrev: false,
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
  const [mobileFilterOpen, setMobileFilterOpen] = useState(false);

  // Local price inputs before applying
  const [minPriceInput, setMinPriceInput] = useState(
    filterState.minPrice !== undefined ? String(filterState.minPrice) : ''
  );
  const [maxPriceInput, setMaxPriceInput] = useState(
    filterState.maxPrice !== undefined ? String(filterState.maxPrice) : ''
  );

  useEffect(() => {
    setMinPriceInput(filterState.minPrice !== undefined ? String(filterState.minPrice) : '');
    setMaxPriceInput(filterState.maxPrice !== undefined ? String(filterState.maxPrice) : '');
  }, [filterState.minPrice, filterState.maxPrice]);

  const fetchProducts = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const qs = buildCatalogQuery(filterState);
      const { data, meta } = await apiRequest<{
        items: Product[];
        facets: { brands: CatalogFacets['brands']; priceRange: CatalogFacets['priceRange'] };
      }>(`/products${qs ? `?${qs}` : ''}`);
      setProducts(data.items);
      setFacets(data.facets);
      if (meta?.pagination) {
        setPagination(meta.pagination as PaginationMeta);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to fetch catalog products.');
    } finally {
      setLoading(false);
    }
  }, [searchParams]);

  useEffect(() => {
    fetchProducts();
  }, [fetchProducts]);

  function updateFilters(patch: Partial<CatalogFilterState>, resetPage = true) {
    const next: CatalogFilterState = {
      ...filterState,
      ...patch,
      page: resetPage ? 1 : patch.page ?? filterState.page,
    };
    const qs = buildCatalogQuery(next);
    setSearchParams(qs);
  }

  function resetAllFilters() {
    setMinPriceInput('');
    setMaxPriceInput('');
    setSearchParams('');
  }

  function applyPriceRange(e: React.FormEvent) {
    e.preventDefault();
    const min = minPriceInput.trim() === '' ? undefined : Math.max(0, Number(minPriceInput));
    const max = maxPriceInput.trim() === '' ? undefined : Math.max(0, Number(maxPriceInput));
    updateFilters({
      minPrice: min !== undefined && Number.isFinite(min) ? min : undefined,
      maxPrice: max !== undefined && Number.isFinite(max) ? max : undefined,
    });
  }

  const selectedBrands = filterState.brand
    ? filterState.brand.split(',').filter(Boolean)
    : [];

  function toggleBrand(brandName: string) {
    const exists = selectedBrands.includes(brandName);
    const nextBrands = exists
      ? selectedBrands.filter((b) => b !== brandName)
      : [...selectedBrands, brandName];
    updateFilters({ brand: nextBrands.length > 0 ? nextBrands.join(',') : undefined });
  }

  const activeCategory = categories.find((c) => c.slug === filterState.category);

  const hasActiveFilters = Boolean(
    filterState.q ||
      filterState.category ||
      filterState.brand ||
      filterState.minPrice !== undefined ||
      filterState.maxPrice !== undefined ||
      filterState.minRating ||
      filterState.inStock ||
      filterState.minDiscount
  );

  const FilterPanelContent = (
    <div className="space-y-6">
      <div className="flex items-center justify-between pb-3 border-b border-[#E4DFD3]">
        <span className="text-sm font-bold text-slate-900 flex items-center gap-2">
          <Filter className="w-4 h-4 text-[#122D2B]" />
          Filters
        </span>
        {hasActiveFilters && (
          <button
            type="button"
            onClick={resetAllFilters}
            className="text-xs font-semibold text-[#122D2B] hover:text-[#B58E44] inline-flex items-center gap-1"
          >
            <RotateCcw className="w-3 h-3" />
            Reset all
          </button>
        )}
      </div>

      {/* Category Filter */}
      <div>
        <h3 className="text-xs font-bold text-slate-900 mb-2.5">Category</h3>
        <div className="space-y-1">
          <button
            type="button"
            onClick={() => updateFilters({ category: undefined })}
            className={`w-full text-left px-2.5 py-1.5 rounded text-xs transition-colors ${
              !filterState.category
                ? 'bg-[#F2EFE7] text-[#122D2B] font-semibold'
                : 'text-slate-600 hover:bg-slate-50'
            }`}
          >
            All Categories
          </button>
          {categories.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => updateFilters({ category: cat.slug })}
              className={`w-full text-left px-2.5 py-1.5 rounded text-xs flex items-center justify-between transition-colors ${
                filterState.category === cat.slug
                  ? 'bg-[#F2EFE7] text-[#122D2B] font-semibold'
                  : 'text-slate-600 hover:bg-slate-50'
              }`}
            >
              <span className="truncate">{cat.name}</span>
              <span className="text-[11px] text-slate-400 tabular-nums">{cat.productCount}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Availability */}
      <div className="pt-4 border-t border-[#E4DFD3]/70">
        <h3 className="text-xs font-bold text-slate-900 mb-2.5">Availability</h3>
        <label className="flex items-center gap-2.5 text-xs text-slate-700 cursor-pointer">
          <input
            type="checkbox"
            checked={Boolean(filterState.inStock)}
            onChange={(e) => updateFilters({ inStock: e.target.checked ? true : undefined })}
            className="w-4 h-4 rounded border-[#E4DFD3] text-[#122D2B] focus:ring-[#C9A45D]"
          />
          <span>In stock only</span>
        </label>
      </div>

      {/* Price Range */}
      <div className="pt-4 border-t border-[#E4DFD3]/70">
        <h3 className="text-xs font-bold text-slate-900 mb-2.5">Price Range (INR)</h3>
        <form onSubmit={applyPriceRange} className="space-y-2">
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label htmlFor="min-price" className="sr-only">
                Minimum price
              </label>
              <input
                id="min-price"
                type="number"
                min={0}
                value={minPriceInput}
                onChange={(e) => setMinPriceInput(e.target.value)}
                placeholder={`Min ₹${facets.priceRange.min}`}
                className="w-full px-2.5 py-1.5 text-xs border border-[#E4DFD3] rounded bg-white text-slate-900 font-mono-num"
              />
            </div>
            <div>
              <label htmlFor="max-price" className="sr-only">
                Maximum price
              </label>
              <input
                id="max-price"
                type="number"
                min={0}
                value={maxPriceInput}
                onChange={(e) => setMaxPriceInput(e.target.value)}
                placeholder={`Max ₹${facets.priceRange.max}`}
                className="w-full px-2.5 py-1.5 text-xs border border-[#E4DFD3] rounded bg-white text-slate-900 font-mono-num"
              />
            </div>
          </div>
          <button
            type="submit"
            className="w-full py-1.5 text-xs font-semibold bg-slate-100 hover:bg-slate-200 text-slate-800 rounded transition-colors"
          >
            Apply Price
          </button>
        </form>
      </div>

      {/* Customer Rating */}
      <div className="pt-4 border-t border-[#E4DFD3]/70">
        <h3 className="text-xs font-bold text-slate-900 mb-2.5">Minimum Rating</h3>
        <div className="space-y-1.5">
          {[4.5, 4, 3].map((r) => (
            <label key={r} className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
              <input
                type="radio"
                name="minRating"
                checked={filterState.minRating === r}
                onChange={() => updateFilters({ minRating: r })}
                className="w-3.5 h-3.5 text-[#122D2B]"
              />
              <span className="tabular-nums">{r}★ &amp; above</span>
            </label>
          ))}
          {filterState.minRating && (
            <button
              type="button"
              onClick={() => updateFilters({ minRating: undefined })}
              className="text-[11px] text-[#122D2B] hover:underline mt-1"
            >
              Clear rating filter
            </button>
          )}
        </div>
      </div>

      {/* Discount */}
      <div className="pt-4 border-t border-[#E4DFD3]/70">
        <h3 className="text-xs font-bold text-slate-900 mb-2.5">Discount</h3>
        <div className="space-y-1.5">
          {[10, 20, 30].map((d) => (
            <label key={d} className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
              <input
                type="radio"
                name="minDiscount"
                checked={filterState.minDiscount === d}
                onChange={() => updateFilters({ minDiscount: d })}
                className="w-3.5 h-3.5 text-[#122D2B]"
              />
              <span className="tabular-nums">{d}% off or more</span>
            </label>
          ))}
          {filterState.minDiscount && (
            <button
              type="button"
              onClick={() => updateFilters({ minDiscount: undefined })}
              className="text-[11px] text-[#122D2B] hover:underline mt-1"
            >
              Clear discount
            </button>
          )}
        </div>
      </div>

      {/* Brand Facets */}
      {facets.brands.length > 0 && (
        <div className="pt-4 border-t border-[#E4DFD3]/70">
          <h3 className="text-xs font-bold text-slate-900 mb-2.5">Brand</h3>
          <div className="space-y-1.5 max-h-52 overflow-y-auto pr-1">
            {facets.brands.map((b) => (
              <label
                key={b.name}
                className="flex items-center justify-between gap-2 text-xs text-slate-700 cursor-pointer"
              >
                <span className="flex items-center gap-2 truncate">
                  <input
                    type="checkbox"
                    checked={selectedBrands.includes(b.name)}
                    onChange={() => toggleBrand(b.name)}
                    className="w-3.5 h-3.5 rounded border-slate-300 text-[#122D2B]"
                  />
                  <span className="truncate">{b.name}</span>
                </span>
                <span className="text-[11px] text-slate-400 tabular-nums">{b.count}</span>
              </label>
            ))}
          </div>
        </div>
      )}
    </div>
  );

  return (
    <main className="max-w-7xl mx-auto px-4 sm:px-6 py-6">
      {/* Breadcrumb */}
      <nav aria-label="Breadcrumb" className="text-xs text-slate-500 flex items-center gap-2 mb-4">
        <Link to="/" className="hover:text-[#122D2B]">
          Home
        </Link>
        <span aria-hidden="true">/</span>
        <Link to="/products" className="hover:text-[#122D2B]">
          Catalog
        </Link>
        {activeCategory && (
          <>
            <span aria-hidden="true">/</span>
            <span className="text-slate-900 font-medium">{activeCategory.name}</span>
          </>
        )}
      </nav>

      <div className="flex flex-col lg:flex-row gap-6 items-start">
        {/* Desktop Filter Sidebar */}
        <aside
          aria-label="Catalog filters"
          className="hidden lg:block w-64 shrink-0 bg-white border border-[#E4DFD3] rounded-lg p-4 sticky top-28"
        >
          {FilterPanelContent}
        </aside>

        {/* Mobile Filter Drawer */}
        {mobileFilterOpen && (
          <div className="fixed inset-0 z-50 lg:hidden flex">
            <div
              className="fixed inset-0 bg-slate-900/50"
              onClick={() => setMobileFilterOpen(false)}
              aria-hidden="true"
            />
            <div className="relative w-80 max-w-[85vw] bg-white h-full overflow-y-auto p-5 shadow-xl z-10">
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-base font-bold text-slate-900">Filter Products</h2>
                <button
                  type="button"
                  onClick={() => setMobileFilterOpen(false)}
                  aria-label="Close filters"
                  className="p-1.5 text-slate-500 hover:text-slate-900"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              {FilterPanelContent}
            </div>
          </div>
        )}

        {/* Main Product Results */}
        <div className="flex-1 min-w-0 w-full">
          <div className="bg-white border border-[#E4DFD3] rounded-lg p-4 mb-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h1 className="font-editorial text-xl sm:text-2xl font-semibold text-[#12201E]">
                {filterState.q
                  ? `Results for "${filterState.q}"`
                  : activeCategory
                    ? activeCategory.name
                    : 'All Marketplace Products'}
              </h1>
              <p className="text-xs text-slate-500 tabular-nums mt-0.5">
                Showing {products.length} of {pagination.total} verified items
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={() => setMobileFilterOpen(true)}
                className="lg:hidden inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold border border-[#E4DFD3] rounded-md bg-slate-50 text-slate-800"
              >
                <SlidersHorizontal className="w-3.5 h-3.5" />
                Filters
              </button>

              <label htmlFor="sort-select" className="text-xs text-slate-500 font-medium">
                Sort:
              </label>
              <select
                id="sort-select"
                value={filterState.sort || 'popularity'}
                onChange={(e) => updateFilters({ sort: e.target.value as SortOption })}
                className="px-2.5 py-1.5 text-xs font-medium bg-white border border-[#E4DFD3] rounded-md text-slate-800"
              >
                <option value="popularity">Popularity</option>
                <option value="price_asc">Price: Low to High</option>
                <option value="price_desc">Price: High to Low</option>
                <option value="rating">Customer Rating</option>
                <option value="newest">Newest Arrivals</option>
              </select>

              <div className="hidden sm:flex items-center border border-[#E4DFD3] rounded-md overflow-hidden">
                <button
                  type="button"
                  onClick={() => setViewMode('grid')}
                  aria-label="Grid view"
                  className={`p-1.5 ${viewMode === 'grid' ? 'bg-[#122D2B] text-[#F8F6EF]' : 'bg-white text-[#52605D]'}`}
                >
                  <LayoutGrid className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode('list')}
                  aria-label="List view"
                  className={`p-1.5 ${viewMode === 'list' ? 'bg-[#122D2B] text-[#F8F6EF]' : 'bg-white text-[#52605D]'}`}
                >
                  <List className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>

          {/* Active Filter Bar */}
          {hasActiveFilters && (
            <div className="flex flex-wrap items-center gap-2 mb-4 text-xs">
              <span className="text-slate-500">Active:</span>
              {filterState.q && (
                <button
                  type="button"
                  onClick={() => updateFilters({ q: undefined })}
                  className="inline-flex items-center gap-1 px-2.5 py-1 bg-slate-200/70 hover:bg-slate-200 rounded text-slate-800"
                >
                  Search: {filterState.q} <X className="w-3 h-3" />
                </button>
              )}
              {filterState.category && (
                <button
                  type="button"
                  onClick={() => updateFilters({ category: undefined })}
                  className="inline-flex items-center gap-1 px-2.5 py-1 bg-slate-200/70 hover:bg-slate-200 rounded text-slate-800"
                >
                  Category: {activeCategory?.name || filterState.category} <X className="w-3 h-3" />
                </button>
              )}
              {(filterState.minPrice !== undefined || filterState.maxPrice !== undefined) && (
                <button
                  type="button"
                  onClick={() => updateFilters({ minPrice: undefined, maxPrice: undefined })}
                  className="inline-flex items-center gap-1 px-2.5 py-1 bg-slate-200/70 hover:bg-slate-200 rounded text-slate-800 font-mono-num"
                >
                  {formatINR(filterState.minPrice ?? 0)} –{' '}
                  {filterState.maxPrice !== undefined ? formatINR(filterState.maxPrice) : 'Any'}{' '}
                  <X className="w-3 h-3" />
                </button>
              )}
              {filterState.inStock && (
                <button
                  type="button"
                  onClick={() => updateFilters({ inStock: undefined })}
                  className="inline-flex items-center gap-1 px-2.5 py-1 bg-slate-200/70 hover:bg-slate-200 rounded text-slate-800"
                >
                  In stock <X className="w-3 h-3" />
                </button>
              )}
              <button
                type="button"
                onClick={resetAllFilters}
                className="text-[#122D2B] font-semibold hover:underline ml-1"
              >
                Clear all
              </button>
            </div>
          )}

          {error && (
            <div className="bg-rose-50 border border-rose-200 rounded-lg p-5 mb-4 flex items-center justify-between">
              <p className="text-sm text-rose-800">{error}</p>
              <button
                type="button"
                onClick={fetchProducts}
                className="px-3 py-1.5 text-xs font-semibold bg-rose-700 text-white rounded-md"
              >
                Retry
              </button>
            </div>
          )}

          {loading ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
              {Array.from({ length: 6 }).map((_, i) => (
                <div key={i} className="h-80 bg-white border border-[#E4DFD3] rounded-lg animate-pulse" />
              ))}
            </div>
          ) : products.length === 0 ? (
            <div className="bg-white border border-[#E4DFD3] rounded-lg p-12 text-center">
              <h2 className="text-base font-bold text-slate-900">No matching products found</h2>
              <p className="mt-1 text-sm text-slate-500">
                Try broadening your price range, clearing brand filters, or resetting search terms.
              </p>
              <button
                type="button"
                onClick={resetAllFilters}
                className="mt-4 px-4 py-2 text-xs font-semibold bg-[#122D2B] text-[#F8F6EF] rounded-lg hover:bg-[#1A3E3B]"
              >
                Reset All Filters
              </button>
            </div>
          ) : (
            <>
              <div
                className={
                  viewMode === 'list'
                    ? 'space-y-3'
                    : 'grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4'
                }
              >
                {products.map((p) => (
                  <ProductCard key={p.id} product={p} layout={viewMode} />
                ))}
              </div>

              {/* Pagination */}
              {pagination.totalPages > 1 && (
                <nav
                  aria-label="Catalog pagination"
                  className="mt-8 flex items-center justify-between bg-white border border-[#E4DFD3] rounded-lg px-4 py-3"
                >
                  <button
                    type="button"
                    disabled={!pagination.hasPrev}
                    onClick={() => updateFilters({ page: pagination.page - 1 }, false)}
                    className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold rounded border border-[#E4DFD3] text-slate-700 hover:bg-slate-50 disabled:opacity-40"
                  >
                    <ChevronLeft className="w-4 h-4" />
                    Previous
                  </button>

                  <span className="text-xs text-slate-600 font-mono-num">
                    Page {pagination.page} of {pagination.totalPages}
                  </span>

                  <button
                    type="button"
                    disabled={!pagination.hasNext}
                    onClick={() => updateFilters({ page: pagination.page + 1 }, false)}
                    className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold rounded border border-[#E4DFD3] text-slate-700 hover:bg-slate-50 disabled:opacity-40"
                  >
                    Next
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </nav>
              )}
            </>
          )}
        </div>
      </div>
    </main>
  );
}
