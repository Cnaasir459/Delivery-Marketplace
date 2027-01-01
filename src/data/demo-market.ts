export type DemoProduct = {
  id: string;
  name: string;
  brand: string;
  price: number;
  rating: number;
  emoji: string;
  tint: string;
  badge?: string;
};

export const DEMO_MARKET: Record<string, DemoProduct[]> = {
  electronics: [
    { id: 'phone', name: 'Nova 5G Smartphone', brand: 'Nova', price: 249, rating: 4.8, emoji: '📱', tint: '#EEF4FF', badge: 'Bestseller' },
    { id: 'headphones', name: 'Studio Wireless Headphones', brand: 'SoundLab', price: 79, rating: 4.7, emoji: '🎧', tint: '#F2EDFF', badge: 'New' },
    { id: 'watch', name: 'Active Smart Watch', brand: 'Pulse', price: 89, rating: 4.6, emoji: '⌚', tint: '#EAF8F1' },
    { id: 'speaker', name: 'Portable Bluetooth Speaker', brand: 'BeatBox', price: 45, rating: 4.5, emoji: '🔊', tint: '#FFF1E7' },
  ],
  fashion: [
    { id: 'sneakers', name: 'City Runner Sneakers', brand: 'UrbanStep', price: 68, rating: 4.8, emoji: '👟', tint: '#F5EEFF', badge: 'Trending' },
    { id: 'dress', name: 'Modern Linen Dress', brand: 'Suuqa', price: 54, rating: 4.7, emoji: '👗', tint: '#FFF0F4' },
    { id: 'bag', name: 'Everyday Crossbody Bag', brand: 'Mara', price: 42, rating: 4.6, emoji: '👜', tint: '#EEF4FF' },
    { id: 'shirt', name: 'Premium Cotton Shirt', brand: 'Hargeisa Studio', price: 36, rating: 4.5, emoji: '👕', tint: '#ECF8EE' },
  ],
  grocery: [
    { id: 'basket', name: 'Fresh Family Basket', brand: 'Local Market', price: 38, rating: 4.9, emoji: '🥬', tint: '#ECF8EE', badge: 'Fresh' },
    { id: 'coffee', name: 'Somali Coffee Selection', brand: 'Qaxwo House', price: 18, rating: 4.8, emoji: '☕', tint: '#FFF3E5' },
    { id: 'fruit', name: 'Seasonal Fruit Box', brand: 'Local Market', price: 25, rating: 4.7, emoji: '🍊', tint: '#FFF5E8' },
    { id: 'spices', name: 'Traditional Spice Set', brand: 'Suuqa Spice', price: 22, rating: 4.6, emoji: '🌶️', tint: '#FFF0EE' },
  ],
  beauty: [
    { id: 'skincare', name: 'Daily Glow Skincare Set', brand: 'Nuur Beauty', price: 48, rating: 4.8, emoji: '🧴', tint: '#FFF0F5', badge: 'Popular' },
    { id: 'perfume', name: 'Amber Oud Eau de Parfum', brand: 'Aro', price: 72, rating: 4.9, emoji: '🌸', tint: '#F7EEFF' },
    { id: 'makeup', name: 'Essential Makeup Kit', brand: 'Glow', price: 55, rating: 4.6, emoji: '💄', tint: '#FFF0EE' },
    { id: 'hair', name: 'Nourishing Hair Care', brand: 'Nuur Beauty', price: 32, rating: 4.5, emoji: '✨', tint: '#EEF4FF' },
  ],
  home: [
    { id: 'lamp', name: 'Minimal Bedside Lamp', brand: 'Daryeel Home', price: 44, rating: 4.7, emoji: '💡', tint: '#FFF7E6', badge: 'New' },
    { id: 'cookware', name: 'Modern Cookware Set', brand: 'Reer Home', price: 86, rating: 4.8, emoji: '🍳', tint: '#FFF0E8' },
    { id: 'bedding', name: 'Soft Cotton Bedding', brand: 'Daryeel Home', price: 64, rating: 4.6, emoji: '🛏️', tint: '#EEF4FF' },
    { id: 'decor', name: 'Handcrafted Decor Set', brand: 'Suuqa Crafts', price: 29, rating: 4.5, emoji: '🏺', tint: '#ECF8EE' },
  ],
  pharmacy: [
    { id: 'vitamins', name: 'Daily Multivitamin Pack', brand: 'HealthPlus', price: 24, rating: 4.8, emoji: '💊', tint: '#ECF8EE', badge: 'Essential' },
    { id: 'first-aid', name: 'Home First Aid Kit', brand: 'CareFirst', price: 31, rating: 4.7, emoji: '🩹', tint: '#FFF0EE' },
    { id: 'personal-health', name: 'Digital Health Monitor', brand: 'WellLife', price: 49, rating: 4.6, emoji: '🩺', tint: '#EEF4FF' },
  ],
  general: [
    { id: 'essentials', name: 'Daily Essentials Bundle', brand: 'Local General', price: 34, rating: 4.7, emoji: '🧺', tint: '#FFF7E6', badge: 'Bundle' },
    { id: 'household', name: 'Household Supply Kit', brand: 'Local General', price: 27, rating: 4.6, emoji: '🧴', tint: '#EEF4FF' },
    { id: 'gift', name: 'Local Gift Box', brand: 'Suuqa Picks', price: 39, rating: 4.8, emoji: '🎁', tint: '#F7EEFF' },
  ],
  courier: [
    { id: 'parcel', name: 'Same-Day Parcel Delivery', brand: 'DegDeg Courier', price: 12, rating: 4.8, emoji: '📦', tint: '#EEF4FF', badge: 'Fast' },
    { id: 'shipping', name: 'City-to-City Shipping', brand: 'DegDeg Courier', price: 18, rating: 4.7, emoji: '🚚', tint: '#FFF7E6' },
    { id: 'document', name: 'Document Express', brand: 'QuickSend', price: 8, rating: 4.6, emoji: '✉️', tint: '#ECF8EE' },
  ],
  sports: [
    { id: 'fitness', name: 'Home Fitness Kit', brand: 'Move', price: 58, rating: 4.7, emoji: '🏋️', tint: '#EEF4FF', badge: 'Active' },
    { id: 'ball', name: 'Training Football', brand: 'Amiin Sports', price: 28, rating: 4.6, emoji: '⚽', tint: '#ECF8EE' },
    { id: 'bike', name: 'City Bicycle', brand: 'WheelWorks', price: 189, rating: 4.8, emoji: '🚲', tint: '#FFF7E6' },
  ],
  books: [
    { id: 'novel', name: 'Modern Somali Stories', brand: 'Hodan Books', price: 16, rating: 4.9, emoji: '📚', tint: '#F7EEFF', badge: 'Editor pick' },
    { id: 'quran', name: 'Premium Qur’an Edition', brand: 'Suuqa Noor', price: 24, rating: 4.8, emoji: '📖', tint: '#ECF8EE' },
    { id: 'journal', name: 'Daily Planning Journal', brand: 'Hodan Books', price: 12, rating: 4.5, emoji: '📝', tint: '#FFF7E6' },
  ],
  services: [
    { id: 'cleaning', name: 'Home Cleaning Service', brand: 'Daryeel', price: 30, rating: 4.8, emoji: '🧹', tint: '#EEF4FF', badge: 'Popular' },
    { id: 'repair', name: 'Device Repair Service', brand: 'TechCare', price: 25, rating: 4.7, emoji: '🛠️', tint: '#FFF0E8' },
    { id: 'delivery', name: 'Express Courier', brand: 'DegDeg', price: 12, rating: 4.6, emoji: '📦', tint: '#ECF8EE' },
  ],
  automotive: [
    { id: 'car-kit', name: 'Essential Car Care Kit', brand: 'RoadPro', price: 46, rating: 4.7, emoji: '🚗', tint: '#EEF4FF', badge: 'Popular' },
    { id: 'motorcycle', name: 'Motorcycle Spare Kit', brand: 'MotoParts', price: 38, rating: 4.6, emoji: '🏍️', tint: '#FFF0E8' },
    { id: 'tools', name: 'Emergency Road Tool Set', brand: 'RoadPro', price: 52, rating: 4.8, emoji: '🔧', tint: '#FFF7E6' },
  ],
  hardware: [
    { id: 'toolbox', name: 'Complete Tool Box', brand: 'BuildWorks', price: 74, rating: 4.8, emoji: '🧰', tint: '#FFF7E6', badge: 'Contractor pick' },
    { id: 'plumbing', name: 'Home Plumbing Kit', brand: 'BuildWorks', price: 43, rating: 4.6, emoji: '🚰', tint: '#EEF4FF' },
    { id: 'building', name: 'Building Essentials Pack', brand: 'Hargeisa Supplies', price: 96, rating: 4.7, emoji: '🧱', tint: '#FFF0E8' },
  ],
};

