const mongoose = require('mongoose');

const FLAVOURS = ['Raw', 'Salted', 'Peri Peri', 'Cheese & Herbs', 'Mint & Lime', 'Other'];
const STATUSES = ['available', 'coming_soon', 'out_of_stock'];

const variantSchema = new mongoose.Schema({
  weight: { type: String, required: true, trim: true, maxlength: 20 },
  price: { type: Number, required: true, min: 1, max: 100000 },
  mrp: { type: Number, min: 0, max: 100000 }
}, { _id: false });

const productSchema = new mongoose.Schema({
  slug: { type: String, unique: true, sparse: true, lowercase: true, trim: true },
  name: { type: String, required: true, trim: true },
  flavour: { type: String, enum: FLAVOURS, required: true },
  category: { type: String, enum: ['raw', 'salted', 'flavoured'] },
  tagline: { type: String, trim: true, default: '' },          // small badge on the card, e.g. "Classic"
  description: { type: String, required: true, trim: true },  // short text for the shop card
  details: { type: String, trim: true, default: '' },         // longer text for the product page
  highlights: { type: String, trim: true, default: '' },      // e.g. "High protein, rich in calcium"
  variants: { type: [variantSchema], default: [] },
  defaultWeight: { type: String, default: '' },
  price: { type: Number, required: true },                    // price of the default pack (kept for old clients)
  imageUrl: { type: String, default: '' },
  backImageUrl: { type: String, default: '' },
  tint: { type: String, default: '#ece5d6' },
  accent: { type: String, default: '#0f3b26' },
  status: { type: String, enum: STATUSES, default: 'coming_soon' },
  inStock: { type: Boolean, default: false },                 // mirrors status === 'available'
  visible: { type: Boolean, default: true },
  sortOrder: { type: Number, default: 100 },
  rating: { type: Number, min: 0, max: 5 },
  reviewsCount: { type: Number, min: 0 },
  links: {
    amazon: { type: String, default: '' },
    flipkart: { type: String, default: '' },
    blinkit: { type: String, default: '' },
    flipkartMinutes: { type: String, default: '' }
  }
}, { timestamps: true });

const categoryOf = (flavour) => (flavour === 'Raw' ? 'raw' : flavour === 'Salted' ? 'salted' : 'flavoured');

// Keep derived fields consistent whatever the admin edits.
productSchema.pre('validate', function derive() {
  if (!this.variants?.length && this.price) {
    this.variants = [{ weight: '100g', price: this.price }];
  }
  const def = this.variants.find((v) => v.weight === this.defaultWeight) || this.variants[0];
  if (def) {
    this.defaultWeight = def.weight;
    this.price = def.price;
  }
  this.category = categoryOf(this.flavour);
  this.inStock = this.status === 'available';
});

productSchema.statics.FLAVOURS = FLAVOURS;
productSchema.statics.STATUSES = STATUSES;

module.exports = mongoose.model('Product', productSchema);
