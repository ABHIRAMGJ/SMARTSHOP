import crypto from 'crypto';
import { calculateDiscountPercent, slugifyText } from '../src/utils/commerce';
import type { DbAdapter } from './db';
import { hashPassword } from './security';

export interface CategorySeed {
  id: string;
  name: string;
  slug: string;
  description: string;
  imageUrl: string;
  iconName: string;
  sortOrder: number;
}

const IMG_ELEC_AUDIO_PHONE = '/src/assets/images/cat_electronics_1797241345185.jpg';
const IMG_ELEC_LAPTOP_WATCH = '/src/assets/images/prod_laptop_smartwatch_1797335129689.jpg';
const IMG_ELEC_HERO = '/src/assets/images/hero_electronics_banner_1797241345042.jpg';

const IMG_FASHION_CASUAL = '/src/assets/images/cat_fashion_1797241345251.jpg';
const IMG_FASHION_KURTA = '/src/assets/images/prod_kurta_chinos_1797335129545.jpg';
const IMG_FASHION_HERO = '/src/assets/images/hero_fashion_home_1797241346849.jpg';

const IMG_HOME_TOWEL = '/src/assets/images/cat_home_beauty_1797241346091.jpg';
const IMG_HOME_LIGHTING = '/src/assets/images/prod_home_lighting_1797335132528.jpg';

const IMG_BEAUTY_SKINCARE = '/src/assets/images/prod_beauty_skincare_1797335129860.jpg';
const IMG_BOOKS_CARRY = '/src/assets/images/cat_books_accessories_1797241346202.jpg';
const IMG_SPORTS_FITNESS = '/src/assets/images/prod_sports_fitness_1797335131422.jpg';
const IMG_KITCHEN_APPLIANCES = '/src/assets/images/prod_kitchen_appliances_1797335132670.jpg';

export const CATEGORIES: CategorySeed[] = [
  {
    id: 'cat-electronics',
    name: 'Electronics',
    slug: 'electronics',
    description: 'Laptops, wireless audio, smartwatches, tablets, and everyday tech.',
    imageUrl: IMG_ELEC_AUDIO_PHONE,
    iconName: 'Laptop',
    sortOrder: 1,
  },
  {
    id: 'cat-fashion',
    name: 'Fashion',
    slug: 'fashion',
    description: 'Breathable linen, tailored menswear, ethnic staples, and footwear.',
    imageUrl: IMG_FASHION_CASUAL,
    iconName: 'Shirt',
    sortOrder: 2,
  },
  {
    id: 'cat-home-living',
    name: 'Home & Living',
    slug: 'home-living',
    description: 'Architectural lighting, woven linens, ceramics, and workspace decor.',
    imageUrl: IMG_HOME_LIGHTING,
    iconName: 'Lamp',
    sortOrder: 3,
  },
  {
    id: 'cat-beauty-care',
    name: 'Beauty & Care',
    slug: 'beauty-care',
    description: 'Botanical serums, daily SPF, gentle cleansers, and grooming essentials.',
    imageUrl: IMG_BEAUTY_SKINCARE,
    iconName: 'Sparkles',
    sortOrder: 4,
  },
  {
    id: 'cat-books-stationery',
    name: 'Books & Stationery',
    slug: 'books-stationery',
    description: 'Bestselling non-fiction, engineering guides, notebooks, and fountain pens.',
    imageUrl: IMG_BOOKS_CARRY,
    iconName: 'BookOpen',
    sortOrder: 5,
  },
  {
    id: 'cat-accessories',
    name: 'Accessories',
    slug: 'accessories',
    description: 'Commuter backpacks, leather wallets, laptop sleeves, and travel organizers.',
    imageUrl: IMG_BOOKS_CARRY,
    iconName: 'Briefcase',
    sortOrder: 6,
  },
  {
    id: 'cat-sports-fitness',
    name: 'Sports & Fitness',
    slug: 'sports-fitness',
    description: 'Running shoes, yoga mats, resistance sets, and hydration flasks.',
    imageUrl: IMG_SPORTS_FITNESS,
    iconName: 'Dumbbell',
    sortOrder: 7,
  },
  {
    id: 'cat-kitchen-appliances',
    name: 'Kitchen & Appliances',
    slug: 'kitchen-appliances',
    description: 'Pour-over kettles, espresso makers, air fryers, and stoneware.',
    imageUrl: IMG_KITCHEN_APPLIANCES,
    iconName: 'Coffee',
    sortOrder: 8,
  },
];

export const BANNERS_SEED = [
  {
    id: 'ban-hero-1',
    title: 'Flagship Tech & Studio Audio',
    subtitle: 'Curated ultrabooks, active noise-canceling headphones, and titanium wearables with transparent INR pricing.',
    ctaLabel: 'Shop Electronics',
    placement: 'hero',
    imageUrl: '/src/assets/images/hero_electronics_banner_1797241345042.jpg',
    targetRoute: '/products?category=electronics',
    sortOrder: 1,
  },
  {
    id: 'ban-hero-2',
    title: 'Modern Indian Living & Linen',
    subtitle: 'Breathable European flax shirts, handcrafted stoneware, and warm architectural lighting.',
    ctaLabel: 'Explore Fashion & Home',
    placement: 'hero',
    imageUrl: '/src/assets/images/hero_fashion_home_1797241346849.jpg',
    targetRoute: '/products?category=home-living',
    sortOrder: 2,
  },
  {
    id: 'ban-strip-1',
    title: 'Workspace & Everyday Carry',
    subtitle: 'Hardcover technical editions, fountain pens, and weather-sealed commuter packs.',
    ctaLabel: 'Browse Accessories',
    placement: 'strip',
    imageUrl: '/src/assets/images/cat_books_accessories_1797241346202.jpg',
    targetRoute: '/products?category=accessories',
    sortOrder: 3,
  },
] as const;

