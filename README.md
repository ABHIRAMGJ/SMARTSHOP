# SMARTSHOP — Full-Stack Multi-Category Indian Marketplace (MySQL Edition)

SMARTSHOP is a production-minded Indian multi-category e-commerce storefront and Admin Console built with React, TypeScript, Vite, Tailwind CSS, Express (`/api/v1`), and **MySQL 8.x** (`mysql2/promise`).

## Core Capabilities

- **Storefront & Discovery (`/`, `/products`, `/product/:slug`)**: Compact header with debounced server-side search suggestions, category strip, admin-managed hero banners, 8 category shortcuts, multi-filter sidebar & mobile filter drawer (category, brand, INR price range, rating, discount, in-stock), sorting, URL query-string state, 6-digit Indian pincode delivery estimator, and non-overlapping pagination.
- **Seeded Demo Catalog (`151` Products across `8` Categories)**: Pre-seeded across Electronics, Fashion, Home & Living, Beauty & Care, Books & Stationery, Accessories, Sports & Fitness, and Kitchen & Appliances with INR pricing, MRP/discount, highlights, specifications, and studio photography.
- **Cart, Wishlist & Simulated Checkout (`/cart`, `/wishlist`, `/checkout`)**: Guest `localStorage` cart with automatic server merge on login, transactional stock locking (`FOR UPDATE`), server-side INR total validation, and an explicitly labeled simulated checkout (zero real payment collection).
- **Accounts, Login History & Orders (`/login`, `/account`)**: Unified sign-in form with backend-authoritative role redirect (`admin -> /admin`, `customer -> /account`), MySQL `login_history` audit trail, saved Indian delivery addresses, order tracking timeline, eligible order cancellation (restores stock transactionally), verified reviews, and account deletion request flow.
- **Admin Console (`/admin`)**: Protected by server-side RBAC (`requireAuth` + `requireAdmin`) with live MySQL KPI metrics, Product CRUD + safe image upload (`/uploads`), Categories, Orders workflow, Users/Roles management, Reviews moderation, Banners, and Audit Logs.

## Local Windows Setup (MySQL Workbench + VS Code)

1. **Download & Extract**: Download the project ZIP from AI Studio, extract it, and open the folder in **VS Code**.
2. **Create MySQL Database & App User** in **MySQL Workbench** (connected to `localhost:3306`):
   - Open `schema.sql` (`File -> Open SQL Script...`) and execute it (`Ctrl+Shift+Enter`) to create `ecommerce_db` and all 13 tables (`users`, `sessions`, `login_history`, `password_reset_requests`, `addresses`, `categories`, `products`, `cart_items`, `wishlists`, `orders`, `reviews`, `banners`, `audit_logs`).
   - Open `seed.sql` and execute it to populate the 8 categories, 151 products, and 3 promotional banners (or run `npm run seed` in step 5).
   - Ensure user `ecommerce_app`@`localhost` exists and has privileges on `ecommerce_db`:
     ```sql
     CREATE USER IF NOT EXISTS 'ecommerce_app'@'localhost' IDENTIFIED BY 'YOUR_STRONG_PASSWORD';
     GRANT ALL PRIVILEGES ON ecommerce_db.* TO 'ecommerce_app'@'localhost';
     FLUSH PRIVILEGES;
     ```
3. **Create `.env`**: Copy `.env.example` to `.env` in the project root and set your matching `DB_PASSWORD` and a random `JWT_SECRET`.
4. **Install Dependencies**:
   ```bash
   npm install
   ```
5. **Seed Demo Customers & Start Server**:
   ```bash
   npm run seed
   npm run dev
   ```
   Open `http://localhost:5000` in your browser and verify `http://localhost:5000/api/v1/health/db`.

### Scripts

- `npm run dev` — Run Express + Vite dev server (`PORT` from `.env`, defaults to `3000` if unset)
- `npm run build` — Build frontend bundle into `dist/`
- `npm start` — Start Express server
- `npm run typecheck` — Run TypeScript compiler checks (`tsc --noEmit`)
- `npm test` — Run unit and API integration tests (`src/utils/commerce.test.ts` + `server/api.test.ts`)
- `npm run seed` — Run idempotent MySQL catalog/demo seed script manually

## Health Checks & API Docs

- **API + MySQL Overview**: `GET /api/v1/health`
- **Database Connectivity Check (`SELECT 1`)**: `GET /api/v1/health/db` (and `GET /api/v1/ready`)
- **OpenAPI Spec**: `GET /api/v1/docs`
