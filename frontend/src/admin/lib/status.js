import { CheckCircle2, Clock, Truck, PackageCheck, XCircle, CircleDollarSign, Loader, Package } from 'lucide-react';

// Order statuses in fulfilment order. Tone maps to the reserved status palette;
// every badge carries an icon + label so colour never carries meaning alone.
export const ORDER_STATUSES = [
  { value: 'Pending (COD)', tone: 'warning', icon: Clock },
  { value: 'Pending', tone: 'warning', icon: Clock },
  { value: 'Paid', tone: 'info', icon: CircleDollarSign },
  { value: 'Processing', tone: 'neutral', icon: Loader },
  { value: 'Packed', tone: 'neutral', icon: Package },
  { value: 'Shipped', tone: 'info', icon: Truck },
  { value: 'Out for Delivery', tone: 'info', icon: Truck },
  { value: 'Delivered', tone: 'good', icon: CheckCircle2 },
  { value: 'Cancelled', tone: 'critical', icon: XCircle },
];

export const statusMeta = (value) =>
  ORDER_STATUSES.find((s) => s.value === value) || { value: value || 'Unknown', tone: 'neutral', icon: PackageCheck };

export const OPEN_STATUSES = ['Pending (COD)', 'Pending', 'Paid', 'Processing', 'Packed', 'Shipped', 'Out for Delivery'];

export const FLAVOURS = ['Raw', 'Salted', 'Peri Peri', 'Cheese & Herbs', 'Mint & Lime', 'Other'];

// Product availability on the store
export const PRODUCT_STATUSES = [
  { value: 'available', label: 'On sale', hint: 'Customers can add it to cart', tone: 'good' },
  { value: 'coming_soon', label: 'Coming soon', hint: 'Shown, but not orderable yet', tone: 'warning' },
  { value: 'out_of_stock', label: 'Out of stock', hint: 'Shown as sold out', tone: 'critical' },
];
export const productStatus = (v) => PRODUCT_STATUSES.find((s) => s.value === v) || PRODUCT_STATUSES[1];