export function resolveSeedProductImages(categorySlug: string, titleOrNoun: string): string[] {
  const lower = `${categorySlug} ${titleOrNoun}`.toLowerCase();

  if (categorySlug === 'electronics') {
    if (lower.includes('laptop') || lower.includes('ultrabook') || lower.includes('smartwatch') || lower.includes('watch')) {
      return [IMG_ELEC_LAPTOP_WATCH, IMG_ELEC_HERO, IMG_ELEC_AUDIO_PHONE];
    }
    return [IMG_ELEC_AUDIO_PHONE, IMG_ELEC_HERO, IMG_ELEC_LAPTOP_WATCH];
  }

  if (categorySlug === 'fashion') {
    if (lower.includes('kurta') || lower.includes('chino')) {
      return [IMG_FASHION_KURTA, IMG_FASHION_CASUAL, IMG_FASHION_HERO];
    }
    return [IMG_FASHION_CASUAL, IMG_FASHION_HERO, IMG_FASHION_KURTA];
  }

  if (categorySlug === 'home-living') {
    if (lower.includes('towel') || lower.includes('bath')) {
      return [IMG_HOME_TOWEL, IMG_HOME_LIGHTING, IMG_FASHION_HERO];
    }
    return [IMG_HOME_LIGHTING, IMG_FASHION_HERO, IMG_HOME_TOWEL];
  }

  if (categorySlug === 'beauty-care') {
    return [IMG_BEAUTY_SKINCARE, IMG_HOME_TOWEL];
  }

  if (categorySlug === 'books-stationery' || categorySlug === 'accessories') {
    return [IMG_BOOKS_CARRY, IMG_ELEC_LAPTOP_WATCH, IMG_HOME_LIGHTING];
  }

  if (categorySlug === 'sports-fitness') {
    return [IMG_SPORTS_FITNESS, IMG_FASHION_CASUAL];
  }

  if (categorySlug === 'kitchen-appliances') {
    return [IMG_KITCHEN_APPLIANCES, IMG_HOME_TOWEL];
  }

  return [IMG_HOME_LIGHTING, IMG_BOOKS_CARRY];
}

interface CategoryCatalogSpec {
  categoryId: string;
  categorySlug: string;
  categoryImage: string;
  brands: string[];
  templates: {
    noun: string;
    adjectives: string[];
    basePrice: number;
    stepPrice: number;
    specs: (adj: string, brand: string, idx: number) => { key: string; value: string }[];
    highlights: (adj: string, brand: string) => string[];
  }[];
}

