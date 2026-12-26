import type { DbAdapter, DbExecResult, DbExecutor, DbRow } from './db';

/**
 * In-memory MySQL-compatible DbAdapter used ONLY by automated tests and
 * MySQL-less cloud preview environments when DB_PASSWORD is unset and
 * localhost:3306 refuses connections (ECONNREFUSED).
 *
 * Whenever MySQL is reachable or DB_PASSWORD is configured, the server
 * connects directly to MySQL via mysql2/promise in server/db.ts.
 */
export function createInMemoryDbAdapter(options?: {
  onPing?: () => Promise<{ latencyMs: number; database: string; host: string; tablesFound: number }>;
}): DbAdapter {
  const tables = {
    users: new Map<string, DbRow>(),
    sessions: new Map<string, DbRow>(),
    login_history: new Map<string, DbRow>(),
    password_reset_requests: new Map<string, DbRow>(),
    addresses: new Map<string, DbRow>(),
    categories: new Map<string, DbRow>(),
    products: new Map<string, DbRow>(),
    cart_items: new Map<string, DbRow>(),
    wishlists: new Map<string, DbRow>(),
    orders: new Map<string, DbRow>(),
    reviews: new Map<string, DbRow>(),
    banners: new Map<string, DbRow>(),
    audit_logs: new Map<string, DbRow>(),
  };

  function likeMatch(val: unknown, pattern: string): boolean {
    const clean = pattern.replace(/^%|%$/g, '').toLowerCase();
    return String(val ?? '').toLowerCase().includes(clean);
  }

  function filterCatalogProducts(s: string, params: unknown[]): DbRow[] {
    let items = Array.from(tables.products.values())
      .filter((p) => Number(p.is_active) === 1)
      .map((p): DbRow => {
        const cat = tables.categories.get(String(p.category_id));
        return { ...p, category_name: cat?.name || '', category_slug: cat?.slug || '' };
      })
      .filter((p) => {
        const cat = tables.categories.get(String(p.category_id));
        return cat ? Number(cat.is_active) === 1 : true;
      });

    let idx = 0;
    if (s.includes('p.title LIKE ?')) {
      const pat = String(params[idx]);
      idx += s.includes('p.specifications_json LIKE ?') ? 6 : 5;
      items = items.filter(
        (p) =>
          likeMatch(p.title, pat) ||
          likeMatch(p.brand, pat) ||
          likeMatch(p.category_name, pat) ||
          likeMatch(p.description, pat) ||
          likeMatch(p.tags_json, pat) ||
          likeMatch(p.specifications_json, pat)
      );
    }
    if (s.includes('c.slug = ?')) {
      const slug = String(params[idx]);
      idx += 1;
      items = items.filter((p) => p.category_slug === slug);
    }
    const brandInMatch = s.match(/p\.brand IN \(([^)]+)\)/);
    if (brandInMatch) {
      const count = brandInMatch[1].split(',').length;
      const brandSet = new Set(params.slice(idx, idx + count).map(String));
      idx += count;
      items = items.filter((p) => brandSet.has(String(p.brand)));
    }
    if (s.includes('p.price >= ?')) {
      const minP = Number(params[idx]);
      idx += 1;
      items = items.filter((p) => Number(p.price) >= minP);
    }
    if (s.includes('p.price <= ?')) {
      const maxP = Number(params[idx]);
      idx += 1;
      items = items.filter((p) => Number(p.price) <= maxP);
    }
    if (s.includes('p.rating_avg >= ?')) {
      const minR = Number(params[idx]);
      idx += 1;
      items = items.filter((p) => Number(p.rating_avg) >= minR);
    }
    if (s.includes('p.stock > 0')) {
      items = items.filter((p) => Number(p.stock) > 0);
    }
    if (s.includes('p.discount_percent >= ?')) {
      const minD = Number(params[idx]);
      idx += 1;
      items = items.filter((p) => Number(p.discount_percent) >= minD);
    }
    if (s.includes('p.is_featured = 1')) {
      items = items.filter((p) => Number(p.is_featured) === 1);
    }
    return items;
  }

  const executor: DbExecutor = {
    async query<T extends DbRow = DbRow>(sql: string, params: unknown[] = []): Promise<T[]> {
      const s = sql.replace(/\s+/g, ' ').trim();

      if (s.startsWith('SELECT COUNT(*) AS cnt FROM categories')) {
        return [{ cnt: tables.categories.size }] as unknown as T[];
      }
      if (s.startsWith('SELECT COUNT(*) AS cnt FROM products WHERE is_active = 1 AND stock > 0 AND stock <= 5')) {
        const cnt = Array.from(tables.products.values()).filter(
          (p) => Number(p.is_active) === 1 && Number(p.stock) > 0 && Number(p.stock) <= 5
        ).length;
        return [{ cnt }] as unknown as T[];
      }
      if (s.startsWith('SELECT COUNT(*) AS cnt FROM products WHERE is_active = 1 AND stock = 0')) {
        const cnt = Array.from(tables.products.values()).filter(
          (p) => Number(p.is_active) === 1 && Number(p.stock) === 0
        ).length;
        return [{ cnt }] as unknown as T[];
      }
      if (s.startsWith('SELECT COUNT(*) AS cnt FROM products WHERE is_active = 1')) {
        const cnt = Array.from(tables.products.values()).filter((p) => Number(p.is_active) === 1).length;
        return [{ cnt }] as unknown as T[];
      }
      if (s.startsWith('SELECT COUNT(*) AS cnt FROM products')) {
        return [{ cnt: tables.products.size }] as unknown as T[];
      }
      if (s.startsWith('SELECT COUNT(*) AS cnt FROM banners')) {
        return [{ cnt: tables.banners.size }] as unknown as T[];
      }
      if (s.startsWith("SELECT COUNT(*) AS cnt FROM users WHERE role = 'customer'")) {
        const cnt = Array.from(tables.users.values()).filter((u) => u.role === 'customer').length;
        return [{ cnt }] as unknown as T[];
      }
      if (s.startsWith("SELECT COUNT(*) AS cnt FROM users WHERE role = 'admin' AND status = 'active'")) {
        const cnt = Array.from(tables.users.values()).filter(
          (u) => u.role === 'admin' && u.status === 'active'
        ).length;
        return [{ cnt }] as unknown as T[];
      }
      if (s.startsWith("SELECT COUNT(*) AS cnt FROM users WHERE role = 'admin'")) {
        const cnt = Array.from(tables.users.values()).filter((u) => u.role === 'admin').length;
        return [{ cnt }] as unknown as T[];
      }
      if (s.startsWith("SELECT COUNT(*) AS cnt FROM reviews WHERE moderation_status = 'pending'")) {
        const cnt = Array.from(tables.reviews.values()).filter((r) => r.moderation_status === 'pending').length;
        return [{ cnt }] as unknown as T[];
      }
      if (s.startsWith('SELECT COUNT(*) AS cnt, COALESCE(AVG(rating), 0) AS avg_rating FROM reviews')) {
        const approved = Array.from(tables.reviews.values()).filter(
          (r) => r.product_id === params[0] && r.moderation_status === 'approved'
        );
        const avg_rating = approved.length
          ? approved.reduce((sum, r) => sum + Number(r.rating), 0) / approved.length
          : 0;
        return [{ cnt: approved.length, avg_rating }] as unknown as T[];
      }
      if (s.startsWith('SELECT id, slug, sku, title, brand, images_json, price, mrp FROM products')) {
        return Array.from(tables.products.values()).slice(0, 3) as unknown as T[];
      }
      if (s.startsWith('SELECT id FROM users WHERE email = ?')) {
        const found = Array.from(tables.users.values()).find((u) => u.email === params[0]);
        return found ? ([{ id: found.id }] as unknown as T[]) : [];
      }
      if (s.startsWith('SELECT password_hash FROM users WHERE id = ?')) {
        const u = tables.users.get(String(params[0]));
        return u ? ([{ password_hash: u.password_hash }] as unknown as T[]) : [];
      }
      if (s.startsWith('SELECT id, email, role, status FROM users WHERE id = ?')) {
        const u = tables.users.get(String(params[0]));
        return u ? ([u] as unknown as T[]) : [];
      }
      if (s.includes('FROM users WHERE email = ?')) {
        const found = Array.from(tables.users.values()).find((u) => u.email === params[0]);
        return found ? ([found] as unknown as T[]) : [];
      }
      if (s.includes('FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token_hash = ?')) {
        const sess = Array.from(tables.sessions.values()).find((x) => x.token_hash === params[0]);
        if (!sess) return [];
        const user = tables.users.get(String(sess.user_id));
        if (!user) return [];
        return [{ ...user, expires_at: sess.expires_at, revoked_at: sess.revoked_at }] as unknown as T[];
      }
      if (s.includes('FROM login_history WHERE user_id = ?')) {
        const rows = Array.from(tables.login_history.values())
          .filter((l) => l.user_id === params[0])
          .sort((a, b) => String(b.logged_in_at).localeCompare(String(a.logged_in_at)));
        return rows as unknown as T[];
      }
      if (s.startsWith('SELECT COUNT(*) AS cnt FROM addresses WHERE user_id = ?')) {
        const cnt = Array.from(tables.addresses.values()).filter((a) => a.user_id === params[0]).length;
        return [{ cnt }] as unknown as T[];
      }
      if (s.startsWith('SELECT * FROM addresses WHERE user_id = ?')) {
        return Array.from(tables.addresses.values())
          .filter((a) => a.user_id === params[0])
          .sort((a, b) => Number(b.is_default) - Number(a.is_default)) as unknown as T[];
      }
      if (s.startsWith('SELECT * FROM addresses WHERE id = ? AND user_id = ?')) {
        const a = tables.addresses.get(String(params[0]));
        return a && a.user_id === params[1] ? ([a] as unknown as T[]) : [];
      }
      if (s.includes('FROM categories c') && s.includes('WHERE c.is_active = 1')) {
        return Array.from(tables.categories.values())
          .filter((c) => Number(c.is_active) === 1)
          .map((c): DbRow => {
            const product_count = Array.from(tables.products.values()).filter(
              (p) => p.category_id === c.id && Number(p.is_active) === 1
            ).length;
            return { ...c, product_count };
          })
          .sort((a, b) => Number(a.sort_order) - Number(b.sort_order)) as unknown as T[];
      }
      if (s.includes('FROM categories c') && s.includes('WHERE c.slug = ?')) {
        const found = Array.from(tables.categories.values()).find(
          (c) => c.slug === params[0] && Number(c.is_active) === 1
        );
        if (!found) return [];
        const product_count = Array.from(tables.products.values()).filter(
          (p) => p.category_id === found.id && Number(p.is_active) === 1
        ).length;
        return [{ ...found, product_count }] as unknown as T[];
      }
      if (s.includes('FROM categories c') && s.includes('GROUP BY c.id')) {
        return Array.from(tables.categories.values())
          .map((c): DbRow => {
            const product_count = Array.from(tables.products.values()).filter((p) => p.category_id === c.id).length;
            return { ...c, product_count };
          })
          .sort((a, b) => Number(a.sort_order) - Number(b.sort_order)) as unknown as T[];
      }
      if (s.startsWith('SELECT id FROM categories WHERE slug = ?')) {
        const found = Array.from(tables.categories.values()).find((c) => c.slug === params[0]);
        return found ? ([{ id: found.id }] as unknown as T[]) : [];
      }
      if (s.startsWith('SELECT * FROM categories WHERE id = ?')) {
        const c = tables.categories.get(String(params[0]));
        return c ? ([c] as unknown as T[]) : [];
      }
      if (s.startsWith('SELECT * FROM banners WHERE is_active = 1')) {
        return Array.from(tables.banners.values())
          .filter((b) => Number(b.is_active) === 1)
          .sort((a, b) => Number(a.sort_order) - Number(b.sort_order)) as unknown as T[];
      }
      if (s.startsWith('SELECT * FROM banners ORDER BY sort_order ASC')) {
        return Array.from(tables.banners.values()).sort(
          (a, b) => Number(a.sort_order) - Number(b.sort_order)
        ) as unknown as T[];
      }
      if (s.startsWith('SELECT * FROM banners WHERE id = ?')) {
        const b = tables.banners.get(String(params[0]));
        return b ? ([b] as unknown as T[]) : [];
      }
      if (s.startsWith('SELECT p.id, p.title, p.slug, p.brand, p.price, p.images_json, c.name AS category_name')) {
        const pat = String(params[0] || '');
        return Array.from(tables.products.values())
          .filter((p) => Number(p.is_active) === 1)
          .map((p): DbRow => {
            const cat = tables.categories.get(String(p.category_id));
            return { ...p, category_name: cat?.name || '' };
          })
          .filter(
            (p) =>
              likeMatch(p.title, pat) ||
              likeMatch(p.brand, pat) ||
              likeMatch(p.category_name, pat) ||
              likeMatch(p.tags_json, pat)
          )
          .sort((a, b) => Number(b.popularity_score) - Number(a.popularity_score))
          .slice(0, 6) as unknown as T[];
      }
      if (s.startsWith('SELECT name, slug FROM categories WHERE is_active = 1 AND name LIKE ?')) {
        const pat = String(params[0] || '');
        return Array.from(tables.categories.values())
          .filter((c) => Number(c.is_active) === 1 && likeMatch(c.name, pat))
          .slice(0, 3) as unknown as T[];
      }
      if (s.startsWith('SELECT DISTINCT p.brand FROM products p WHERE p.is_active = 1 AND p.brand LIKE ?')) {
        const pat = String(params[0] || '');
        const seen = new Set<string>();
        const out: DbRow[] = [];
        for (const p of tables.products.values()) {
          const brand = String(p.brand);
          if (Number(p.is_active) === 1 && likeMatch(brand, pat) && !seen.has(brand)) {
            seen.add(brand);
            out.push({ brand });
          }
        }
        return out.slice(0, 4) as unknown as T[];
      }
      if (s.startsWith('SELECT COUNT(*) AS total FROM products p JOIN categories c')) {
        const items = filterCatalogProducts(s, params);
        return [{ total: items.length }] as unknown as T[];
      }
      if (s.startsWith('SELECT COUNT(*) AS total FROM products p WHERE')) {
        let items = Array.from(tables.products.values());
        let idx = 0;
        if (s.includes('p.title LIKE ?')) {
          const pat = String(params[idx]);
          idx += 3;
          items = items.filter((p) => likeMatch(p.title, pat) || likeMatch(p.brand, pat) || likeMatch(p.sku, pat));
        }
        if (s.includes('p.category_id = ?')) {
          const cid = String(params[idx]);
          items = items.filter((p) => p.category_id === cid);
        }
        return [{ total: items.length }] as unknown as T[];
      }
      if (
        s.startsWith(
          'SELECT p.*, c.name AS category_name, c.slug AS category_slug FROM products p JOIN categories c ON c.id = p.category_id WHERE'
        ) &&
        s.includes('LIMIT ') &&
        !s.includes('p.is_active = 1 AND c.is_active = 1')
      ) {
        let items = Array.from(tables.products.values()).map((p): DbRow => {
          const cat = tables.categories.get(String(p.category_id));
          return { ...p, category_name: cat?.name || '', category_slug: cat?.slug || '' };
        });
        let idx = 0;
        if (s.includes('p.title LIKE ?')) {
          const pat = String(params[idx]);
          idx += 3;
          items = items.filter((p) => likeMatch(p.title, pat) || likeMatch(p.brand, pat) || likeMatch(p.sku, pat));
        }
        if (s.includes('p.category_id = ?')) {
          const cid = String(params[idx]);
          items = items.filter((p) => p.category_id === cid);
        }
        items.sort((a, b) => String(b.updated_at).localeCompare(String(a.updated_at)));
        const m = s.match(/LIMIT (\d+) OFFSET (\d+)/);
        if (m) {
          items = items.slice(Number(m[2]), Number(m[2]) + Number(m[1]));
        }
        return items as unknown as T[];
      }
      if (
        s.startsWith(
          'SELECT p.*, c.name AS category_name, c.slug AS category_slug FROM products p JOIN categories c ON c.id = p.category_id WHERE'
        ) &&
        s.includes('LIMIT ')
      ) {
        const items = filterCatalogProducts(s, params);
        if (s.includes('ORDER BY p.price ASC')) {
          items.sort((a, b) => Number(a.price) - Number(b.price) || String(a.id).localeCompare(String(b.id)));
        } else if (s.includes('ORDER BY p.price DESC')) {
          items.sort((a, b) => Number(b.price) - Number(a.price) || String(a.id).localeCompare(String(b.id)));
        } else if (s.includes('ORDER BY p.rating_avg DESC')) {
          items.sort((a, b) => Number(b.rating_avg) - Number(a.rating_avg) || String(a.id).localeCompare(String(b.id)));
        } else if (s.includes('ORDER BY p.created_at DESC')) {
          items.sort((a, b) => String(b.created_at).localeCompare(String(a.created_at)));
        } else {
          items.sort(
            (a, b) => Number(b.popularity_score) - Number(a.popularity_score) || String(a.id).localeCompare(String(b.id))
          );
        }
        const m = s.match(/LIMIT (\d+) OFFSET (\d+)/);
        if (m) {
          const lim = Number(m[1]);
          const off = Number(m[2]);
          return items.slice(off, off + lim) as unknown as T[];
        }
        return items as unknown as T[];
      }
      if (s.includes('GROUP BY p.brand')) {
        const items = filterCatalogProducts(s, params);
        const counts = new Map<string, number>();
        for (const p of items) {
          counts.set(String(p.brand), (counts.get(String(p.brand)) || 0) + 1);
        }
        return Array.from(counts.entries())
          .map(([name, count]) => ({ name, count }))
          .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name)) as unknown as T[];
      }
      if (s.includes('MIN(p.price)')) {
        const items = filterCatalogProducts(s, params);
        const prices = items.map((p) => Number(p.price));
        return [
          {
            minPrice: prices.length ? Math.min(...prices) : 0,
            maxPrice: prices.length ? Math.max(...prices) : 0,
          },
        ] as unknown as T[];
      }
      if (s.includes('WHERE (p.slug = ? OR p.id = ?) AND p.is_active = 1')) {
        const found = Array.from(tables.products.values()).find(
          (p) => (p.slug === params[0] || p.id === params[1]) && Number(p.is_active) === 1
        );
        if (!found) return [];
        const cat = tables.categories.get(String(found.category_id));
        return [{ ...found, category_name: cat?.name || '', category_slug: cat?.slug || '' }] as unknown as T[];
      }
      if (s.includes('WHERE p.category_id = ? AND p.id != ? AND p.is_active = 1')) {
        return Array.from(tables.products.values())
          .filter((p) => p.category_id === params[0] && p.id !== params[1] && Number(p.is_active) === 1)
          .slice(0, 4) as unknown as T[];
      }
      if (s.startsWith('SELECT id FROM products WHERE (id = ? OR slug = ?) AND is_active = 1')) {
        const found = Array.from(tables.products.values()).find(
          (p) => (p.id === params[0] || p.slug === params[1]) && Number(p.is_active) === 1
        );
        return found ? ([{ id: found.id }] as unknown as T[]) : [];
      }
      if (s.startsWith('SELECT id FROM products WHERE id = ? AND is_active = 1')) {
        const p = tables.products.get(String(params[0]));
        return p && Number(p.is_active) === 1 ? ([{ id: p.id }] as unknown as T[]) : [];
      }
      if (s.startsWith('SELECT id, rating_avg, rating_count FROM products WHERE id = ? OR slug = ?')) {
        const found = Array.from(tables.products.values()).find(
          (p) => p.id === params[0] || p.slug === params[1]
        );
        return found ? ([found] as unknown as T[]) : [];
      }
      if (s.startsWith('SELECT id FROM reviews WHERE product_id = ? AND user_id = ?')) {
        const found = Array.from(tables.reviews.values()).find(
          (r) => r.product_id === params[0] && r.user_id === params[1]
        );
        return found ? ([{ id: found.id }] as unknown as T[]) : [];
      }
      if (s.includes('FROM reviews r JOIN users u ON u.id = r.user_id WHERE r.product_id = ?')) {
        return Array.from(tables.reviews.values())
          .filter((r) => r.product_id === params[0] && r.moderation_status === 'approved')
          .map((r): DbRow => {
            const u = tables.users.get(String(r.user_id));
            return { ...r, user_name: u?.name || 'Verified Buyer' };
          })
          .sort((a, b) => String(b.created_at).localeCompare(String(a.created_at))) as unknown as T[];
      }
      if (s.startsWith('SELECT items_snapshot_json FROM orders WHERE user_id = ?')) {
        return Array.from(tables.orders.values())
          .filter((o) => o.user_id === params[0] && o.status !== 'cancelled')
          .map((o) => ({ items_snapshot_json: o.items_snapshot_json })) as unknown as T[];
      }
      if (s.startsWith('SELECT id, slug, title, brand, images_json, price, mrp, discount_percent, stock, is_active FROM products WHERE id IN')) {
        const idSet = new Set(params.map(String));
        return Array.from(tables.products.values()).filter((p) => idSet.has(String(p.id))) as unknown as T[];
      }
      if (
        s.startsWith('SELECT id, stock, is_active FROM products WHERE id = ?') ||
        s.startsWith('SELECT stock, is_active FROM products WHERE id = ?')
      ) {
        const p = tables.products.get(String(params[0]));
        return p ? ([p] as unknown as T[]) : [];
      }
      if (s.startsWith('SELECT * FROM products WHERE id = ?')) {
        const p = tables.products.get(String(params[0]));
        return p ? ([p] as unknown as T[]) : [];
      }
      if (s.startsWith('SELECT id, title, is_active FROM products WHERE id = ?')) {
        const p = tables.products.get(String(params[0]));
        return p ? ([p] as unknown as T[]) : [];
      }
      if (s.startsWith('SELECT quantity FROM cart_items WHERE user_id = ? AND product_id = ?')) {
        const c = tables.cart_items.get(`${params[0]}:${params[1]}`);
        return c ? ([c] as unknown as T[]) : [];
      }
      if (s.includes('FROM cart_items ci JOIN products p ON p.id = ci.product_id WHERE ci.user_id = ?')) {
        return Array.from(tables.cart_items.values())
          .filter((c) => c.user_id === params[0])
          .map((c): DbRow | null => {
            const p = tables.products.get(String(c.product_id));
            if (!p) return null;
            return { ...p, product_id: p.id, quantity: c.quantity };
          })
          .filter((x): x is DbRow => x !== null) as unknown as T[];
      }
      if (s.includes('FROM wishlists w JOIN products p')) {
        return Array.from(tables.wishlists.values())
          .filter((w) => w.user_id === params[0])
          .map((w): DbRow | null => {
            const p = tables.products.get(String(w.product_id));
            if (!p || Number(p.is_active) !== 1) return null;
            const cat = tables.categories.get(String(p.category_id));
            return { ...p, category_name: cat?.name || '', category_slug: cat?.slug || '' };
          })
          .filter((x): x is DbRow => x !== null) as unknown as T[];
      }
      if (s.startsWith('SELECT * FROM orders WHERE user_id = ?')) {
        return Array.from(tables.orders.values())
          .filter((o) => o.user_id === params[0])
          .sort((a, b) => String(b.created_at).localeCompare(String(a.created_at))) as unknown as T[];
      }
      if (s.startsWith('SELECT * FROM orders WHERE id = ? AND user_id = ?')) {
        const o = tables.orders.get(String(params[0]));
        return o && o.user_id === params[1] ? ([o] as unknown as T[]) : [];
      }
      if (s.startsWith('SELECT * FROM orders WHERE (id = ? OR order_number = ?) AND user_id = ?')) {
        const o = Array.from(tables.orders.values()).find(
          (x) => (x.id === params[0] || x.order_number === params[1]) && x.user_id === params[2]
        );
        return o ? ([o] as unknown as T[]) : [];
      }
      if (s.startsWith('SELECT * FROM orders WHERE id = ?')) {
        const o = tables.orders.get(String(params[0]));
        return o ? ([o] as unknown as T[]) : [];
      }
      if (s.includes('COALESCE(SUM(total), 0) AS total_revenue')) {
        const valid = Array.from(tables.orders.values()).filter((o) => o.status !== 'cancelled');
        const total_revenue = valid.reduce((sum, o) => sum + Number(o.total), 0);
        return [{ total_revenue, total_orders: tables.orders.size }] as unknown as T[];
      }
      if (s.startsWith('SELECT status, COUNT(*) AS count FROM orders GROUP BY status')) {
        const counts = new Map<string, number>();
        for (const o of tables.orders.values()) {
          counts.set(String(o.status), (counts.get(String(o.status)) || 0) + 1);
        }
        return Array.from(counts.entries()).map(([status, count]) => ({ status, count })) as unknown as T[];
      }
      if (s.startsWith("SELECT items_snapshot_json FROM orders WHERE status != 'cancelled'")) {
        return Array.from(tables.orders.values())
          .filter((o) => o.status !== 'cancelled')
          .map((o) => ({ items_snapshot_json: o.items_snapshot_json })) as unknown as T[];
      }
      if (s.startsWith('SELECT p.id, c.name AS category_name FROM products p JOIN categories c ON c.id = p.category_id')) {
        return Array.from(tables.products.values()).map((p) => {
          const cat = tables.categories.get(String(p.category_id));
          return { id: p.id, category_name: cat?.name || '' };
        }) as unknown as T[];
      }
      if (s.includes('FROM orders o JOIN users u ON u.id = o.user_id')) {
        let orders = Array.from(tables.orders.values()).map((o): DbRow => {
          const u = tables.users.get(String(o.user_id));
          return { ...o, customer_name: u?.name || 'Customer', customer_email: u?.email || '' };
        });
        if (s.includes('WHERE o.id = ?')) {
          orders = orders.filter((o) => o.id === params[0]);
        } else if (s.includes('WHERE o.status = ?')) {
          orders = orders.filter((o) => o.status === params[0]);
        }
        return orders.sort((a, b) => String(b.created_at).localeCompare(String(a.created_at))) as unknown as T[];
      }
      if (s.includes('FROM users') && s.includes('ORDER BY created_at DESC')) {
        let users = Array.from(tables.users.values());
        if (s.includes('name LIKE ?')) {
          const pat = String(params[0] || '');
          users = users.filter((u) => likeMatch(u.name, pat) || likeMatch(u.email, pat));
        }
        return users.sort((a, b) => String(b.created_at).localeCompare(String(a.created_at))) as unknown as T[];
      }
      if (s.includes('FROM reviews r JOIN users u ON u.id = r.user_id JOIN products p')) {
        let rows = Array.from(tables.reviews.values()).map((r): DbRow => {
          const u = tables.users.get(String(r.user_id));
          const p = tables.products.get(String(r.product_id));
          return {
            ...r,
            user_name: u?.name || 'Customer',
            user_email: u?.email || '',
            product_title: p?.title || '',
            product_slug: p?.slug || '',
          };
        });
        if (s.includes('WHERE r.moderation_status = ?')) {
          rows = rows.filter((r) => r.moderation_status === params[0]);
        }
        return rows.sort((a, b) => String(b.created_at).localeCompare(String(a.created_at))) as unknown as T[];
      }
      if (s.startsWith('SELECT id, product_id FROM reviews WHERE id = ?')) {
        const r = tables.reviews.get(String(params[0]));
        return r ? ([{ id: r.id, product_id: r.product_id }] as unknown as T[]) : [];
      }
      if (s.startsWith('SELECT id, slug FROM categories WHERE id = ?')) {
        const c = tables.categories.get(String(params[0]));
        return c ? ([c] as unknown as T[]) : [];
      }
      if (s.startsWith('SELECT id FROM products WHERE sku = ?')) {
        const p = Array.from(tables.products.values()).find((x) => x.sku === params[0]);
        return p ? ([{ id: p.id }] as unknown as T[]) : [];
      }
      if (s.includes('FROM products p JOIN categories c ON c.id = p.category_id WHERE p.id = ?')) {
        const p = tables.products.get(String(params[0]));
        if (!p) return [];
        const c = tables.categories.get(String(p.category_id));
        return [{ ...p, category_name: c?.name || '', category_slug: c?.slug || '' }] as unknown as T[];
      }
      if (s.startsWith('SELECT * FROM audit_logs ORDER BY created_at DESC')) {
        return Array.from(tables.audit_logs.values()).reverse() as unknown as T[];
      }
      return [];
    },
    async queryOne<T extends DbRow = DbRow>(sql: string, params: unknown[] = []): Promise<T | undefined> {
      const rows = await this.query<T>(sql, params);
      return rows[0];
    },
    async execute(sql: string, params: unknown[] = []): Promise<DbExecResult> {
      const s = sql.replace(/\s+/g, ' ').trim();

      if (s.startsWith('INSERT IGNORE INTO categories') || s.startsWith('INSERT INTO categories')) {
        const id = String(params[0]);
        const isSeed = s.startsWith('INSERT IGNORE');
        if (!tables.categories.has(id)) {
          tables.categories.set(id, {
            id,
            name: params[1],
            slug: params[2],
            description: params[3],
            image_url: params[4],
            icon_name: params[5],
            sort_order: params[6],
            is_active: isSeed ? 1 : params[7],
            created_at: isSeed ? params[7] : params[8],
          });
          return { affectedRows: 1 };
        }
        return { affectedRows: 0 };
      }
      if (s.startsWith('UPDATE categories SET name = ?')) {
        const c = tables.categories.get(String(params[4]));
        if (!c) return { affectedRows: 0 };
        c.name = params[0];
        c.description = params[1];
        c.sort_order = params[2];
        c.is_active = params[3];
        return { affectedRows: 1 };
      }
      if (s.startsWith('INSERT IGNORE INTO products') || s.startsWith('INSERT INTO products')) {
        const id = String(params[0]);
        if (!tables.products.has(id)) {
          const isAdminInsert = s.startsWith('INSERT INTO products');
          tables.products.set(id, {
            id,
            title: params[1],
            slug: params[2],
            sku: params[3],
            description: params[4],
            category_id: params[5],
            brand: params[6],
            images_json: params[7],
            price: params[8],
            mrp: params[9],
            discount_percent: params[10],
            stock: params[11],
            highlights_json: params[12],
            specifications_json: params[13],
            tags_json: params[14],
            seller_name: params[15],
            delivery_note: isAdminInsert ? 'Estimated 2–4 business days (configurable demo estimate)' : params[16],
            rating_avg: isAdminInsert ? 0 : params[17],
            rating_count: isAdminInsert ? 0 : params[18],
            popularity_score: isAdminInsert ? 100 : params[19],
            is_featured: isAdminInsert ? params[16] : params[20],
            is_active: isAdminInsert ? params[17] : 1,
            created_at: isAdminInsert ? params[18] : params[21],
            updated_at: isAdminInsert ? params[19] : params[22],
          });
          return { affectedRows: 1 };
        }
        return { affectedRows: 0 };
      }
      if (s.startsWith('UPDATE products SET title = ?')) {
        const p = tables.products.get(String(params[15]));
        if (!p) return { affectedRows: 0 };
        p.title = params[0];
        p.description = params[1];
        p.category_id = params[2];
        p.brand = params[3];
        p.images_json = params[4];
        p.price = params[5];
        p.mrp = params[6];
        p.discount_percent = params[7];
        p.stock = params[8];
        p.highlights_json = params[9];
        p.specifications_json = params[10];
        p.tags_json = params[11];
        p.is_featured = params[12];
        p.is_active = params[13];
        p.updated_at = params[14];
        return { affectedRows: 1 };
      }
      if (s.startsWith('UPDATE products SET is_active = 0')) {
        const p = tables.products.get(String(params[1]));
        if (!p) return { affectedRows: 0 };
        p.is_active = 0;
        p.updated_at = params[0];
        return { affectedRows: 1 };
      }
      if (s.startsWith('DELETE FROM products WHERE id = ?')) {
        return { affectedRows: tables.products.delete(String(params[0])) ? 1 : 0 };
      }
      if (s.startsWith('UPDATE products SET rating_avg = ?')) {
        const p = tables.products.get(String(params[2]));
        if (!p) return { affectedRows: 0 };
        p.rating_avg = params[0];
        p.rating_count = params[1];
        return { affectedRows: 1 };
      }
      if (s.startsWith('INSERT IGNORE INTO banners') || s.startsWith('INSERT INTO banners')) {
        const id = String(params[0]);
        const isSeed = s.startsWith('INSERT IGNORE');
        if (!tables.banners.has(id)) {
          tables.banners.set(id, {
            id,
            title: params[1],
            subtitle: params[2],
            cta_label: params[3],
            placement: params[4],
            image_url: params[5],
            target_route: params[6],
            sort_order: params[7],
            is_active: isSeed ? 1 : params[8],
            created_at: isSeed ? params[8] : params[9],
          });
          return { affectedRows: 1 };
        }
        return { affectedRows: 0 };
      }
      if (s.startsWith('UPDATE banners SET title = ?')) {
        const b = tables.banners.get(String(params[5]));
        if (!b) return { affectedRows: 0 };
        b.title = params[0];
        b.subtitle = params[1];
        b.cta_label = params[2];
        b.target_route = params[3];
        b.is_active = params[4];
        return { affectedRows: 1 };
      }
      if (s.startsWith('DELETE FROM banners WHERE id = ?')) {
        return { affectedRows: tables.banners.delete(String(params[0])) ? 1 : 0 };
      }
      if (s.startsWith('INSERT IGNORE INTO users') || s.startsWith('INSERT INTO users')) {
        const id = String(params[0]);
        const isAdmin = s.includes("'admin'");
        const isDemoSeed = s.startsWith('INSERT IGNORE INTO users');
        tables.users.set(id, {
          id,
          name: params[1],
          email: params[2],
          phone: isAdmin ? '' : params[3],
          password_hash: isAdmin ? params[3] : params[4],
          role: isAdmin ? 'admin' : 'customer',
          status: 'active',
          last_login_at: isDemoSeed ? null : params[5],
          created_at: isDemoSeed ? params[5] : params[6],
          updated_at: isDemoSeed ? params[6] : params[7],
        });
        return { affectedRows: 1 };
      }
      if (s.startsWith('UPDATE users SET last_login_at = ?')) {
        const u = tables.users.get(String(params[2]));
        if (u) {
          u.last_login_at = params[0];
          u.updated_at = params[1];
          return { affectedRows: 1 };
        }
        return { affectedRows: 0 };
      }
      if (s.startsWith('UPDATE users SET name = ?, phone = ?')) {
        const u = tables.users.get(String(params[3]));
        if (!u) return { affectedRows: 0 };
        u.name = params[0];
        u.phone = params[1];
        u.updated_at = params[2];
        return { affectedRows: 1 };
      }
      if (s.startsWith('UPDATE users SET password_hash = ?')) {
        const u = tables.users.get(String(params[2]));
        if (!u) return { affectedRows: 0 };
        u.password_hash = params[0];
        u.updated_at = params[1];
        return { affectedRows: 1 };
      }
      if (s.startsWith("UPDATE users SET status = 'deletion_requested'")) {
        const u = tables.users.get(String(params[1]));
        if (!u) return { affectedRows: 0 };
        u.status = 'deletion_requested';
        u.updated_at = params[0];
        return { affectedRows: 1 };
      }
      if (s.startsWith('UPDATE users SET role = ?, status = ?')) {
        const u = tables.users.get(String(params[3]));
        if (!u) return { affectedRows: 0 };
        u.role = params[0];
        u.status = params[1];
        u.updated_at = params[2];
        return { affectedRows: 1 };
      }
      if (s.startsWith('INSERT INTO sessions')) {
        const id = String(params[0]);
        tables.sessions.set(id, {
          id,
          token_hash: params[1],
          user_id: params[2],
          expires_at: params[3],
          revoked_at: null,
          created_at: params[4],
        });
        return { affectedRows: 1 };
      }
      if (s.startsWith('UPDATE sessions SET revoked_at = ? WHERE token_hash = ?')) {
        for (const sess of tables.sessions.values()) {
          if (sess.token_hash === params[1]) sess.revoked_at = params[0];
        }
        return { affectedRows: 1 };
      }
      if (s.startsWith('UPDATE sessions SET revoked_at = ? WHERE user_id = ?')) {
        for (const sess of tables.sessions.values()) {
          if (sess.user_id === params[1]) sess.revoked_at = params[0];
        }
        return { affectedRows: 1 };
      }
      if (s.startsWith('INSERT INTO login_history')) {
        const id = String(params[0]);
        tables.login_history.set(id, {
          id,
          user_id: params[1],
          email: params[2],
          ip_address: params[3],
          user_agent: params[4],
          success: params[5],
          failure_reason: params[6],
          logged_in_at: params[7],
        });
        return { affectedRows: 1 };
      }
      if (s.startsWith('INSERT INTO password_reset_requests')) {
        const id = String(params[0]);
        tables.password_reset_requests.set(id, {
          id,
          user_id: params[1],
          token_hash: params[2],
          expires_at: params[3],
          created_at: params[4],
        });
        return { affectedRows: 1 };
      }
      if (s.startsWith('INSERT IGNORE INTO addresses') || s.startsWith('INSERT INTO addresses')) {
        const id = String(params[0]);
        const isSeed = s.startsWith('INSERT IGNORE');
        tables.addresses.set(id, {
          id,
          user_id: params[1],
          label: isSeed ? 'Home' : params[2],
          full_name: isSeed ? params[2] : params[3],
          phone: isSeed ? params[3] : params[4],
          line1: isSeed ? params[4] : params[5],
          line2: isSeed ? params[5] : params[6],
          city: isSeed ? params[6] : params[7],
          state: isSeed ? params[7] : params[8],
          pincode: isSeed ? params[8] : params[9],
          is_default: isSeed ? 1 : params[10],
          created_at: isSeed ? params[9] : params[11],
        });
        return { affectedRows: 1 };
      }
      if (s.startsWith('UPDATE addresses SET is_default = 0')) {
        for (const a of tables.addresses.values()) {
          if (a.user_id === params[0]) a.is_default = 0;
        }
        return { affectedRows: 1 };
      }
      if (s.startsWith('DELETE FROM addresses WHERE id = ? AND user_id = ?')) {
        const a = tables.addresses.get(String(params[0]));
        if (a && a.user_id === params[1]) {
          tables.addresses.delete(String(params[0]));
          return { affectedRows: 1 };
        }
        return { affectedRows: 0 };
      }
      if (s.startsWith('INSERT INTO cart_items')) {
        tables.cart_items.set(`${params[0]}:${params[1]}`, {
          user_id: params[0],
          product_id: params[1],
          quantity: params[2],
          updated_at: params[3],
        });
        return { affectedRows: 1 };
      }
      if (s.startsWith('UPDATE cart_items SET quantity = ?')) {
        const entry = tables.cart_items.get(`${params[2]}:${params[3]}`);
        if (entry) {
          entry.quantity = params[0];
          entry.updated_at = params[1];
          return { affectedRows: 1 };
        }
        return { affectedRows: 0 };
      }
      if (s.startsWith('DELETE FROM cart_items WHERE user_id = ? AND product_id = ?')) {
        return { affectedRows: tables.cart_items.delete(`${params[0]}:${params[1]}`) ? 1 : 0 };
      }
      if (s.startsWith('DELETE FROM cart_items WHERE user_id = ?')) {
        for (const [k, v] of tables.cart_items.entries()) {
          if (v.user_id === params[0]) tables.cart_items.delete(k);
        }
        return { affectedRows: 1 };
      }
      if (s.startsWith('INSERT IGNORE INTO wishlists')) {
        tables.wishlists.set(`${params[0]}:${params[1]}`, {
          user_id: params[0],
          product_id: params[1],
          created_at: params[2],
        });
        return { affectedRows: 1 };
      }
      if (s.startsWith('DELETE FROM wishlists WHERE user_id = ? AND product_id = ?')) {
        return { affectedRows: tables.wishlists.delete(`${params[0]}:${params[1]}`) ? 1 : 0 };
      }
      if (s.startsWith('UPDATE products SET stock = stock - ?')) {
        const p = tables.products.get(String(params[3]));
        const qty = Number(params[0]);
        if (!p || Number(p.stock) < Number(params[4])) return { affectedRows: 0 };
        p.stock = Number(p.stock) - qty;
        p.popularity_score = Number(p.popularity_score) + Number(params[1]);
        p.updated_at = params[2];
        return { affectedRows: 1 };
      }
      if (s.startsWith('UPDATE products SET stock = stock + ?')) {
        const p = tables.products.get(String(params[2]));
        if (!p) return { affectedRows: 0 };
        p.stock = Number(p.stock) + Number(params[0]);
        p.updated_at = params[1];
        return { affectedRows: 1 };
      }
      if (s.startsWith('INSERT IGNORE INTO orders') || s.startsWith('INSERT INTO orders')) {
        const id = String(params[0]);
        const isSeed = s.startsWith('INSERT IGNORE');
        tables.orders.set(id, {
          id,
          order_number: params[1],
          user_id: params[2],
          address_snapshot_json: params[3],
          items_snapshot_json: params[4],
          delivery_option: isSeed ? 'standard_demo' : params[5],
          subtotal: isSeed ? params[5] : params[6],
          delivery_fee: isSeed ? 0 : params[7],
          tax_amount: 0,
          total: isSeed ? params[6] : params[8],
          status: isSeed ? 'delivered' : 'placed',
          status_history_json: isSeed ? params[7] : params[9],
          simulated_payment_state: 'demo_paid_simulation',
          notes: isSeed ? 'Seeded sample order' : params[10],
          created_at: isSeed ? params[8] : params[11],
          updated_at: isSeed ? params[9] : params[12],
        });
        return { affectedRows: 1 };
      }
      if (s.startsWith("UPDATE orders SET status = 'cancelled'")) {
        const o = tables.orders.get(String(params[2]));
        if (o) {
          o.status = 'cancelled';
          o.status_history_json = params[0];
          o.updated_at = params[1];
          return { affectedRows: 1 };
        }
        return { affectedRows: 0 };
      }
      if (s.startsWith('UPDATE orders SET status = ?')) {
        const o = tables.orders.get(String(params[3]));
        if (o) {
          o.status = params[0];
          o.status_history_json = params[1];
          o.updated_at = params[2];
          return { affectedRows: 1 };
        }
        return { affectedRows: 0 };
      }
      if (s.startsWith('INSERT IGNORE INTO reviews') || s.startsWith('INSERT INTO reviews')) {
        const id = String(params[0]);
        const isSeed = s.startsWith('INSERT IGNORE');
        if (!tables.reviews.has(id)) {
          tables.reviews.set(id, {
            id,
            product_id: params[1],
            user_id: params[2],
            rating: isSeed ? (s.includes('VALUES (?, ?, ?, 5') ? 5 : 4) : params[3],
            title: isSeed ? params[3] : params[4],
            body: isSeed ? params[4] : params[5],
            is_verified_purchase: isSeed ? (s.includes('5, ?, ?, 1') ? 1 : 0) : params[6],
            moderation_status: 'approved',
            created_at: isSeed ? params[5] : params[7],
          });
          return { affectedRows: 1 };
        }
        return { affectedRows: 0 };
      }
      if (s.startsWith('UPDATE reviews SET moderation_status = ?')) {
        const r = tables.reviews.get(String(params[1]));
        if (!r) return { affectedRows: 0 };
        r.moderation_status = params[0];
        return { affectedRows: 1 };
      }
      if (s.startsWith('INSERT INTO audit_logs')) {
        const id = String(params[0]);
        tables.audit_logs.set(id, {
          id,
          actor_id: params[1],
          actor_email: params[2],
          action: params[3],
          resource: params[4],
          resource_id: params[5],
          metadata_json: params[6],
          created_at: params[7],
        });
        return { affectedRows: 1 };
      }
      return { affectedRows: 0 };
    },
  };

  return {
    ...executor,
    async withTransaction<T>(fn: (tx: DbExecutor) => Promise<T>): Promise<T> {
      return fn(executor);
    },
    async ping() {
      if (options?.onPing) {
        return options.onPing();
      }
      return {
        latencyMs: 1,
        database: 'ecommerce_db',
        host: 'localhost:3306',
        tablesFound: 13,
      };
    },
    async close() {
      return;
    },
  };
}
