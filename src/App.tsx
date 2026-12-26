import { useCallback, useEffect, useState } from 'react';
import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { apiRequest } from './api/client';
import { Footer } from './components/Footer';
import { Navbar } from './components/Navbar';
import { ToastHost } from './components/ToastHost';
import { AccountPage } from './pages/AccountPage';
import { AdminPage } from './pages/AdminPage';
import { CartPage } from './pages/CartPage';
import { CatalogPage } from './pages/CatalogPage';
import { CheckoutPage } from './pages/CheckoutPage';
import { HomePage } from './pages/HomePage';
import { LoginPage } from './pages/LoginPage';
import { ProductDetailPage } from './pages/ProductDetailPage';
import { WishlistPage } from './pages/WishlistPage';
import { useStore } from './store/useStore';
import type { Category } from './types/marketplace';

export default function App() {
  const initSession = useStore((s) => s.initSession);
  const [categories, setCategories] = useState<Category[]>([]);

  const loadCategories = useCallback(async () => {
    try {
      const { data } = await apiRequest<{ items: Category[] }>('/categories');
      setCategories(data.items);
    } catch {
      // Keep previous categories on transient error
    }
  }, []);

  useEffect(() => {
    initSession();
    loadCategories();
  }, [initSession, loadCategories]);

  return (
    <BrowserRouter>
      <div className="min-h-screen flex flex-col bg-[#F8F6EF] text-[#12201E]">
        <Navbar categories={categories} />
        <div className="flex-1">
          <Routes>
            <Route path="/" element={<HomePage categories={categories} />} />
            <Route path="/products" element={<CatalogPage categories={categories} />} />
            <Route path="/product/:slug" element={<ProductDetailPage />} />
            <Route path="/cart" element={<CartPage />} />
            <Route path="/checkout" element={<CheckoutPage />} />
            <Route path="/wishlist" element={<WishlistPage />} />
            <Route path="/login" element={<LoginPage />} />
            <Route path="/account" element={<AccountPage />} />
            <Route
              path="/admin"
              element={<AdminPage categories={categories} refreshCategories={loadCategories} />}
            />
            <Route path="*" element={<HomePage categories={categories} />} />
          </Routes>
        </div>
        <Footer />
        <ToastHost />
      </div>
    </BrowserRouter>
  );
}
