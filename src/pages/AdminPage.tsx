import {
  BarChart3,
  ClipboardList,
  FolderTree,
  History,
  Image as ImageIcon,
  MessageSquare,
  Package,
  ShieldAlert,
  Users,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useStore } from '../store/useStore';
import type { Category } from '../types/marketplace';
import {
  AdminAuditPanel,
  AdminBannersPanel,
  AdminCategoriesPanel,
  AdminOrdersPanel,
  AdminReviewsPanel,
  AdminUsersPanel,
} from './admin/AdminOperations';
import { AdminOverview } from './admin/AdminOverview';
import { AdminProducts } from './admin/AdminProducts';

type AdminSection =
  | 'overview'
  | 'products'
  | 'categories'
  | 'orders'
  | 'users'
  | 'reviews'
  | 'banners'
  | 'audit';

const NAV_ITEMS: { id: AdminSection; label: string; icon: typeof BarChart3 }[] = [
  { id: 'overview', label: 'Overview', icon: BarChart3 },
  { id: 'products', label: 'Products & Inventory', icon: Package },
  { id: 'categories', label: 'Categories', icon: FolderTree },
  { id: 'orders', label: 'Orders', icon: ClipboardList },
  { id: 'users', label: 'Users & Roles', icon: Users },
  { id: 'reviews', label: 'Reviews', icon: MessageSquare },
  { id: 'banners', label: 'Banners', icon: ImageIcon },
  { id: 'audit', label: 'Audit Log', icon: History },
];

interface AdminPageProps {
  categories: Category[];
  refreshCategories: () => void;
}

export function AdminPage({ categories, refreshCategories }: AdminPageProps) {
  const navigate = useNavigate();
  const user = useStore((s) => s.user);
  const authReady = useStore((s) => s.authReady);
  const [section, setSection] = useState<AdminSection>('overview');

  useEffect(() => {
    if (authReady && !user) {
      navigate('/login?returnTo=/admin', { replace: true });
    }
  }, [authReady, user, navigate]);

  if (!authReady) {
    return (
      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-10">
        <div className="h-64 bg-white border border-[#E4DFD3] rounded-lg animate-pulse" />
      </main>
    );
  }

  if (!user || user.role !== 'admin') {
    return (
      <main className="max-w-xl mx-auto px-4 sm:px-6 py-16">
        <div className="bg-white border border-rose-200 rounded-lg p-8 text-center space-y-3">
          <ShieldAlert className="w-10 h-10 text-rose-600 mx-auto" />
          <h1 className="text-xl font-bold text-slate-900">Administrator Access Required</h1>
          <p className="text-sm text-slate-600">
            Your signed-in account does not hold administrator privileges. All admin endpoints are
            enforced server-side.
          </p>
          <Link
            to="/"
            className="inline-block mt-2 px-5 py-2.5 text-sm font-semibold bg-slate-900 text-white rounded-md"
          >
            Return to Storefront
          </Link>
        </div>
      </main>
    );
  }

  return (
    <main className="max-w-7xl mx-auto px-4 sm:px-6 py-6">
      <div className="mb-6 flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-[#E4DFD3]">
        <div>
          <h1 className="font-editorial text-2xl font-semibold text-[#12201E]">SWAMI Admin Console</h1>
          <p className="text-xs text-[#52605D]">
            Signed in as {user.email} <span aria-hidden="true">·</span> Server-enforced RBAC
          </p>
        </div>
        <Link
          to="/"
          className="text-xs font-bold text-[#122D2B] hover:text-[#B58E44] hover:underline self-start sm:self-auto"
        >
          View Live Storefront →
        </Link>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Sidebar Navigation */}
        <aside className="lg:col-span-3 bg-white border border-[#E4DFD3] rounded-lg p-2">
          <nav aria-label="Admin sections" className="flex lg:flex-col gap-1 overflow-x-auto">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = section === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setSection(item.id)}
                  className={`flex items-center gap-2.5 px-3 py-2.5 rounded-md text-xs font-semibold whitespace-nowrap transition-colors ${
                    active
                      ? 'bg-[#122D2B] text-[#F8F6EF]'
                      : 'text-[#52605D] hover:bg-[#F8F6EF] hover:text-[#12201E]'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>
        </aside>

        {/* Main Panel */}
        <section className="lg:col-span-9 min-w-0">
          {section === 'overview' && <AdminOverview />}
          {section === 'products' && <AdminProducts categories={categories} />}
          {section === 'categories' && <AdminCategoriesPanel onChanged={refreshCategories} />}
          {section === 'orders' && <AdminOrdersPanel />}
          {section === 'users' && <AdminUsersPanel />}
          {section === 'reviews' && <AdminReviewsPanel />}
          {section === 'banners' && <AdminBannersPanel />}
          {section === 'audit' && <AdminAuditPanel />}
        </section>
      </div>
    </main>
  );
}
