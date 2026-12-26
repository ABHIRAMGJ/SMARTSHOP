import { Edit3, Plus, Search, Trash2, Upload, X } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { apiRequest } from '../../api/client';
import { ProductImage } from '../../components/ProductImage';
import { useStore } from '../../store/useStore';
import type { Category, PaginationMeta, Product } from '../../types/marketplace';
import { formatINR } from '../../utils/commerce';

interface AdminProductsProps {
  categories: Category[];
}

export function AdminProducts({ categories }: AdminProductsProps) {
  const showToast = useStore((s) => s.showToast);

  const [products, setProducts] = useState<Product[]>([]);
  const [pagination, setPagination] = useState<PaginationMeta>({
    page: 1,
    limit: 15,
    total: 0,
    totalPages: 1,
    hasNext: false,
    hasPrev: false,
  });
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);

  // Modal state
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Product | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<Product | null>(null);

  // Form fields
  const [title, setTitle] = useState('');
  const [sku, setSku] = useState('');
  const [brand, setBrand] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [price, setPrice] = useState('999');
  const [mrp, setMrp] = useState('1299');
  const [stock, setStock] = useState('25');
  const [description, setDescription] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [highlightsText, setHighlightsText] = useState('');
  const [isFeatured, setIsFeatured] = useState(false);
  const [isActive, setIsActive] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);

  const loadProducts = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams({
        page: String(page),
        limit: '15',
        status: statusFilter,
      });
      if (search.trim()) qs.set('q', search.trim());
      const { data, meta } = await apiRequest<{ items: Product[] }>(
        `/admin/products?${qs.toString()}`
      );
      setProducts(data.items);
      if (meta?.pagination) setPagination(meta.pagination as PaginationMeta);
    } finally {
      setLoading(false);
    }
  }, [page, search, statusFilter]);

  useEffect(() => {
    loadProducts();
  }, [loadProducts]);

  function openCreateModal() {
    setEditing(null);
    setTitle('');
    setSku(`SS-NEW-${Math.floor(1000 + Math.random() * 9000)}`);
    setBrand('');
    setCategoryId(categories[0]?.id || 'cat-electronics');
    setPrice('1499');
    setMrp('1999');
    setStock('30');
    setDescription('');
    setImageUrl('');
    setHighlightsText('');
    setIsFeatured(false);
    setIsActive(true);
    setModalOpen(true);
  }

  function openEditModal(p: Product) {
    setEditing(p);
    setTitle(p.title);
    setSku(p.sku);
    setBrand(p.brand);
    setCategoryId(p.categoryId);
    setPrice(String(p.price));
    setMrp(String(p.mrp));
    setStock(String(p.stock));
    setDescription(p.description);
    setImageUrl(p.images[0] || '');
    setHighlightsText(p.highlights.join('\n'));
    setIsFeatured(p.isFeatured);
    setIsActive(p.isActive);
    setModalOpen(true);
  }

  async function handleImageUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const formData = new FormData();
      formData.append('image', file);
      const { data } = await apiRequest<{ url: string }>('/admin/upload', {
        method: 'POST',
        body: formData,
      });
      setImageUrl(data.url);
      showToast('Image uploaded safely.', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Upload failed.', 'error');
    } finally {
      setUploading(false);
    }
  }

  async function handleSaveProduct(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        title,
        sku,
        brand,
        categoryId,
        price: Number(price),
        mrp: Number(mrp),
        stock: Number(stock),
        description,
        images: imageUrl.trim() ? [imageUrl.trim()] : undefined,
        highlights: highlightsText
          .split('\n')
          .map((s) => s.trim())
          .filter(Boolean),
        isFeatured,
        isActive,
      };

      if (editing) {
        await apiRequest(`/admin/products/${editing.id}`, {
          method: 'PATCH',
          body: JSON.stringify(payload),
        });
        showToast('Product updated.', 'success');
      } else {
        await apiRequest('/admin/products', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        showToast('Product created.', 'success');
      }
      setModalOpen(false);
      await loadProducts();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to save product.', 'error');
    } finally {
      setSaving(false);
    }
  }

  async function handleToggleActive(p: Product) {
    try {
      await apiRequest(`/admin/products/${p.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ isActive: !p.isActive }),
      });
      showToast(p.isActive ? 'Product deactivated.' : 'Product activated.', 'info');
      await loadProducts();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Action failed.', 'error');
    }
  }

  async function handleDelete(p: Product, mode: 'soft' | 'hard') {
    try {
      await apiRequest(`/admin/products/${p.id}?mode=${mode}`, { method: 'DELETE' });
      setConfirmDelete(null);
      showToast(mode === 'hard' ? 'Product permanently deleted.' : 'Product deactivated.', 'info');
      await loadProducts();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Delete failed.', 'error');
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-slate-900">Products &amp; Inventory</h2>
          <p className="text-xs text-slate-500 tabular-nums">{pagination.total} catalog products</p>
        </div>
        <button
          type="button"
          onClick={openCreateModal}
          className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold bg-[#122D2B] text-[#F8F6EF] rounded-lg hover:bg-[#1A3E3B] whitespace-nowrap self-start sm:self-auto"
        >
          <Plus className="w-4 h-4" />
          Add Product
        </button>
      </div>

      {/* Filters */}
      <div className="bg-white border border-[#E4DFD3] rounded-lg p-3.5 flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
          <input
            type="search"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Search by title, SKU, or brand..."
            className="w-full pl-9 pr-3 py-2 text-xs border border-[#E4DFD3] rounded bg-slate-50"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => {
            setStatusFilter(e.target.value);
            setPage(1);
          }}
          aria-label="Filter products by status"
          className="px-3 py-2 text-xs border border-[#E4DFD3] rounded bg-white"
        >
          <option value="all">All Statuses</option>
          <option value="active">Active Only</option>
          <option value="inactive">Deactivated</option>
          <option value="low_stock">Low / Out of Stock (≤ 5)</option>
        </select>
      </div>

      {/* Table */}
      <div className="bg-white border border-[#E4DFD3] rounded-lg overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead className="bg-slate-50 border-b border-[#E4DFD3] text-slate-500 text-left">
              <tr>
                <th className="py-3 px-4 font-semibold">Product</th>
                <th className="py-3 px-3 font-semibold">SKU</th>
                <th className="py-3 px-3 font-semibold">Category</th>
                <th className="py-3 px-3 font-semibold text-right">Price</th>
                <th className="py-3 px-3 font-semibold text-right">Stock</th>
                <th className="py-3 px-3 font-semibold">Status</th>
                <th className="py-3 px-4 font-semibold text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={7} className="py-8 text-center text-slate-500">
                    Loading products...
                  </td>
                </tr>
              ) : products.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-8 text-center text-slate-500">
                    No matching products.
                  </td>
                </tr>
              ) : (
                products.map((p) => (
                  <tr key={p.id} className="hover:bg-slate-50">
                    <td className="py-2.5 px-4">
                      <div className="flex items-center gap-3 max-w-xs">
                        <div className="w-12 shrink-0 rounded overflow-hidden border border-[#E4DFD3]">
                          <ProductImage src={p.images[0]} alt={p.title} />
                        </div>
                        <div className="min-w-0">
                          <p className="font-semibold text-slate-900 truncate">{p.title}</p>
                          <p className="text-[11px] text-slate-500">{p.brand}</p>
                        </div>
                      </div>
                    </td>
                    <td className="py-2.5 px-3 font-mono-num text-slate-600 whitespace-nowrap">{p.sku}</td>
                    <td className="py-2.5 px-3 text-slate-600 whitespace-nowrap">{p.categoryName}</td>
                    <td className="py-2.5 px-3 text-right font-mono-num font-semibold text-slate-900 whitespace-nowrap">
                      {formatINR(p.price)}
                    </td>
                    <td
                      className={`py-2.5 px-3 text-right font-mono-num font-semibold ${
                        p.stock === 0 ? 'text-rose-700' : p.stock <= 5 ? 'text-amber-700' : 'text-slate-800'
                      }`}
                    >
                      {p.stock}
                    </td>
                    <td className="py-2.5 px-3">
                      <button
                        type="button"
                        onClick={() => handleToggleActive(p)}
                        className={`text-xs font-semibold ${
                          p.isActive ? 'text-emerald-700' : 'text-slate-400'
                        }`}
                      >
                        {p.isActive ? 'Active' : 'Inactive'}
                      </button>
                    </td>
                    <td className="py-2.5 px-4 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => openEditModal(p)}
                        aria-label={`Edit ${p.title}`}
                        className="p-1.5 text-slate-500 hover:text-[#122D2B]"
                      >
                        <Edit3 className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDelete(p)}
                        aria-label={`Delete ${p.title}`}
                        className="p-1.5 text-slate-500 hover:text-rose-700 ml-1"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {pagination.totalPages > 1 && (
          <div className="px-4 py-3 border-t border-[#E4DFD3] flex items-center justify-between text-xs">
            <button
              type="button"
              disabled={!pagination.hasPrev}
              onClick={() => setPage((p) => p - 1)}
              className="px-3 py-1 border border-[#E4DFD3] rounded disabled:opacity-40"
            >
              Previous
            </button>
            <span className="font-mono-num text-slate-600">
              Page {pagination.page} of {pagination.totalPages}
            </span>
            <button
              type="button"
              disabled={!pagination.hasNext}
              onClick={() => setPage((p) => p + 1)}
              className="px-3 py-1 border border-[#E4DFD3] rounded disabled:opacity-40"
            >
              Next
            </button>
          </div>
        )}
      </div>

      {/* Add/Edit Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white border border-[#E4DFD3] rounded-lg max-w-2xl w-full max-h-[90vh] overflow-y-auto p-6">
            <div className="flex items-center justify-between pb-3 border-b border-[#E4DFD3]">
              <h3 className="text-base font-bold text-slate-900">
                {editing ? 'Edit Product' : 'Create Product'}
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                aria-label="Close modal"
                className="p-1 text-slate-500 hover:text-slate-900"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveProduct} className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
              <div className="sm:col-span-2">
                <label className="block font-semibold text-slate-700 mb-1">Product Title</label>
                <input
                  required
                  minLength={3}
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className="w-full px-3 py-2 border border-[#E4DFD3] rounded"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">SKU</label>
                <input
                  required
                  value={sku}
                  onChange={(e) => setSku(e.target.value)}
                  className="w-full px-3 py-2 border border-[#E4DFD3] rounded font-mono-num"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Brand</label>
                <input
                  required
                  value={brand}
                  onChange={(e) => setBrand(e.target.value)}
                  className="w-full px-3 py-2 border border-[#E4DFD3] rounded"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Category</label>
                <select
                  value={categoryId}
                  onChange={(e) => setCategoryId(e.target.value)}
                  className="w-full px-3 py-2 border border-[#E4DFD3] rounded bg-white"
                >
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Stock Count</label>
                <input
                  type="number"
                  min={0}
                  required
                  value={stock}
                  onChange={(e) => setStock(e.target.value)}
                  className="w-full px-3 py-2 border border-[#E4DFD3] rounded font-mono-num"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Selling Price (INR)</label>
                <input
                  type="number"
                  min={1}
                  required
                  value={price}
                  onChange={(e) => setPrice(e.target.value)}
                  className="w-full px-3 py-2 border border-[#E4DFD3] rounded font-mono-num"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">MRP (INR)</label>
                <input
                  type="number"
                  min={1}
                  required
                  value={mrp}
                  onChange={(e) => setMrp(e.target.value)}
                  className="w-full px-3 py-2 border border-[#E4DFD3] rounded font-mono-num"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block font-semibold text-slate-700 mb-1">
                  Product Image URL or Upload (Local Fallback /uploads)
                </label>
                <div className="flex flex-wrap gap-2">
                  <input
                    value={imageUrl}
                    onChange={(e) => setImageUrl(e.target.value)}
                    placeholder="Leave blank for automatic studio SVG or upload below"
                    className="flex-1 min-w-[200px] px-3 py-2 border border-[#E4DFD3] rounded"
                  />
                  <label className="inline-flex items-center gap-1.5 px-3 py-2 bg-slate-100 hover:bg-slate-200 text-slate-800 font-semibold rounded cursor-pointer">
                    <Upload className="w-3.5 h-3.5" />
                    {uploading ? 'Uploading...' : 'Upload Image'}
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      onChange={handleImageUpload}
                      className="sr-only"
                    />
                  </label>
                </div>
              </div>

              <div className="sm:col-span-2">
                <label className="block font-semibold text-slate-700 mb-1">Description</label>
                <textarea
                  required
                  minLength={10}
                  rows={3}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="w-full px-3 py-2 border border-[#E4DFD3] rounded"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block font-semibold text-slate-700 mb-1">
                  Highlights (One per line)
                </label>
                <textarea
                  rows={2}
                  value={highlightsText}
                  onChange={(e) => setHighlightsText(e.target.value)}
                  className="w-full px-3 py-2 border border-[#E4DFD3] rounded"
                />
              </div>

              <div className="sm:col-span-2 flex items-center gap-6">
                <label className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={isFeatured}
                    onChange={(e) => setIsFeatured(e.target.checked)}
                  />
                  <span>Featured Product</span>
                </label>
                <label className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={isActive}
                    onChange={(e) => setIsActive(e.target.checked)}
                  />
                  <span>Active in Storefront</span>
                </label>
              </div>

              <div className="sm:col-span-2 pt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 border border-[#E4DFD3] rounded font-semibold text-slate-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-5 py-2 bg-[#122D2B] text-[#F8F6EF] rounded-lg font-semibold hover:bg-[#1A3E3B] disabled:opacity-50"
                >
                  {saving ? 'Saving...' : editing ? 'Save Changes' : 'Create Product'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirmation Dialog */}
      {confirmDelete && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white border border-[#E4DFD3] rounded-lg max-w-md w-full p-6 space-y-4">
            <h3 className="text-base font-bold text-slate-900">Confirm Product Removal</h3>
            <p className="text-xs text-slate-600 leading-relaxed">
              Choose whether to softly deactivate <strong>{confirmDelete.title}</strong> (keeps order
              snapshots intact) or permanently delete it.
            </p>
            <div className="flex flex-wrap justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmDelete(null)}
                className="px-3.5 py-2 text-xs font-semibold border border-[#E4DFD3] rounded"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => handleDelete(confirmDelete, 'soft')}
                className="px-3.5 py-2 text-xs font-semibold bg-amber-600 text-white rounded hover:bg-amber-700"
              >
                Soft Deactivate
              </button>
              <button
                type="button"
                onClick={() => handleDelete(confirmDelete, 'hard')}
                className="px-3.5 py-2 text-xs font-semibold bg-rose-700 text-white rounded hover:bg-rose-800"
              >
                Delete Permanently
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