const CATALOG_BLUEPRINTS: CategoryCatalogSpec[] = [
  {
    categoryId: 'cat-electronics',
    categorySlug: 'electronics',
    categoryImage: '/src/assets/images/cat_electronics_1797241345185.jpg',
    brands: ['SoundCraft', 'NovaBook', 'VoltEdge', 'PixelPeak'],
    templates: [
      {
        noun: 'ANC Wireless Headphones',
        adjectives: ['Studio Pro', 'Acoustic One', 'AirLite', 'Monitor X', 'QuietWave'],
        basePrice: 3499,
        stepPrice: 1800,
        specs: (adj, brand) => [
          { key: 'Driver Size', value: '40mm Neodymium Dynamic' },
          { key: 'Battery Life', value: adj.includes('Pro') ? '48 Hours (ANC On)' : '36 Hours' },
          { key: 'Connectivity', value: 'Bluetooth 5.3 + USB-C Audio' },
          { key: 'Brand Warranty', value: `1 Year ${brand} India Warranty` },
        ],
        highlights: (adj) => [
          `${adj} hybrid active noise cancellation up to 42dB`,
          'Dual-device multipoint pairing with low-latency mode',
          'Memory-foam ear cushions for all-day comfort',
        ],
      },
      {
        noun: 'Ultrabook 14 Laptop',
        adjectives: ['Aero 14', 'Creator 14', 'WorkBook Pro', 'SlimAir', 'CoreMax'],
        basePrice: 44990,
        stepPrice: 9500,
        specs: (adj, brand, i) => [
          { key: 'Processor', value: i % 2 === 0 ? 'Octa-Core 14th Gen U-Series' : 'Ryzen 7 8000 Series' },
          { key: 'Memory & Storage', value: adj.includes('Pro') ? '16GB LPDDR5 · 1TB NVMe SSD' : '16GB · 512GB NVMe SSD' },
          { key: 'Display', value: '14" 2.2K Anti-Glare IPS 350 nits' },
          { key: 'Manufacturer', value: `${brand} Systems` },
        ],
        highlights: () => [
          'CNC aluminum chassis weighing just 1.28 kg',
          '65W USB-C PD fast charging (0 to 50% in 30 mins)',
          'Backlit tactile keyboard with fingerprint reader',
        ],
      },
      {
        noun: '5G Smartphone',
        adjectives: ['Edge S2', 'Note Prime', 'Fusion 5G', 'Pro Cam', 'Lite Neo'],
        basePrice: 16999,
        stepPrice: 6500,
        specs: (adj) => [
          { key: 'Display', value: '6.67" 120Hz AMOLED FHD+' },
          { key: 'Camera', value: adj.includes('Pro') ? '50MP OIS Sony Sensor + 12MP Ultrawide' : '50MP AI Dual Camera' },
          { key: 'Battery', value: '5000mAh with 45W Fast Charge' },
          { key: 'Storage', value: '8GB RAM · 256GB UFS 3.1' },
        ],
        highlights: () => [
          '120Hz adaptive AMOLED display with Gorilla Glass protection',
          'Dual 5G SIM standby with clean OS experience',
          'IP54 dust and splash resistance',
        ],
      },
      {
        noun: 'AMOLED Smartwatch',
        adjectives: ['Pulse Titan', 'FitTrack 2', 'Horizon Chrono', 'Active S'],
        basePrice: 2999,
        stepPrice: 1400,
        specs: () => [
          { key: 'Screen', value: '1.43" Always-On AMOLED' },
          { key: 'Water Resistance', value: '5 ATM Swim-Proof' },
          { key: 'Battery', value: 'Up to 10 Days Typical Use' },
          { key: 'Sensors', value: 'Optical HR, SpO2, Dual-Band GPS' },
        ],
        highlights: () => [
          'Crisp 1000-nit outdoor readable AMOLED dial',
          'Bluetooth calling with built-in speaker & mic',
          '100+ workout modes and sleep recovery tracking',
        ],
      },
    ],
  },
  {
    categoryId: 'cat-fashion',
    categorySlug: 'fashion',
    categoryImage: '/src/assets/images/cat_fashion_1797241345251.jpg',
    brands: ['VastraLoom', 'UrbanWeave', 'IndigoThread', 'KoraStudio'],
    templates: [
      {
        noun: 'Organic Linen Shirt',
        adjectives: ['Sandstone', 'Coastal Olive', 'Midnight Slate', 'Ivory Classic', 'Terracotta'],
        basePrice: 1499,
        stepPrice: 250,
        specs: (adj) => [
          { key: 'Fabric', value: '100% European Flax Linen (145 GSM)' },
          { key: 'Fit', value: 'Tailored Regular Fit' },
          { key: 'Colorway', value: adj },
          { key: 'Care', value: 'Cold Gentle Machine Wash' },
        ],
        highlights: () => [
          'Pre-washed for soft drape and minimal shrinkage',
          'Breathable weave suited for warm Indian climates',
          'Reinforced mother-of-pearl style buttons',
        ],
      },
      {
        noun: 'Canvas Everyday Sneakers',
        adjectives: ['Chalk White', 'Graphite', 'Espresso', 'Slate Blue', 'Oatmeal'],
        basePrice: 2199,
        stepPrice: 350,
        specs: () => [
          { key: 'Upper Material', value: '12oz Heavyweight Cotton Canvas' },
          { key: 'Insole', value: 'Dual-Density Memory Cushion' },
          { key: 'Outsole', value: 'Vulcanized Natural Rubber Grip' },
          { key: 'Closure', value: 'Waxed Cotton Laces' },
        ],
        highlights: () => [
          'Arch-supported cushioned footbed for 10,000+ steps',
          'Breathable twill lining prevents moisture buildup',
          'Versatile low-top profile for chinos and denim',
        ],
      },
      {
        noun: 'Selvedge Stretch Chinos',
        adjectives: ['Stone Beige', 'Charcoal', 'Navy Ink', 'Forest Olive'],
        basePrice: 1799,
        stepPrice: 300,
        specs: () => [
          { key: 'Fabric Blend', value: '98% Combed Cotton, 2% Elastane' },
          { key: 'Weave', value: 'Twill 260 GSM All-Season' },
          { key: 'Fit', value: 'Slim Tapered' },
          { key: 'Pockets', value: '5-Pocket Utility Construction' },
        ],
        highlights: () => [
          '4-way comfort stretch waistband',
          'Enzyme-washed finish for zero stiffness from day one',
          'YKK brass zipper and bar-tacked stress points',
        ],
      },
      {
        noun: 'Handloom Cotton Kurta',
        adjectives: ['Indigo Block', 'Ivory Dobby', 'Sage Minimal', 'Charcoal Slub', 'Warm Ochre'],
        basePrice: 1299,
        stepPrice: 280,
        specs: () => [
          { key: 'Material', value: '100% Handspun Cotton Slub' },
          { key: 'Collar', value: 'Mandarin Band Collar' },
          { key: 'Length', value: 'Knee-Length Straight Cut' },
          { key: 'Origin', value: 'Crafted in India' },
        ],
        highlights: () => [
          'Artisanal slub texture with clean concealed placket',
          'Side seam pockets for phone and essentials',
          'Skin-friendly natural dyes',
        ],
      },
    ],
  },
  {
    categoryId: 'cat-home-living',
    categorySlug: 'home-living',
    categoryImage: '/src/assets/images/cat_home_beauty_1797241346091.jpg',
    brands: ['LuminaHome', 'ClayCraft', 'VedaLiving', 'NordicNest'],
    templates: [
      {
        noun: 'Brushed Brass Desk Lamp',
        adjectives: ['Architect', 'Halo', 'Studio Dome', 'Task Mini', 'Atelier'],
        basePrice: 2499,
        stepPrice: 650,
        specs: () => [
          { key: 'Body Material', value: 'Powder-Coated Steel & Brushed Brass' },
          { key: 'Light Source', value: 'Warm 3000K / 4500K LED Compatible (E27)' },
          { key: 'Cord Length', value: '1.8m Braided Textile Cable' },
          { key: 'Height', value: '42 cm' },
        ],
        highlights: () => [
          'Weighted anti-tip base with felt desk protector',
          'Glare-free downward diffused shade for reading',
          'Inline tactile rocker switch',
        ],
      },
      {
        noun: 'Waffle Weave Bath Towel Set',
        adjectives: ['Sandstone 4-Pc', 'Cloud White 4-Pc', 'Slate 4-Pc', 'Sage 4-Pc', 'Oatmeal 6-Pc'],
        basePrice: 1199,
        stepPrice: 350,
        specs: () => [
          { key: 'Material', value: '100% Long-Staple Combed Cotton (450 GSM)' },
          { key: 'Weave', value: 'Honeycomb Quick-Dry Waffle' },
          { key: 'Set Includes', value: '2 Bath Towels + 2 Hand Towels' },
          { key: 'Certification', value: 'OEKO-TEX Standard 100' },
        ],
        highlights: () => [
          'Dries 40% faster than conventional terry towels',
          'Gets softer and more absorbent with every wash',
          'Stitched hanging loops included',
        ],
      },
      {
        noun: 'Stoneware Planter & Stand',
        adjectives: ['Fluted Ceramic', 'Matte Chalk', 'Ribbed Clay', 'Speckled Ash'],
        basePrice: 899,
        stepPrice: 240,
        specs: () => [
          { key: 'Pot Material', value: 'High-Fired Glazed Stoneware' },
          { key: 'Stand', value: 'Seasoned Acacia Wood' },
          { key: 'Drainage', value: 'Bottom Drain Hole + Ceramic Saucer' },
          { key: 'Diameter', value: '20 cm' },
        ],
        highlights: () => [
          'Hand-glazed matte exterior resists water marks',
          'Interlocking solid wood stand elevates indoor greenery',
          'Ideal for snake plant, monstera, or peace lily',
        ],
      },
      {
        noun: '300TC Percale Bedsheet Set',
        adjectives: ['King Ivory', 'Queen Mist', 'King Slate', 'Queen Sage', 'King Graphite'],
        basePrice: 1999,
        stepPrice: 400,
        specs: () => [
          { key: 'Thread Count', value: '300 TC Single-Ply Cotton Percale' },
          { key: 'Dimensions', value: '274 cm x 274 cm + 2 Pillow Covers' },
          { key: 'Feel', value: 'Crisp, Cool & Matte Finish' },
          { key: 'Care', value: 'Machine Washable' },
        ],
        highlights: () => [
          'Breathable crisp percale weave for cool sleep',
          'Fade-resistant reactive dyes',
          'Deep pocket envelope pillow closures',
        ],
      },
    ],
  },
  {
    categoryId: 'cat-beauty-care',
    categorySlug: 'beauty-care',
    categoryImage: '/src/assets/images/cat_home_beauty_1797241346091.jpg',
    brands: ['PureBotanics', 'DermaVeda', 'KayaRoot', 'SolisCare'],
    templates: [
      {
        noun: 'Vitamin C + Niacinamide Serum',
        adjectives: ['10% Radiance', '15% Pro Glow', 'Barrier Repair', 'Night Renewal', 'Daily Clarify'],
        basePrice: 549,
        stepPrice: 120,
        specs: () => [
          { key: 'Volume', value: '30 ml Amber UV-Protected Dropper' },
          { key: 'Key Actives', value: 'Ethyl Ascorbic Acid, 5% Niacinamide, Hyaluronic Acid' },
          { key: 'Skin Type', value: 'All Skin Types (Fragrance-Free)' },
          { key: 'Shelf Life', value: '24 Months' },
        ],
        highlights: () => [
          'Dermatologically tested non-comedogenic formula',
          'Targets uneven tone and dullness without stickiness',
          'Paraben-free, sulfate-free, and cruelty-free',
        ],
      },
      {
        noun: 'SPF 50 PA++++ Fluid Sunscreen',
        adjectives: ['Invisible Matte', 'Hydra Gel', 'Mineral Zinc', 'Ultra Light'],
        basePrice: 499,
        stepPrice: 90,
        specs: () => [
          { key: 'Protection', value: 'Broad Spectrum UVA/UVB SPF 50 PA++++' },
          { key: 'Net Weight', value: '50 g' },
          { key: 'Finish', value: 'Zero White Cast Satin-Matte' },
          { key: 'Water Resistance', value: 'Sweat Resistant up to 80 mins' },
        ],
        highlights: () => [
          'Weightless emulsion leaves zero chalky residue',
          'Enriched with ceramides and panthenol',
          'Suitable under daily makeup or bare skin',
        ],
      },
      {
        noun: 'Ceramide Barrier Moisturizer',
        adjectives: ['Rich Cream', 'Oil-Free Gel', 'Oat Calm', 'Peptide Boost', 'Intense Repair'],
        basePrice: 449,
        stepPrice: 110,
        specs: () => [
          { key: 'Size', value: '100 ml Airless Pump' },
          { key: 'pH Level', value: '5.5 Skin-Balanced' },
          { key: 'Key Ingredients', value: '5 Essential Ceramides + Squalane' },
          { key: 'Formulation', value: 'Non-Greasy Fast Absorbing' },
        ],
        highlights: () => [
          'Locks in 24-hour hydration without clogging pores',
          'Calms dry, flaky, or sensitized skin barrier',
          'Fragrance-free & essential-oil-free',
        ],
      },
      {
        noun: 'Botanical Amino Acid Cleanser',
        adjectives: ['Gentle Gel', 'Salicylic Pore', 'Green Tea', 'Rice Water', 'Daily Foam'],
        basePrice: 349,
        stepPrice: 80,
        specs: () => [
          { key: 'Volume', value: '150 ml' },
          { key: 'Surfactants', value: 'Mild Coconut-Derived Amino Acids' },
          { key: 'Usage', value: 'Morning & Evening' },
          { key: 'Certification', value: 'pH 5.5 Balanced' },
        ],
        highlights: () => [
          'Removes daily SPF and city grime without stripping',
          'Preserves natural skin moisture barrier',
          'Zero harsh sulfates or artificial dyes',
        ],
      },
    ],
  },
  {
    categoryId: 'cat-books-stationery',
    categorySlug: 'books-stationery',
    categoryImage: '/src/assets/images/cat_books_accessories_1797241346202.jpg',
    brands: ['FolioPress', 'InkCraft', 'PageTurn India', 'PaperMill'],
    templates: [
      {
        noun: 'Systems & Product Design Manual',
        adjectives: ['Hardcover Edition', 'Annotated Vol 1', 'Architecture Guide', 'Field Handbook', 'Collector Print'],
        basePrice: 699,
        stepPrice: 180,
        specs: () => [
          { key: 'Binding', value: 'Smyth-Sewn Cloth Hardcover' },
          { key: 'Pages', value: '384 Pages on 110 GSM Ivory Paper' },
          { key: 'Language', value: 'English' },
          { key: 'Publisher', value: 'FolioPress Technical' },
        ],
        highlights: () => [
          'Lay-flat sewn binding built for repeated desk reference',
          'Includes real-world diagrams and case studies',
          'Ribbed bookmark ribbon included',
        ],
      },
      {
        noun: 'Anodized Aluminum Fountain Pen',
        adjectives: ['Matte Silver', 'Graphite Black', 'Slate Blue', 'Brass Gold', 'Titanium Gray'],
        basePrice: 1299,
        stepPrice: 300,
        specs: () => [
          { key: 'Nib Size', value: 'Fine (0.5mm) German Stainless Steel' },
          { key: 'Body', value: 'CNC Machined Aluminum' },
          { key: 'Ink System', value: 'Standard Converter + 2 Cartridges' },
          { key: 'Weight', value: '24 g Balanced' },
        ],
        highlights: () => [
          'Precision-tuned nib delivers smooth, skip-free ink flow',
          'Includes refillable piston converter in gift box',
          'Ergonomic textured grip section',
        ],
      },
      {
        noun: 'Dot-Grid Hardcover Notebook',
        adjectives: ['A5 Midnight', 'A5 Sage', 'A5 Linen', 'B5 Studio', 'A5 Terracotta'],
        basePrice: 399,
        stepPrice: 90,
        specs: () => [
          { key: 'Paper', value: '120 GSM Acid-Free Fountain-Pen Friendly' },
          { key: 'Pages', value: '192 Numbered Pages' },
          { key: 'Layout', value: '5mm Subtle Dot Grid' },
          { key: 'Features', value: 'Elastic Band + Back Expandable Pocket' },
        ],
        highlights: () => [
          'Zero bleed-through even with wet fountain pen inks',
          '180-degree flat-lay thread binding',
          'Pre-printed index pages for quick organization',
        ],
      },
      {
        noun: 'Modern Indian Economics & History',
        adjectives: ['Paperback', 'Hardcover', 'Illustrated Edition', 'Student Pack'],
        basePrice: 499,
        stepPrice: 150,
        specs: () => [
          { key: 'Format', value: 'Trade Edition' },
          { key: 'Pages', value: '420 Pages' },
          { key: 'Print Quality', value: 'Crisp Offset Mono Print' },
          { key: 'ISBN Prefix', value: '978-93-SMARTSHOP' },
        ],
        highlights: () => [
          'Acclaimed synthesis of policy, trade, and technology shifts',
          'Includes archival charts and extensive bibliography',
          'Clean typography for long reading sessions',
        ],
      },
    ],
  },
  {
    categoryId: 'cat-accessories',
    categorySlug: 'accessories',
    categoryImage: '/src/assets/images/cat_books_accessories_1797241346202.jpg',
    brands: ['TrailGear', 'UrbanCarry', 'CraftHide', 'NomadPack'],
    templates: [
      {
        noun: 'Water-Resistant Commuter Backpack',
        adjectives: ['22L Charcoal', '26L Slate', '18L Compact', '28L Pro Travel', '22L Olive'],
        basePrice: 2499,
        stepPrice: 500,
        specs: () => [
          { key: 'Capacity', value: '22–28 Liters' },
          { key: 'Laptop Compartment', value: 'Padded Suspended Sleeve up to 16"' },
          { key: 'Shell Fabric', value: '900D Recycled Ballistic Polyester' },
          { key: 'Zippers', value: 'Weather-Sealed YKK Aquaguard' },
        ],
        highlights: () => [
          'Luggage pass-through strap and hidden anti-theft pocket',
          'Contoured breathable mesh back panel',
          'Dual expandable bottle & umbrella pockets',
        ],
      },
      {
        noun: 'Full-Grain Leather Slim Wallet',
        adjectives: ['Chestnut Tan', 'Obsidian Black', 'Espresso Brown', 'Navy Stitch'],
        basePrice: 999,
        stepPrice: 250,
        specs: () => [
          { key: 'Material', value: 'Vegetable-Tanned Full-Grain Leather' },
          { key: 'Capacity', value: '8 Cards + Full-Length Currency Notes' },
          { key: 'Protection', value: 'Integrated RFID Shielding Layer' },
          { key: 'Dimensions', value: '10.8 cm x 8.4 cm x 1.1 cm' },
        ],
        highlights: () => [
          'Ultra-slim front-pocket silhouette',
          'Develops a rich natural patina over months of carry',
          'Hand-burnished edges and reinforced stitching',
        ],
      },
      {
        noun: 'Padded Neoprene Laptop Sleeve',
        adjectives: ['14-Inch Slate', '16-Inch Charcoal', '14-Inch Sand', '13-Inch Navy', '15.6-Inch Black'],
        basePrice: 899,
        stepPrice: 150,
        specs: () => [
          { key: 'Interior', value: 'Microfiber Plush Scratch-Free Lining' },
          { key: 'Impact Protection', value: '360° Corner Bumper Cushion' },
          { key: 'Storage', value: 'Front Gusseted Charger & Cable Pocket' },
          { key: 'Waterproofing', value: 'Spill-Repellent Canvas Outer' },
        ],
        highlights: () => [
          'Slim enough to slide inside any daily backpack',
          'Magnetic flap pocket keeps mouse & SSD secure',
          'Zero metal zipper contact against laptop edges',
        ],
      },
      {
        noun: 'Tech Cable & Travel Organizer',
        adjectives: ['Compact Pouch', 'Pro Dual-Layer', 'Folio Gray', 'Midnight'],
        basePrice: 799,
        stepPrice: 220,
        specs: () => [
          { key: 'Compartments', value: 'Elastic Loops + Zippered Mesh + SD Slots' },
          { key: 'Shell', value: 'Semi-Rigid EVA Crush-Resistant' },
          { key: 'Weight', value: '185 g' },
          { key: 'Dimensions', value: '24 cm x 15 cm x 6 cm' },
        ],
        highlights: () => [
          'Keeps GaN chargers, power banks, and USB-C cables tangle-free',
          'Wide 180-degree clamshell opening',
          'Water-resistant exterior fabric',
        ],
      },
    ],
  },
  {
    categoryId: 'cat-sports-fitness',
    categorySlug: 'sports-fitness',
    categoryImage: '/src/assets/images/cat_fashion_1797241345251.jpg',
    brands: ['StrideLab', 'PeakPulse', 'FlexCore', 'AeroRun'],
    templates: [
      {
        noun: 'Carbon-Plate Running Shoes',
        adjectives: ['Velocity V2', 'Tempo Knit', 'Road Pro', 'Marathon Lite', 'Trail Grip'],
        basePrice: 3299,
        stepPrice: 850,
        specs: () => [
          { key: 'Midsole', value: 'Nitrogen-Infused High-Rebound EVA' },
          { key: 'Drop', value: '8 mm Heel-to-Toe' },
          { key: 'Upper', value: 'Engineered Breathable Jacquard Mesh' },
          { key: 'Weight', value: '238 g (UK 8)' },
        ],
        highlights: () => [
          'Responsive energy return for 5K to half-marathon training',
          'High-abrasion rubber outsole for wet asphalt grip',
          'Padded heel collar prevents Achilles friction',
        ],
      },
      {
        noun: 'Natural Cork & Rubber Yoga Mat',
        adjectives: ['6mm Studio', '5mm Align', '4mm Travel', '6mm Extra Wide', '8mm Cushion'],
        basePrice: 1499,
        stepPrice: 300,
        specs: () => [
          { key: 'Dimensions', value: '183 cm x 66 cm' },
          { key: 'Material', value: 'Natural Tree Rubber Base + Cork Top' },
          { key: 'Grip', value: 'Wet-Activated Non-Slip Surface' },
          { key: 'Included', value: 'Cotton Carry Strap' },
        ],
        highlights: () => [
          'Antimicrobial cork surface increases grip with sweat',
          'Zero PVC, latex, or harsh chemical odor',
          'High-density rubber protects knees on hard floors',
        ],
      },
      {
        noun: 'Insulated Stainless Steel Flask',
        adjectives: ['1000ml Matte Black', '750ml Cobalt', '1000ml Sage', '750ml Brushed Steel', '1200ml Chug Cap'],
        basePrice: 699,
        stepPrice: 160,
        specs: () => [
          { key: 'Steel Grade', value: '18/8 Food-Grade 304 Stainless Steel' },
          { key: 'Insulation', value: 'Double-Wall Vacuum (24h Cold / 12h Hot)' },
          { key: 'Lid', value: 'Leakproof BPA-Free Loop Cap' },
          { key: 'Coating', value: 'Sweat-Free Powder Finish' },
        ],
        highlights: () => [
          'Keeps water ice-cold through outdoor workouts and travel',
          'Wide mouth accommodates ice cubes and easy cleaning',
          'Fits standard backpack side pockets',
        ],
      },
      {
        noun: 'Fabric Resistance Band Set',
        adjectives: ['5-Level Pack', 'Heavy Glute 3-Pack', 'Mobility Kit', 'Pro Rehab Set'],
        basePrice: 649,
        stepPrice: 180,
        specs: () => [
          { key: 'Resistance Range', value: '5 kg to 35 kg Progressive' },
          { key: 'Material', value: 'Woven Cotton-Latex Non-Roll Blend' },
          { key: 'Washability', value: 'Hand Washable' },
          { key: 'Accessories', value: 'Mesh Carry Bag + Exercise Guide' },
        ],
        highlights: () => [
          'Inner grip strips stay flat without pinching skin',
          'Ideal for home strength training, warm-ups, and mobility',
          'Durable reinforced seams',
        ],
      },
    ],
  },
  {
    categoryId: 'cat-kitchen-appliances',
    categorySlug: 'kitchen-appliances',
    categoryImage: '/src/assets/images/cat_home_beauty_1797241346091.jpg',
    brands: ['BrewMaster', 'KitchCraft', 'AeroCook', 'HearthStone'],
    templates: [
      {
        noun: 'Gooseneck Electric Kettle',
        adjectives: ['PID Digital 0.9L', 'Matte Ivory 1L', 'Brushed Steel 1.2L', 'Precision Pour 0.8L', 'Classic Black 1L'],
        basePrice: 2499,
        stepPrice: 700,
        specs: () => [
          { key: 'Capacity', value: '0.9L – 1.2L' },
          { key: 'Power', value: '1200W Rapid Boil (230V Indian Plug)' },
          { key: 'Interior', value: '100% 304 Food-Grade Steel (Plastic-Free Lid)' },
          { key: 'Safety', value: 'Auto Shut-Off & Boil-Dry Protection' },
        ],
        highlights: () => [
          'Precision gooseneck spout for controlled pour-over coffee & tea',
          '360-degree cordless swivel base with cord wrap',
          'Keep-warm mode maintains temperature for 60 minutes',
        ],
      },
      {
        noun: 'Digital Air Fryer',
        adjectives: ['4.5L Compact', '5.5L Family', '6.5L Vision Window', '4.2L Matte Slate', '6L Dual-Zone'],
        basePrice: 4499,
        stepPrice: 1200,
        specs: () => [
          { key: 'Power', value: '1500W Rapid 360° Air Circulation' },
          { key: 'Temp Range', value: '80°C – 200°C Digital Touch' },
          { key: 'Basket', value: 'Ceramic Non-Stick PFOA-Free' },
          { key: 'Warranty', value: '2 Years Home Service' },
        ],
        highlights: () => [
          '8 one-touch presets for fries, tikka, roast, and bake',
          'Dishwasher-safe crisper tray with up to 85% less oil',
          'Whisper-quiet 52dB fan operation',
        ],
      },
      {
        noun: 'Ceramic Pour-Over Coffee Dripper Set',
        adjectives: ['Speckled Stone', 'Matte Charcoal', 'Warm Sand', 'Forest Glaze', 'Cobalt Rim'],
        basePrice: 1299,
        stepPrice: 250,
        specs: () => [
          { key: 'Includes', value: 'V60 Dripper + Borosilicate Server (600ml)' },
          { key: 'Material', value: 'High-Retention Glazed Ceramic' },
          { key: 'Filter Compatibility', value: 'Standard 02 Paper Cone Filters' },
          { key: 'Dishwasher Safe', value: 'Yes' },
        ],
        highlights: () => [
          'Spiral interior ribs ensure optimal extraction flow',
          'Thermal ceramic retains brew heat evenly',
          'Includes 40 unbleached starter paper filters',
        ],
      },
      {
        noun: 'Tri-Ply Stainless Steel Kadhai',
        adjectives: ['24cm with Lid', '26cm Deep', '28cm Family', '22cm Everyday'],
        basePrice: 1899,
        stepPrice: 350,
        specs: () => [
          { key: 'Construction', value: '3mm SAS Tri-Ply (304 Steel + Aluminum Core + 430 Steel)' },
          { key: 'Compatibility', value: 'Gas, Induction & Ceramic Cooktops' },
          { key: 'Lid', value: 'Tempered Glass with Steam Vent' },
          { key: 'Handles', value: 'Riveted Cool-Touch Cast Steel' },
        ],
        highlights: () => [
          'Zero hot spots for even sauteing and slow simmering',
          '100% PFOA-free chemical-free cooking surface',
          'Flared drip-free pouring rim',
        ],
      },
    ],
  },
];

