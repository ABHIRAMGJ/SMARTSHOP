-- ============================================================================
-- SMARTSHOP E-Commerce MySQL 8.x Schema
-- Target Database: ecommerce_db (localhost:3306)
-- Execute this file in MySQL Workbench before starting the local Node server
-- or running seed.sql.
-- ============================================================================

CREATE DATABASE IF NOT EXISTS `ecommerce_db`
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE `ecommerce_db`;

SET NAMES utf8mb4;
SET FOREIGN_KEY_CHECKS = 1;

-- 1. Users (Customers & Store Administrators)
CREATE TABLE IF NOT EXISTS `users` (
  `id` VARCHAR(64) NOT NULL,
  `name` VARCHAR(120) NOT NULL,
  `email` VARCHAR(191) NOT NULL,
  `phone` VARCHAR(30) NOT NULL DEFAULT '',
  `password_hash` VARCHAR(255) NOT NULL,
  `role` ENUM('customer', 'admin') NOT NULL DEFAULT 'customer',
  `status` ENUM('active', 'suspended', 'deletion_requested') NOT NULL DEFAULT 'active',
  `last_login_at` VARCHAR(40) NULL,
  `created_at` VARCHAR(40) NOT NULL,
  `updated_at` VARCHAR(40) NOT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_users_email` (`email`),
  KEY `idx_users_role_status` (`role`, `status`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 2. Authenticated Sessions (HttpOnly Cookie / Bearer Token Hashes)
CREATE TABLE IF NOT EXISTS `sessions` (
  `id` VARCHAR(64) NOT NULL,
  `token_hash` CHAR(64) NOT NULL,
  `user_id` VARCHAR(64) NOT NULL,
  `expires_at` VARCHAR(40) NOT NULL,
  `revoked_at` VARCHAR(40) NULL,
  `created_at` VARCHAR(40) NOT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_sessions_token_hash` (`token_hash`),
  KEY `idx_sessions_user` (`user_id`),
  CONSTRAINT `fk_sessions_user`
    FOREIGN KEY (`user_id`) REFERENCES `users` (`id`)
    ON DELETE CASCADE
    ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 3. Login History (Successful and Failed Sign-In Audit Trail)
CREATE TABLE IF NOT EXISTS `login_history` (
  `id` VARCHAR(64) NOT NULL,
  `user_id` VARCHAR(64) NULL,
  `email` VARCHAR(191) NOT NULL,
  `ip_address` VARCHAR(100) NOT NULL DEFAULT '',
  `user_agent` VARCHAR(512) NOT NULL DEFAULT '',
  `success` TINYINT(1) NOT NULL DEFAULT 1,
  `failure_reason` VARCHAR(120) NULL,
  `logged_in_at` VARCHAR(40) NOT NULL,
  PRIMARY KEY (`id`),
  KEY `idx_login_history_user_date` (`user_id`, `logged_in_at`),
  KEY `idx_login_history_email` (`email`),
  CONSTRAINT `fk_login_history_user`
    FOREIGN KEY (`user_id`) REFERENCES `users` (`id`)
    ON DELETE SET NULL
    ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 4. Password Reset Requests
CREATE TABLE IF NOT EXISTS `password_reset_requests` (
  `id` VARCHAR(64) NOT NULL,
  `user_id` VARCHAR(64) NOT NULL,
  `token_hash` CHAR(64) NOT NULL,
  `expires_at` VARCHAR(40) NOT NULL,
  `used_at` VARCHAR(40) NULL,
  `created_at` VARCHAR(40) NOT NULL,
  PRIMARY KEY (`id`),
  KEY `idx_password_resets_user` (`user_id`),
  CONSTRAINT `fk_password_resets_user`
    FOREIGN KEY (`user_id`) REFERENCES `users` (`id`)
    ON DELETE CASCADE
    ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 5. Saved Indian Delivery Addresses
CREATE TABLE IF NOT EXISTS `addresses` (
  `id` VARCHAR(64) NOT NULL,
  `user_id` VARCHAR(64) NOT NULL,
  `label` VARCHAR(40) NOT NULL DEFAULT 'Home',
  `full_name` VARCHAR(120) NOT NULL,
  `phone` VARCHAR(30) NOT NULL,
  `line1` VARCHAR(200) NOT NULL,
  `line2` VARCHAR(200) NOT NULL DEFAULT '',
  `city` VARCHAR(80) NOT NULL,
  `state` VARCHAR(80) NOT NULL,
  `pincode` VARCHAR(12) NOT NULL,
  `is_default` TINYINT(1) NOT NULL DEFAULT 0,
  `created_at` VARCHAR(40) NOT NULL,
  PRIMARY KEY (`id`),
  KEY `idx_addresses_user` (`user_id`),
  CONSTRAINT `fk_addresses_user`
    FOREIGN KEY (`user_id`) REFERENCES `users` (`id`)
    ON DELETE CASCADE
    ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 6. Product Categories
CREATE TABLE IF NOT EXISTS `categories` (
  `id` VARCHAR(64) NOT NULL,
  `name` VARCHAR(100) NOT NULL,
  `slug` VARCHAR(120) NOT NULL,
  `description` TEXT NOT NULL,
  `image_url` VARCHAR(500) NOT NULL,
  `icon_name` VARCHAR(60) NOT NULL DEFAULT 'Package',
  `sort_order` INT NOT NULL DEFAULT 0,
  `is_active` TINYINT(1) NOT NULL DEFAULT 1,
  `created_at` VARCHAR(40) NOT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_categories_slug` (`slug`),
  KEY `idx_categories_active_sort` (`is_active`, `sort_order`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 7. Products Catalog
CREATE TABLE IF NOT EXISTS `products` (
  `id` VARCHAR(64) NOT NULL,
  `title` VARCHAR(200) NOT NULL,
  `slug` VARCHAR(220) NOT NULL,
  `sku` VARCHAR(80) NOT NULL,
  `description` TEXT NOT NULL,
  `category_id` VARCHAR(64) NOT NULL,
  `brand` VARCHAR(100) NOT NULL,
  `images_json` LONGTEXT NOT NULL,
  `price` INT NOT NULL,
  `mrp` INT NOT NULL,
  `discount_percent` INT NOT NULL DEFAULT 0,
  `stock` INT NOT NULL DEFAULT 0,
  `highlights_json` LONGTEXT NOT NULL,
  `specifications_json` LONGTEXT NOT NULL,
  `tags_json` LONGTEXT NOT NULL,
  `seller_name` VARCHAR(120) NOT NULL DEFAULT 'SMARTSHOP Assured Retail',
  `delivery_note` VARCHAR(255) NOT NULL DEFAULT 'Estimated 2–4 business days (configurable demo estimate)',
  `rating_avg` DECIMAL(3,1) NOT NULL DEFAULT 0.0,
  `rating_count` INT NOT NULL DEFAULT 0,
  `popularity_score` INT NOT NULL DEFAULT 0,
  `is_featured` TINYINT(1) NOT NULL DEFAULT 0,
  `is_active` TINYINT(1) NOT NULL DEFAULT 1,
  `created_at` VARCHAR(40) NOT NULL,
  `updated_at` VARCHAR(40) NOT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_products_slug` (`slug`),
  UNIQUE KEY `uq_products_sku` (`sku`),
  KEY `idx_products_category_active` (`category_id`, `is_active`),
  KEY `idx_products_brand_active` (`brand`, `is_active`),
  KEY `idx_products_price` (`price`),
  KEY `idx_products_popularity` (`popularity_score`),
  CONSTRAINT `chk_products_price` CHECK (`price` >= 0),
  CONSTRAINT `chk_products_mrp` CHECK (`mrp` >= 0),
  CONSTRAINT `chk_products_stock` CHECK (`stock` >= 0),
  CONSTRAINT `fk_products_category`
    FOREIGN KEY (`category_id`) REFERENCES `categories` (`id`)
    ON DELETE RESTRICT
    ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 8. Shopping Cart Items
CREATE TABLE IF NOT EXISTS `cart_items` (
  `user_id` VARCHAR(64) NOT NULL,
  `product_id` VARCHAR(64) NOT NULL,
  `quantity` INT NOT NULL,
  `updated_at` VARCHAR(40) NOT NULL,
  PRIMARY KEY (`user_id`, `product_id`),
  KEY `idx_cart_items_product` (`product_id`),
  CONSTRAINT `chk_cart_quantity` CHECK (`quantity` > 0),
  CONSTRAINT `fk_cart_items_user`
    FOREIGN KEY (`user_id`) REFERENCES `users` (`id`)
    ON DELETE CASCADE
    ON UPDATE CASCADE,
  CONSTRAINT `fk_cart_items_product`
    FOREIGN KEY (`product_id`) REFERENCES `products` (`id`)
    ON DELETE CASCADE
    ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 9. Customer Wishlists
CREATE TABLE IF NOT EXISTS `wishlists` (
  `user_id` VARCHAR(64) NOT NULL,
  `product_id` VARCHAR(64) NOT NULL,
  `created_at` VARCHAR(40) NOT NULL,
  PRIMARY KEY (`user_id`, `product_id`),
  KEY `idx_wishlists_product` (`product_id`),
  CONSTRAINT `fk_wishlists_user`
    FOREIGN KEY (`user_id`) REFERENCES `users` (`id`)
    ON DELETE CASCADE
    ON UPDATE CASCADE,
  CONSTRAINT `fk_wishlists_product`
    FOREIGN KEY (`product_id`) REFERENCES `products` (`id`)
    ON DELETE CASCADE
    ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 10. Orders & Simulated Checkout Snapshots
CREATE TABLE IF NOT EXISTS `orders` (
  `id` VARCHAR(64) NOT NULL,
  `order_number` VARCHAR(64) NOT NULL,
  `user_id` VARCHAR(64) NOT NULL,
  `address_snapshot_json` LONGTEXT NOT NULL,
  `items_snapshot_json` LONGTEXT NOT NULL,
  `delivery_option` VARCHAR(40) NOT NULL DEFAULT 'standard_demo',
  `subtotal` INT NOT NULL,
  `delivery_fee` INT NOT NULL DEFAULT 0,
  `tax_amount` INT NOT NULL DEFAULT 0,
  `total` INT NOT NULL,
  `status` ENUM('placed', 'confirmed', 'packed', 'shipped', 'delivered', 'cancelled') NOT NULL DEFAULT 'placed',
  `status_history_json` LONGTEXT NOT NULL,
  `simulated_payment_state` VARCHAR(60) NOT NULL DEFAULT 'demo_paid_simulation',
  `notes` TEXT NULL,
  `created_at` VARCHAR(40) NOT NULL,
  `updated_at` VARCHAR(40) NOT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_orders_number` (`order_number`),
  KEY `idx_orders_user_date` (`user_id`, `created_at`),
  KEY `idx_orders_status` (`status`),
  CONSTRAINT `fk_orders_user`
    FOREIGN KEY (`user_id`) REFERENCES `users` (`id`)
    ON DELETE RESTRICT
    ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 11. Product Reviews & Moderation
CREATE TABLE IF NOT EXISTS `reviews` (
  `id` VARCHAR(64) NOT NULL,
  `product_id` VARCHAR(64) NOT NULL,
  `user_id` VARCHAR(64) NOT NULL,
  `rating` INT NOT NULL,
  `title` VARCHAR(160) NOT NULL,
  `body` TEXT NOT NULL,
  `is_verified_purchase` TINYINT(1) NOT NULL DEFAULT 0,
  `moderation_status` ENUM('approved', 'pending', 'hidden') NOT NULL DEFAULT 'approved',
  `created_at` VARCHAR(40) NOT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_reviews_product_user` (`product_id`, `user_id`),
  KEY `idx_reviews_product` (`product_id`, `moderation_status`),
  KEY `idx_reviews_user` (`user_id`),
  CONSTRAINT `chk_reviews_rating` CHECK (`rating` >= 1 AND `rating` <= 5),
  CONSTRAINT `fk_reviews_product`
    FOREIGN KEY (`product_id`) REFERENCES `products` (`id`)
    ON DELETE CASCADE
    ON UPDATE CASCADE,
  CONSTRAINT `fk_reviews_user`
    FOREIGN KEY (`user_id`) REFERENCES `users` (`id`)
    ON DELETE CASCADE
    ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 12. Promotional Banners
CREATE TABLE IF NOT EXISTS `banners` (
  `id` VARCHAR(64) NOT NULL,
  `title` VARCHAR(160) NOT NULL,
  `subtitle` VARCHAR(300) NOT NULL,
  `cta_label` VARCHAR(60) NOT NULL DEFAULT 'Explore Now',
  `placement` ENUM('hero', 'strip') NOT NULL DEFAULT 'hero',
  `image_url` VARCHAR(500) NOT NULL,
  `target_route` VARCHAR(200) NOT NULL DEFAULT '/products',
  `sort_order` INT NOT NULL DEFAULT 0,
  `is_active` TINYINT(1) NOT NULL DEFAULT 1,
  `starts_at` VARCHAR(40) NULL,
  `ends_at` VARCHAR(40) NULL,
  `created_at` VARCHAR(40) NOT NULL,
  PRIMARY KEY (`id`),
  KEY `idx_banners_active_sort` (`is_active`, `sort_order`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 13. Admin Audit Logs
CREATE TABLE IF NOT EXISTS `audit_logs` (
  `id` VARCHAR(64) NOT NULL,
  `actor_id` VARCHAR(64) NOT NULL,
  `actor_email` VARCHAR(191) NOT NULL,
  `action` VARCHAR(80) NOT NULL,
  `resource` VARCHAR(80) NOT NULL,
  `resource_id` VARCHAR(80) NOT NULL,
  `metadata_json` LONGTEXT NOT NULL,
  `created_at` VARCHAR(40) NOT NULL,
  PRIMARY KEY (`id`),
  KEY `idx_audit_created` (`created_at`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
