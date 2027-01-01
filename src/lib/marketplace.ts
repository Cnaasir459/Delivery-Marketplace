import { supabase } from './supabase';

export const DEMO_STORE_ID = '00000000-0000-4000-8000-000000000501';
const HIDDEN_CUSTOMER_CATEGORIES = new Set(['pharmacy', 'hardware']);

export type MarketplaceCategory = {
  id: string;
  name: string;
  name_so: string | null;
  icon: string | null;
  sort_order: number;
};

export type MarketplaceProduct = {
  id: string;
  store_id: string;
  category_id: string | null;
  name: string;
  name_so: string | null;
  description: string | null;
  image_url: string | null;
  price: number | string;
  is_available: boolean;
  sort_order: number;
};

export type MarketplaceStore = {
  id: string;
  owner_id: string;
  category_id: string | null;
  name: string;
  description: string | null;
  phone: string | null;
  address: string;
  city: string;
  region: string | null;
  latitude: number | null;
  longitude: number | null;
  status: string;
  is_open: boolean;
  delivery_fee: number | string;
  minimum_order: number | string;
  menu_items: MarketplaceProduct[];
};

const STORE_SELECT = [
  'id,owner_id,category_id,name,description,phone,address,city,region',
  'latitude,longitude,status,is_open,delivery_fee,minimum_order',
  'menu_items(id,store_id,category_id,name,name_so,description,image_url,price,is_available,sort_order)',
].join(',');

export async function loadMarketplace(city: string): Promise<{
  categories: MarketplaceCategory[];
  stores: MarketplaceStore[];
}> {
  const [categoryResult, storeResult] = await Promise.all([
    supabase.from('categories')
      .select('id,name,name_so,icon,sort_order')
      .eq('is_active', true)
      .order('sort_order', { ascending: true }),
    supabase.from('stores')
      .select(STORE_SELECT)
      .eq('status', 'approved')
      .eq('city', city)
      .order('created_at', { ascending: false }),
  ]);

  if (categoryResult.error) throw categoryResult.error;
  if (storeResult.error) throw storeResult.error;

  const stores = ((storeResult.data || []) as unknown as MarketplaceStore[]).map((store) => ({
    ...store,
    menu_items: [...(store.menu_items || [])]
      .filter((item) => item.is_available && !HIDDEN_CUSTOMER_CATEGORIES.has(item.category_id || ''))
      .sort((a, b) => a.sort_order - b.sort_order),
  }));

  return {
    // Pharmacy listings stay hidden until the marketplace has an approved OTC-only product policy.
    categories: ((categoryResult.data || []) as MarketplaceCategory[]).filter((category) => !HIDDEN_CUSTOMER_CATEGORIES.has(category.id)),
    stores: stores.filter((store) => !HIDDEN_CUSTOMER_CATEGORIES.has(store.category_id || '')),
  };
}

export async function loadMarketplaceStore(id: string): Promise<MarketplaceStore | null> {
  const { data, error } = await supabase.from('stores')
    .select(STORE_SELECT)
    .eq('id', id)
    .eq('status', 'approved')
    .maybeSingle();

  if (error) throw error;
  if (!data) return null;

  const store = data as unknown as MarketplaceStore;
  if (HIDDEN_CUSTOMER_CATEGORIES.has(store.category_id || '')) return null;
  return {
    ...store,
    menu_items: [...(store.menu_items || [])]
      .filter((item) => !HIDDEN_CUSTOMER_CATEGORIES.has(item.category_id || ''))
      .sort((a, b) => a.sort_order - b.sort_order),
  };
}

export function categoryEmoji(id: string | null | undefined): string {
  const icons: Record<string, string> = {
    food: '🍽️', grocery: '🛒', electronics: '📱', fashion: '👟',
    pharmacy: '💊', beauty: '✨', home: '🏠', general: '🧺',
    courier: '📦', books: '📚', automotive: '🚗', hardware: '🧰',
  };
  return (id && icons[id]) || '🏬';
}

export function categoryTint(id: string | null | undefined): string {
  const tints: Record<string, string> = {
    food: '#FFF0E8', grocery: '#ECF8EE', electronics: '#EEF4FF',
    fashion: '#F7EEFF', pharmacy: '#EAF7F2', beauty: '#FFF0F5',
    home: '#FFF7E6', general: '#F3F4F6', courier: '#EEF4FF',
    books: '#F7EEFF', automotive: '#FFF0E8', hardware: '#F1F3F5',
  };
  return (id && tints[id]) || '#F3F4F6';
}

export function storeProductCount(store: MarketplaceStore): number {
  return store.menu_items.filter((item) => item.is_available).length;
}
