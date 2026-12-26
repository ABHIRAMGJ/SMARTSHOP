import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import multer from 'multer';
import type { Request, Response } from 'express';

export const UPLOADS_DIR = path.resolve(process.cwd(), 'uploads');

if (!fs.existsSync(UPLOADS_DIR)) {
  fs.mkdirSync(UPLOADS_DIR, { recursive: true });
}

const ALLOWED_MIME: Record<string, string> = {
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
};

export const uploadProductImage = multer({
  storage: multer.diskStorage({
    destination: (_req, _file, cb) => {
      cb(null, UPLOADS_DIR);
    },
    filename: (_req, file, cb) => {
      const ext = ALLOWED_MIME[file.mimetype] || '.jpg';
      const safeName = `${crypto.randomUUID()}${ext}`;
      const resolved = path.resolve(UPLOADS_DIR, safeName);
      if (!resolved.startsWith(UPLOADS_DIR + path.sep)) {
        cb(new Error('Invalid upload path'), '');
        return;
      }
      cb(null, safeName);
    },
  }),
  limits: {
    fileSize: 3 * 1024 * 1024, // 3 MB
    files: 1,
  },
  fileFilter: (_req, file, cb) => {
    if (!ALLOWED_MIME[file.mimetype]) {
      cb(new Error('Only JPEG, PNG, and WebP images are permitted.'));
      return;
    }
    cb(null, true);
  },
});

