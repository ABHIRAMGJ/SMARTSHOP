# SMARTSHOP — Full-Stack Multi-Category Indian Marketplace (MySQL Edition)

SMARTSHOP is a production-minded Indian multi-category e-commerce storefront and Admin Console built with React, TypeScript, Vite, Tailwind CSS, Express (`/api/v1`), and **MySQL 8.x** (`mysql2/promise`).

## Core Capabilities

- **Storefront & Discovery (`/`, `/products`, `/product/:slug`)**: Compact header with debounced server-side search suggestions, category strip, admin-managed hero banners, 8 category shortcuts, multi-filter sidebar & mobile filter drawer (category, brand, INR price range, rating, discount, in-stock), sorting, URL query-string state, 6-digit Indian pincode delivery estimator, and non-overlapping pagination.
- **Seeded Demo Catalog (`151` Products across `8` Categories)**: Pre-seeded across Electronics, Fashion, Home & Living, Beauty & Care, Books & Stationery, Accessories, Sports & Fitness, and Kitchen & Appliances with INR pricing, MRP/discount, highlights, specifications, and studio photography.
- **Cart, Wishlist & Simulated Checkout (`/cart`, `/wishlist`, `/checkout`)**: Guest `localStorage` cart with automatic server merge on login, transactional stock locking (`FOR UPDATE`), server-side INR total validation, and an explicitly labeled simulated checkout (zero real payment collection).
- **Accounts, Login History & Orders (`/login`, `/account`)**: Unified sign-in form with backend-authoritative role redirect (`admin -> /admin`, `customer -> /account`), MySQL `login_history` audit trail, saved Indian delivery addresses, order tracking timeline, eligible order cancellation (restores stock transactionally), verified reviews, and account deletion request flow.
- **Admin Console (`/admin`)**: Protected by server-side RBAC (`requireAuth` + `requireAdmin`) with live MySQL KPI metrics, Product CRUD + safe image upload (`/uploads`), Categories, Orders workflow, Users/Roles management, Reviews moderation, Banners, and Audit Logs.




   ```
   Open `https://swamishop.ai.studio.



## Health Checks & API Docs

- **API + MySQL Overview**: `GET /api/v1/health`
- **Database Connectivity Check (`SELECT 1`)**: `GET /api/v1/health/db` (and `GET /api/v1/ready`)
- **OpenAPI Spec**: `GET /api/v1/docs`
