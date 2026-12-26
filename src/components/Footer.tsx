import { Link } from 'react-router-dom';
import { SwamiLogo } from './SwamiLogo';

export function Footer() {
  return (
    <footer className="bg-[#122D2B] text-[#F8F6EF]/85 border-t border-[#C9A45D]/30 mt-20">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-12">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8">
          <div>
            <Link to="/" aria-label="SWAMI Marketplace Home" className="inline-flex">
              <SwamiLogo variant="stacked" theme="light" showTagline size="md" />
            </Link>
            <p className="mt-4 text-xs leading-relaxed text-[#F8F6EF]/70 max-w-xs">
              Curated Indian multi-category marketplace featuring verified product specs, transparent
              INR pricing, real-time inventory checks, and simulated order tracking.
            </p>
          </div>

          <div>
            <h2 className="text-xs font-bold uppercase tracking-wider text-[#C9A45D] mb-3.5">
              Shop Departments
            </h2>
            <ul className="space-y-2 text-xs text-[#F8F6EF]/75">
              <li>
                <Link to="/products?category=electronics" className="hover:text-[#C9A45D] transition-colors">
                  Electronics
                </Link>
              </li>
              <li>
                <Link to="/products?category=fashion" className="hover:text-[#C9A45D] transition-colors">
                  Fashion
                </Link>
              </li>
              <li>
                <Link to="/products?category=home-living" className="hover:text-[#C9A45D] transition-colors">
                  Home &amp; Living
                </Link>
              </li>
              <li>
                <Link to="/products?category=books-stationery" className="hover:text-[#C9A45D] transition-colors">
                  Books &amp; Stationery
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h2 className="text-xs font-bold uppercase tracking-wider text-[#C9A45D] mb-3.5">
              Customer Care
            </h2>
            <ul className="space-y-2 text-xs text-[#F8F6EF]/75">
              <li>
                <Link to="/account" className="hover:text-[#C9A45D] transition-colors">
                  My Account &amp; Orders
                </Link>
              </li>
              <li>
                <Link to="/cart" className="hover:text-[#C9A45D] transition-colors">
                  Shopping Cart
                </Link>
              </li>
              <li>
                <Link to="/wishlist" className="hover:text-[#C9A45D] transition-colors">
                  Saved Wishlist
                </Link>
              </li>
              <li>
                <Link to="/login" className="hover:text-[#C9A45D] transition-colors">
                  Sign In / Register
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h2 className="text-xs font-bold uppercase tracking-wider text-[#C9A45D] mb-3.5">
              Demo Environment Notice
            </h2>
            <p className="text-xs leading-relaxed text-[#F8F6EF]/70">
              Catalog items use seeded demo inventory and display-only INR pricing. Checkout is
              simulated—no real payment gateway or monetary transaction occurs.
            </p>
            <a
              href="/api/v1/docs"
              target="_blank"
              rel="noreferrer"
              className="mt-3.5 inline-block text-xs font-semibold text-[#C9A45D] hover:text-[#F8F6EF] transition-colors"
            >
              OpenAPI Specification →
            </a>
          </div>
        </div>

        <div className="mt-10 pt-6 border-t border-[#F8F6EF]/15 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-xs text-[#F8F6EF]/60">
          <p>© {new Date().getFullYear()} SWAMI Marketplace. All catalog prices in INR (₹).</p>
          <p>Shop smart. Live well. · Simulated checkout environment</p>
        </div>
      </div>
    </footer>
  );
}