function escapeXml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function hashSeed(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

const PALETTES = [
  { bg1: '#F8FAFC', bg2: '#E2E8F0', accent: '#1D4ED8', ink: '#0F172A' },
  { bg1: '#F8FAFC', bg2: '#DBEAFE', accent: '#2563EB', ink: '#1E293B' },
  { bg1: '#FAF9F6', bg2: '#EAE6DF', accent: '#334155', ink: '#0F172A' },
  { bg1: '#F4F6F8', bg2: '#E5E9F0', accent: '#0F766E', ink: '#1E293B' },
  { bg1: '#F9FAFB', bg2: '#E5E7EB', accent: '#4338CA', ink: '#111827' },
  { bg1: '#F8FAFC', bg2: '#E0E7FF', accent: '#1E40AF', ink: '#0F172A' },
];

function getSilhouettePath(categorySlug: string, title: string): string {
  const lower = `${categorySlug} ${title}`.toLowerCase();

  if (lower.includes('headphone') || lower.includes('earbud') || lower.includes('audio') || lower.includes('speaker')) {
    return `
      <path d="M120 175 C120 115, 280 115, 280 175" fill="none" stroke="currentColor" stroke-width="10" stroke-linecap="round"/>
      <rect x="104" y="165" width="32" height="58" rx="14" fill="currentColor"/>
      <rect x="264" y="165" width="32" height="58" rx="14" fill="currentColor"/>
      <circle cx="200" cy="185" r="18" fill="none" stroke="currentColor" stroke-width="2.5" opacity="0.22"/>
    `;
  }
  if (lower.includes('laptop') || lower.includes('mac') || lower.includes('ultrabook') || lower.includes('monitor')) {
    return `
      <rect x="116" y="102" width="168" height="106" rx="8" fill="none" stroke="currentColor" stroke-width="7"/>
      <rect x="128" y="114" width="144" height="82" rx="3" fill="currentColor" opacity="0.12"/>
      <path d="M96 216 L304 216 L292 228 L108 228 Z" fill="currentColor"/>
    `;
  }
  if (lower.includes('phone') || lower.includes('tablet') || lower.includes('mobile') || lower.includes('powerbank')) {
    return `
      <rect x="154" y="84" width="92" height="156" rx="14" fill="none" stroke="currentColor" stroke-width="7"/>
      <rect x="164" y="98" width="72" height="122" rx="6" fill="currentColor" opacity="0.12"/>
      <circle cx="200" cy="230" r="4" fill="currentColor"/>
      <rect x="184" y="90" width="32" height="4" rx="2" fill="currentColor" opacity="0.5"/>
    `;
  }
  if (lower.includes('watch') || lower.includes('band')) {
    return `
      <rect x="174" y="78" width="52" height="34" rx="6" fill="currentColor" opacity="0.75"/>
      <rect x="174" y="212" width="52" height="34" rx="6" fill="currentColor" opacity="0.75"/>
      <rect x="156" y="106" width="88" height="112" rx="22" fill="none" stroke="currentColor" stroke-width="7"/>
      <circle cx="200" cy="162" r="24" fill="currentColor" opacity="0.12"/>
      <path d="M200 144 L200 162 L214 170" fill="none" stroke="currentColor" stroke-width="4" stroke-linecap="round"/>
    `;
  }
  if (lower.includes('fashion') || lower.includes('shirt') || lower.includes('kurta') || lower.includes('jacket') || lower.includes('tee') || lower.includes('hoodie') || lower.includes('dress')) {
    return `
      <path d="M148 96 L176 86 Q200 104 224 86 L252 96 L284 134 L258 156 L244 140 L244 236 L156 236 L156 140 L142 156 L116 134 Z" fill="currentColor" opacity="0.14" stroke="currentColor" stroke-width="6" stroke-linejoin="round"/>
      <line x1="200" y1="102" x2="200" y2="234" stroke="currentColor" stroke-width="3" stroke-dasharray="6 6" opacity="0.55"/>
    `;
  }
  if (lower.includes('shoe') || lower.includes('sneaker') || lower.includes('boot') || lower.includes('running')) {
    return `
      <path d="M108 192 C112 156, 138 144, 166 136 L192 154 C214 166, 250 168, 282 178 C294 182, 294 206, 282 212 L112 212 C106 212, 106 202, 108 192 Z" fill="currentColor" opacity="0.16" stroke="currentColor" stroke-width="6" stroke-linejoin="round"/>
      <line x1="114" y1="200" x2="282" y2="200" stroke="currentColor" stroke-width="5"/>
    `;
  }
  if (lower.includes('book') || lower.includes('journal') || lower.includes('stationery') || lower.includes('notebook')) {
    return `
      <rect x="134" y="88" width="132" height="154" rx="8" fill="currentColor" opacity="0.12" stroke="currentColor" stroke-width="6"/>
      <line x1="158" y1="90" x2="158" y2="240" stroke="currentColor" stroke-width="5"/>
      <line x1="176" y1="126" x2="242" y2="126" stroke="currentColor" stroke-width="5" stroke-linecap="round"/>
      <line x1="176" y1="146" x2="228" y2="146" stroke="currentColor" stroke-width="4" stroke-linecap="round" opacity="0.5"/>
    `;
  }
  if (lower.includes('beauty') || lower.includes('serum') || lower.includes('cream') || lower.includes('cleanser') || lower.includes('perfume')) {
    return `
      <rect x="176" y="84" width="48" height="28" rx="4" fill="currentColor"/>
      <rect x="184" y="112" width="32" height="16" fill="currentColor" opacity="0.6"/>
      <rect x="154" y="128" width="92" height="114" rx="16" fill="currentColor" opacity="0.14" stroke="currentColor" stroke-width="6"/>
      <rect x="170" y="156" width="60" height="52" rx="4" fill="currentColor" opacity="0.18"/>
    `;
  }
  if (lower.includes('backpack') || lower.includes('bag') || lower.includes('tote') || lower.includes('wallet')) {
    return `
      <path d="M174 102 C174 82, 226 82, 226 102" fill="none" stroke="currentColor" stroke-width="7"/>
      <rect x="138" y="104" width="124" height="136" rx="22" fill="currentColor" opacity="0.14" stroke="currentColor" stroke-width="6"/>
      <rect x="160" y="160" width="80" height="58" rx="10" fill="none" stroke="currentColor" stroke-width="4"/>
    `;
  }
  // Home / Kitchen / General appliance
  return `
    <path d="M150 112 L250 112 L262 222 C262 232, 254 238, 244 238 L156 238 C146 238, 138 232, 138 222 Z" fill="currentColor" opacity="0.14" stroke="currentColor" stroke-width="6"/>
    <path d="M254 134 C282 134, 282 196, 258 196" fill="none" stroke="currentColor" stroke-width="6"/>
    <rect x="178" y="94" width="44" height="18" rx="4" fill="currentColor"/>
  `;
}

export function renderProductSvg(req: Request, res: Response): void {
  const slug = String(req.params.slug || 'product').replace(/\.svg$/i, '');
  const brand = String(req.query.brand || 'SWAMI').slice(0, 24);
  const category = String(req.query.category || 'catalog').slice(0, 30);
  const title = String(req.query.title || slug.replace(/-/g, ' ')).slice(0, 36);
  const variant = Number(req.query.v || 0);

  const seed = hashSeed(slug) + variant;
  const palette = PALETTES[seed % PALETTES.length];
  const silhouette = getSilhouettePath(category, `${title} ${slug}`);

  const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 300" width="400" height="300" role="img" aria-label="${escapeXml(title)}">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="${palette.bg1}"/>
      <stop offset="100%" stop-color="${palette.bg2}"/>
    </linearGradient>
    <radialGradient id="pedestal" cx="50%" cy="50%" r="50%">
      <stop offset="0%" stop-color="${palette.accent}" stop-opacity="0.12"/>
      <stop offset="100%" stop-color="${palette.accent}" stop-opacity="0"/>
    </radialGradient>
  </defs>
  <rect width="400" height="300" fill="url(#bg)"/>
  <ellipse cx="200" cy="242" rx="118" ry="18" fill="url(#pedestal)"/>
  <g style="color: ${palette.ink}" transform="${variant === 1 ? 'translate(16, -6) scale(0.94)' : variant === 2 ? 'translate(-12, 8) scale(0.92)' : ''}">
    ${silhouette}
  </g>
  <text x="24" y="34" font-family="system-ui, -apple-system, sans-serif" font-size="11" font-weight="700" letter-spacing="1.5" fill="${palette.accent}">${escapeXml(brand.toUpperCase())}</text>
</svg>`;

  res.setHeader('Content-Type', 'image/svg+xml; charset=utf-8');
  res.setHeader('Cache-Control', 'public, max-age=86400');
  res.send(svg);
}
