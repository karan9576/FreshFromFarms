// The catalogue the site launched with. Used once to fill an empty database,
// and to upgrade products saved before slugs, pack sizes and images existed.
const RAW = [{ weight: '50g', price: 79 }, { weight: '100g', price: 139 }, { weight: '1kg', price: 899 }];
const SALTED = [{ weight: '50g', price: 89 }, { weight: '100g', price: 159 }, { weight: '1kg', price: 999 }];
const FLAV = [{ weight: '50g', price: 99 }, { weight: '100g', price: 179 }, { weight: '1kg', price: 1099 }];

module.exports = [
  {
    slug: 'raw-makhana', name: 'Raw Makhana', flavour: 'Raw', tagline: 'Our first harvest', sortOrder: 1,
    description: 'Premium, unprocessed organic fox nuts straight from our water farms.',
    details: '100% natural, unroasted water-cultivated raw makhana harvested directly from the water bodies of Bihar. Ideal for home roasting, kheer and traditional fasting recipes.',
    highlights: 'High protein, rich in calcium, low glycemic index',
    variants: RAW, defaultWeight: '100g', imageUrl: '/packs/raw.webp', backImageUrl: '/packs/raw-back.webp',
    tint: '#e2ebc4', accent: '#14532d', rating: 4.9, reviewsCount: 142
  },
  {
    slug: 'salted-makhana', name: 'Salted Makhana', flavour: 'Salted', tagline: 'Classic', sortOrder: 2,
    description: 'Lightly roasted with trace rock salt for a pure, salty crunch.',
    details: 'Slow-roasted and seasoned with mineral-rich pink salt. A crisp, healthy, guilt-free snack.',
    highlights: 'Zero trans fat, mineral rich, low calorie',
    variants: SALTED, defaultWeight: '100g', imageUrl: '/packs/salted.webp',
    tint: '#dde6ef', accent: '#1d3a6b', rating: 4.8, reviewsCount: 118
  },
  {
    slug: 'peri-peri-makhana', name: 'Peri Peri Makhana', flavour: 'Peri Peri', tagline: 'Spicy', sortOrder: 3,
    description: "Spiced with fiery African bird's eye chilli and premium herbs.",
    details: "Zesty bird's eye chilli seasoning on roasted, crunchy water-grown foxnuts. Spicy, bold and nutrient-packed.",
    highlights: 'Antioxidant rich, roasted not fried, spicy and bold',
    variants: FLAV, defaultWeight: '100g', imageUrl: '/packs/periperi.webp',
    tint: '#f5dccb', accent: '#a8361a', rating: 4.9, reviewsCount: 185
  },
  {
    slug: 'cheese-makhana', name: 'Cheese & Herbs Makhana', flavour: 'Cheese & Herbs', tagline: 'Cheesy', sortOrder: 4,
    description: 'Rich cheese dusting mixed with natural Italian oregano.',
    details: 'Creamy cheese seasoning over slow-roasted water lily seeds. A kid-friendly party snack and a better alternative to fried chips.',
    highlights: 'Calcium boosted, gourmet cheese seasoning, kid favourite',
    variants: FLAV, defaultWeight: '100g', imageUrl: '/packs/cheese.webp',
    tint: '#f3e8c2', accent: '#8a5d08', rating: 4.8, reviewsCount: 104
  },
  {
    slug: 'mint-makhana', name: 'Mint & Lime Makhana', flavour: 'Mint & Lime', tagline: 'Zesty', sortOrder: 5,
    description: 'Tangy lemon zest with dried mint leaves for a refreshing kick.',
    details: 'Seasoned with garden-fresh pudina (mint) and a mild, tangy lime. Refreshing, digestive and crunchy.',
    highlights: 'Digestive friendly, fresh herb seasoning, natural',
    variants: FLAV, defaultWeight: '100g', imageUrl: '/packs/mint.webp',
    tint: '#d6efe4', accent: '#0d6b5f', rating: 4.7, reviewsCount: 96
  }
];