export function buildProductSeedRows() {
  const rows: {
    id: string;
    title: string;
    slug: string;
    sku: string;
    description: string;
    categoryId: string;
    categorySlug: string;
    brand: string;
    images: string[];
    price: number;
    mrp: number;
    discountPercent: number;
    stock: number;
    highlights: string[];
    specifications: { key: string; value: string }[];
    tags: string[];
    sellerName: string;
    deliveryNote: string;
    ratingAvg: number;
    ratingCount: number;
    popularityScore: number;
    isFeatured: boolean;
    createdAt: string;
  }[] = [];

  let counter = 1;
  const baseTime = new Date('2026-01-15T10:00:00.000Z').getTime();

  for (const catSpec of CATALOG_BLUEPRINTS) {
    for (const tpl of catSpec.templates) {
      for (let i = 0; i < tpl.adjectives.length; i++) {
        const adj = tpl.adjectives[i];
        const brand = catSpec.brands[(counter + i) % catSpec.brands.length];
        const title = `${brand} ${adj} ${tpl.noun}`;
        const slug = `${slugifyText(title)}-${counter}`;
        const sku = `SS-${catSpec.categorySlug.slice(0, 3).toUpperCase()}-${String(1000 + counter)}`;

        const price = Math.round((tpl.basePrice + i * tpl.stepPrice) / 10) * 10 - 1;
        const markupFactor = 1.15 + (counter % 5) * 0.08;
        const mrp = Math.round((price * markupFactor) / 50) * 50 - 1;
        const discountPercent = calculateDiscountPercent(price, mrp);

        let stock = 18 + ((counter * 7) % 65);
        if (counter % 37 === 0) stock = 0;
        else if (counter % 19 === 0) stock = 3;
        else if (counter % 23 === 0) stock = 5;

        const ratingAvg = Number((3.7 + ((counter * 3) % 13) * 0.1).toFixed(1));
        const ratingCount = 14 + ((counter * 17) % 420);
        const popularityScore = Math.round(ratingAvg * 120 + ratingCount * 1.4 + discountPercent * 3);

        const images = resolveSeedProductImages(catSpec.categorySlug, tpl.noun);
        const createdAt = new Date(baseTime + counter * 3600 * 1000 * 6).toISOString();

        rows.push({
          id: `prod-${String(counter).padStart(4, '0')}`,
          title,
          slug,
          sku,
          description: `${title} is crafted for everyday reliability across Indian homes and workspaces. Seeded catalog item showcasing realistic INR pricing, verified specifications, and full inventory tracking on SWAMI.`,
          categoryId: catSpec.categoryId,
          categorySlug: catSpec.categorySlug,
          brand,
          images,
          price,
          mrp,
          discountPercent,
          stock,
          highlights: tpl.highlights(adj, brand),
          specifications: tpl.specs(adj, brand, i),
          tags: [catSpec.categorySlug, brand.toLowerCase(), adj.toLowerCase()],
          sellerName: i % 2 === 0 ? 'SWAMI Assured Retail' : `${brand} Official Store`,
          deliveryNote: 'Estimated 2–4 business days (configurable demo delivery estimate)',
          ratingAvg: Math.min(5, ratingAvg),
          ratingCount,
          popularityScore,
          isFeatured: i === 0 || i === 1,
          createdAt,
        });

        counter += 1;
      }
    }
  }

  return rows;
}