export const DEMO_CATEGORIES = [
  { id: 'food', label: 'Food & Restaurants', emoji: '🍽️', color: '#FFF0E8' },
  { id: 'electronics', label: 'Electronics & Phones', emoji: '📱', color: '#EEF4FF' },
  { id: 'fashion', label: 'Fashion & Clothing', emoji: '👟', color: '#F7EEFF' },
  { id: 'grocery', label: 'Grocery & Supermarkets', emoji: '🛒', color: '#ECF8EE' },
  { id: 'beauty', label: 'Beauty & Personal Care', emoji: '✨', color: '#FFF0F5' },
  { id: 'home', label: 'Home & Kitchen', emoji: '🏠', color: '#FFF7E6' },
  { id: 'pharmacy', label: 'Pharmacy & Health', emoji: '💊', color: '#ECF8EE' },
  { id: 'general', label: 'General Stores', emoji: '🧺', color: '#FFF7E6' },
  { id: 'courier', label: 'Parcel & Courier Services', emoji: '📦', color: '#EEF4FF' },
  { id: 'sports', label: 'Sports', emoji: '⚽', color: '#ECF8EE' },
  { id: 'books', label: 'Books & Stationery', emoji: '📚', color: '#F7EEFF' },
  { id: 'services', label: 'Services', emoji: '🛠️', color: '#EEF4FF' },
  { id: 'automotive', label: 'Automotive & Spare Parts', emoji: '🚗', color: '#FFF0E8' },
  { id: 'hardware', label: 'Hardware & Building Materials', emoji: '🧰', color: '#FFF7E6' },
] as const;