export async function seedCatalogAndDemoData(db: DbAdapter): Promise<{
  seededProducts: number;
  seededCategories: number;
  adminBootstrappedFromEnv: boolean;
}> {
  const now = new Date().toISOString();
  let seededCategories = 0;
  let seededProducts = 0;

  const existingCatsRow = await db.queryOne<{ cnt: number }>(`SELECT COUNT(*) AS cnt FROM categories`);
  const existingCats = Number(existingCatsRow?.cnt ?? 0);
  if (existingCats === 0) {
    await db.withTransaction(async (tx) => {
      for (const c of CATEGORIES) {
        await tx.execute(
          `INSERT IGNORE INTO categories (id, name, slug, description, image_url, icon_name, sort_order, is_active, created_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, 1, ?)`,
          [c.id, c.name, c.slug, c.description, c.imageUrl, c.iconName, c.sortOrder, now]
        );
        seededCategories += 1;
      }
    });
  }

  const existingProductsRow = await db.queryOne<{ cnt: number }>(`SELECT COUNT(*) AS cnt FROM products`);
  const existingProducts = Number(existingProductsRow?.cnt ?? 0);
  if (existingProducts === 0) {
    const productRows = buildProductSeedRows();
    await db.withTransaction(async (tx) => {
      for (const p of productRows) {
        await tx.execute(
          `INSERT IGNORE INTO products (
             id, title, slug, sku, description, category_id, brand, images_json,
             price, mrp, discount_percent, stock, highlights_json, specifications_json, tags_json,
             seller_name, delivery_note, rating_avg, rating_count, popularity_score,
             is_featured, is_active, created_at, updated_at
           ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?)`,
          [
            p.id,
            p.title,
            p.slug,
            p.sku,
            p.description,
            p.categoryId,
            p.brand,
            JSON.stringify(p.images),
            p.price,
            p.mrp,
            p.discountPercent,
            p.stock,
            JSON.stringify(p.highlights),
            JSON.stringify(p.specifications),
            JSON.stringify(p.tags),
            p.sellerName,
            p.deliveryNote,
            p.ratingAvg,
            p.ratingCount,
            p.popularityScore,
            p.isFeatured ? 1 : 0,
            p.createdAt,
            p.createdAt,
          ]
        );
        seededProducts += 1;
      }
    });
  }

  const existingBannersRow = await db.queryOne<{ cnt: number }>(`SELECT COUNT(*) AS cnt FROM banners`);
  const existingBanners = Number(existingBannersRow?.cnt ?? 0);
  if (existingBanners === 0) {
    for (const b of BANNERS_SEED) {
      await db.execute(
        `INSERT IGNORE INTO banners (id, title, subtitle, cta_label, placement, image_url, target_route, sort_order, is_active, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1, ?)`,
        [b.id, b.title, b.subtitle, b.ctaLabel, b.placement, b.imageUrl, b.targetRoute, b.sortOrder, now]
      );
    }
  }

  const existingUsersRow = await db.queryOne<{ cnt: number }>(
    `SELECT COUNT(*) AS cnt FROM users WHERE role = 'customer'`
  );
  const existingUsers = Number(existingUsersRow?.cnt ?? 0);
  if (existingUsers === 0) {
    const demoPassHash = hashPassword('DemoShop2026!');
    await db.execute(
      `INSERT IGNORE INTO users (id, name, email, phone, password_hash, role, status, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, 'customer', 'active', ?, ?)`,
      ['user-demo-1', 'Ananya Sharma', 'ananya.sharma@example.in', '9876543210', demoPassHash, now, now]
    );
    await db.execute(
      `INSERT IGNORE INTO users (id, name, email, phone, password_hash, role, status, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, 'customer', 'active', ?, ?)`,
      ['user-demo-2', 'Rohan Verma', 'rohan.verma@example.in', '9820112233', demoPassHash, now, now]
    );

    await db.execute(
      `INSERT IGNORE INTO addresses (id, user_id, label, full_name, phone, line1, line2, city, state, pincode, is_default, created_at)
       VALUES (?, ?, 'Home', ?, ?, ?, ?, ?, ?, ?, 1, ?)`,
      [
        'addr-demo-1',
        'user-demo-1',
        'Ananya Sharma',
        '9876543210',
        '402, Skylark Residency, 12th Main Road',
        'Indiranagar',
        'Bengaluru',
        'Karnataka',
        '560038',
        now,
      ]
    );

    const sampleProducts = await db.query<{
      id: string;
      slug: string;
      sku: string;
      title: string;
      brand: string;
      images_json: string;
      price: number;
      mrp: number;
    }>(`SELECT id, slug, sku, title, brand, images_json, price, mrp FROM products ORDER BY id ASC LIMIT 3`);

    if (sampleProducts.length >= 2) {
      const p1 = sampleProducts[0];
      const p2 = sampleProducts[1];
      const p1Img = (JSON.parse(String(p1.images_json || '[]')) as string[])[0] || '';
      const p2Img = (JSON.parse(String(p2.images_json || '[]')) as string[])[0] || '';

      await db.execute(
        `INSERT IGNORE INTO orders (
           id, order_number, user_id, address_snapshot_json, items_snapshot_json,
           delivery_option, subtotal, delivery_fee, tax_amount, total,
           status, status_history_json, simulated_payment_state, notes, created_at, updated_at
         ) VALUES (?, ?, ?, ?, ?, 'standard_demo', ?, 0, 0, ?, 'delivered', ?, 'demo_paid_simulation', 'Seeded sample order', ?, ?)`,
        [
          'ord-demo-1',
          'SS-2026-1001',
          'user-demo-1',
          JSON.stringify({
            label: 'Home',
            fullName: 'Ananya Sharma',
            phone: '9876543210',
            line1: '402, Skylark Residency, 12th Main Road',
            line2: 'Indiranagar',
            city: 'Bengaluru',
            state: 'Karnataka',
            pincode: '560038',
          }),
          JSON.stringify([
            {
              productId: p1.id,
              slug: p1.slug,
              sku: p1.sku,
              title: p1.title,
              brand: p1.brand,
              imageUrl: p1Img,
              unitPrice: Number(p1.price),
              unitMrp: Number(p1.mrp),
              quantity: 1,
              lineTotal: Number(p1.price),
            },
          ]),
          Number(p1.price),
          Number(p1.price),
          JSON.stringify([
            { status: 'placed', note: 'Simulated order placed', timestamp: '2026-02-01T09:00:00.000Z' },
            { status: 'confirmed', note: 'Order confirmed by seller', timestamp: '2026-02-01T10:15:00.000Z' },
            { status: 'shipped', note: 'Dispatched from Bengaluru hub', timestamp: '2026-02-02T14:20:00.000Z' },
            { status: 'delivered', note: 'Delivered (demo simulation)', timestamp: '2026-02-04T11:30:00.000Z' },
          ]),
          '2026-02-01T09:00:00.000Z',
          '2026-02-04T11:30:00.000Z',
        ]
      );

      await db.execute(
        `INSERT IGNORE INTO orders (
           id, order_number, user_id, address_snapshot_json, items_snapshot_json,
           delivery_option, subtotal, delivery_fee, tax_amount, total,
           status, status_history_json, simulated_payment_state, notes, created_at, updated_at
         ) VALUES (?, ?, ?, ?, ?, 'express_demo', ?, 99, 0, ?, 'confirmed', ?, 'demo_paid_simulation', 'Seeded active order', ?, ?)`,
        [
          'ord-demo-2',
          'SS-2026-1002',
          'user-demo-2',
          JSON.stringify({
            label: 'Office',
            fullName: 'Rohan Verma',
            phone: '9820112233',
            line1: '14th Floor, Bandra Kurla Complex',
            line2: 'Bandra East',
            city: 'Mumbai',
            state: 'Maharashtra',
            pincode: '400051',
          }),
          JSON.stringify([
            {
              productId: p2.id,
              slug: p2.slug,
              sku: p2.sku,
              title: p2.title,
              brand: p2.brand,
              imageUrl: p2Img,
              unitPrice: Number(p2.price),
              unitMrp: Number(p2.mrp),
              quantity: 1,
              lineTotal: Number(p2.price),
            },
          ]),
          Number(p2.price),
          Number(p2.price) + 99,
          JSON.stringify([
            { status: 'placed', note: 'Simulated order placed', timestamp: now },
            { status: 'confirmed', note: 'Ready for packing', timestamp: now },
          ]),
          now,
          now,
        ]
      );

      await db.execute(
        `INSERT IGNORE INTO reviews (id, product_id, user_id, rating, title, body, is_verified_purchase, moderation_status, created_at)
         VALUES (?, ?, ?, 5, ?, ?, 1, 'approved', ?)`,
        [
          'rev-demo-1',
          p1.id,
          'user-demo-1',
          'Crisp build quality and accurate specifications',
          'Arrived well-packaged and performs reliably for daily work. Great value at this INR price point.',
          '2026-02-05T12:00:00.000Z',
        ]
      );

      await db.execute(
        `INSERT IGNORE INTO reviews (id, product_id, user_id, rating, title, body, is_verified_purchase, moderation_status, created_at)
         VALUES (?, ?, ?, 4, ?, ?, 0, 'approved', ?)`,
        [
          'rev-demo-2',
          p1.id,
          'user-demo-2',
          'Solid everyday option',
          'Comfortable ergonomics and clean finish. Delivery estimate matched the simulation schedule.',
          '2026-02-07T16:30:00.000Z',
        ]
      );
    }
  }

  // Bootstrap initial admin ONLY if ADMIN_EMAIL & ADMIN_PASSWORD are provided in env
  let adminBootstrappedFromEnv = false;
  const envAdminEmail = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  const envAdminPassword = process.env.ADMIN_PASSWORD?.trim();
  if (envAdminEmail && envAdminPassword) {
    const existingAdmin = await db.queryOne<{ id: string }>(
      `SELECT id FROM users WHERE email = ?`,
      [envAdminEmail]
    );
    const hashed = hashPassword(envAdminPassword);
    if (!existingAdmin) {
      await db.execute(
        `INSERT INTO users (id, name, email, phone, password_hash, role, status, created_at, updated_at)
         VALUES (?, 'Store Manager', ?, '', ?, 'admin', 'active', ?, ?)`,
        [crypto.randomUUID(), envAdminEmail, hashed, now, now]
      );
      adminBootstrappedFromEnv = true;
    } else {
      await db.execute(
        `UPDATE users SET role = 'admin', password_hash = ?, status = 'active', updated_at = ?
         WHERE id = ?`,
        [hashed, now, existingAdmin.id]
      );
      adminBootstrappedFromEnv = true;
    }
  }

  return { seededProducts, seededCategories, adminBootstrappedFromEnv };
}
