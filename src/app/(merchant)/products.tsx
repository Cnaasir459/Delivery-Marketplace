import React, { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useApp } from '../../store/AppContext';
import { supabase } from '../../lib/supabase';
import { C } from '../../theme';
import { Header } from '../../components/Header';

type StoreItem = {
  id: string;
  name: string;
  description: string | null;
  price: number;
  is_available: boolean;
  sort_order: number;
};

export default function MerchantProducts() {
  const { user, toast } = useApp();
  const [storeId, setStoreId] = useState('');
  const [storeError, setStoreError] = useState('');
  const [items, setItems] = useState<StoreItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState('');
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [price, setPrice] = useState('');

  const loadStore = useCallback(async () => {
    if (!user?.id) { setStoreError('Sign in with your merchant account.'); setLoading(false); return; }
    const { data, error } = await supabase.from('stores').select('id').eq('owner_id', user.id).maybeSingle();
    if (error || !data) {
      setStoreId('');
      setStoreError(error?.message || 'No store is linked to this merchant account yet.');
      setLoading(false);
      return;
    }
    setStoreError('');
    setStoreId(data.id);
  }, [user?.id]);

  const loadItems = useCallback(async () => {
    if (!storeId) return;
    const { data, error } = await supabase.from('menu_items')
      .select('id,name,description,price,is_available,sort_order')
      .eq('store_id', storeId)
      .order('sort_order', { ascending: true })
      .order('created_at', { ascending: false });
    if (error) toast(error.message || 'Could not load your products.', 'error');
    else setItems((data || []) as StoreItem[]);
    setLoading(false);
  }, [storeId, toast]);

  useEffect(() => { void loadStore(); }, [loadStore]);
  useEffect(() => {
    if (!storeId) return;
    void loadItems();
    const channel = supabase.channel('merchant-menu-' + storeId)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'menu_items', filter: 'store_id=eq.' + storeId }, () => { void loadItems(); })
      .subscribe();
    return () => { void supabase.removeChannel(channel); };
  }, [storeId, loadItems]);

  const resetForm = () => {
    setEditingId('');
    setName('');
    setDescription('');
    setPrice('');
    setFormOpen(false);
  };

  const saveItem = async () => {
    const cleanName = name.trim();
    const amount = Number(price.trim().replace(',', '.'));
    if (!cleanName) { toast('Enter a product name.', 'error'); return; }
    if (!Number.isFinite(amount) || amount <= 0 || amount > 100000) { toast('Enter a valid price in USD.', 'error'); return; }
    if (!storeId || saving) return;
    setSaving(true);
    const payload = { name: cleanName, description: description.trim() || null, price: amount };
    const result = editingId
      ? await supabase.from('menu_items').update({ ...payload, updated_at: new Date().toISOString() }).eq('id', editingId).eq('store_id', storeId)
      : await supabase.from('menu_items').insert({ ...payload, store_id: storeId, is_available: true });
    setSaving(false);
    if (result.error) {
      toast(result.error.message || 'Could not save this product.', 'error');
      return;
    }
    toast(editingId ? 'Product updated.' : 'Product added.');
    resetForm();
    await loadItems();
  };

  const editItem = (item: StoreItem) => {
    setEditingId(item.id);
    setName(item.name);
    setDescription(item.description || '');
    setPrice(String(item.price));
    setFormOpen(true);
  };

  const toggleAvailability = async (item: StoreItem) => {
    const { error } = await supabase.from('menu_items')
      .update({ is_available: !item.is_available, updated_at: new Date().toISOString() })
      .eq('id', item.id)
      .eq('store_id', storeId);
    if (error) toast(error.message || 'Could not update product availability.', 'error');
    else {
      toast(item.is_available ? 'Product marked unavailable.' : 'Product is available again.');
      await loadItems();
    }
  };

  if (user?.role && user.role !== 'merchant') return null;

  return (
    <View style={styles.root}>
      <Header />
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.content}>
        <View style={styles.headingRow}>
          <View style={{ flex: 1 }}>
            <Text style={styles.eyebrow}>STORE CATALOGUE</Text>
            <Text style={styles.title}>Menu and products</Text>
            <Text style={styles.subtitle}>Keep your item names, prices and availability accurate.</Text>
          </View>
          {!!storeId ? <Pressable onPress={() => { if (formOpen) resetForm(); else setFormOpen(true); }} style={styles.addButton}><Text style={styles.addButtonText}>{formOpen ? 'Close' : '+ Add item'}</Text></Pressable> : null}
        </View>

        {storeError ? <View style={styles.notice}><Text style={styles.noticeTitle}>Store not ready</Text><Text style={styles.noticeText}>{storeError}</Text><Pressable onPress={() => void loadStore()}><Text style={styles.retry}>Try again</Text></Pressable></View> : null}

        {formOpen && storeId ? (
          <View style={styles.form}>
            <Text style={styles.formTitle}>{editingId ? 'Edit product' : 'Add a product'}</Text>
            <Text style={styles.fieldLabel}>Product name</Text>
            <TextInput value={name} onChangeText={setName} placeholder="e.g. Chicken suqaar" placeholderTextColor={C.muted2} style={styles.input} maxLength={90} />
            <Text style={styles.fieldLabel}>Description (optional)</Text>
            <TextInput value={description} onChangeText={setDescription} placeholder="Describe the item for customers" placeholderTextColor={C.muted2} style={[styles.input, styles.descriptionInput]} multiline maxLength={500} />
            <Text style={styles.fieldLabel}>Price (USD)</Text>
            <TextInput value={price} onChangeText={setPrice} placeholder="0.00" placeholderTextColor={C.muted2} keyboardType="decimal-pad" style={styles.input} maxLength={12} />
            <View style={styles.formActions}>
              <Pressable onPress={resetForm} style={styles.cancelButton}><Text style={styles.cancelText}>Cancel</Text></Pressable>
              <Pressable disabled={saving} onPress={() => void saveItem()} style={[styles.saveButton, saving && styles.disabled]}><Text style={styles.saveText}>{saving ? 'Saving…' : editingId ? 'Save changes' : 'Add product'}</Text></Pressable>
            </View>
          </View>
        ) : null}

        {loading ? <View style={styles.state}><ActivityIndicator color={C.red} /><Text style={styles.stateText}>Loading your catalogue…</Text></View> : null}
        {!loading && storeId && items.length === 0 ? (
          <View style={styles.empty}><Text style={styles.emptyTitle}>Your catalogue is empty</Text><Text style={styles.emptyText}>Add your first product. It will be saved to your store catalogue.</Text><Pressable onPress={() => setFormOpen(true)} style={styles.emptyButton}><Text style={styles.emptyButtonText}>Add first product</Text></Pressable></View>
        ) : null}
        {!loading && items.map((item) => (
          <View key={item.id} style={styles.itemCard}>
            <View style={styles.itemMain}>
              <View style={{ flex: 1 }}>
                <Text style={styles.itemName}>{item.name}</Text>
                {item.description ? <Text style={styles.itemDescription}>{item.description}</Text> : null}
                <Text style={styles.itemPrice}>${ Number(item.price).toFixed(2) }</Text>
              </View>
              <View style={[styles.availability, item.is_available ? styles.available : styles.unavailable]}><Text style={[styles.availabilityText, item.is_available ? styles.availableText : styles.unavailableText]}>{item.is_available ? 'AVAILABLE' : 'HIDDEN'}</Text></View>
            </View>
            <View style={styles.itemActions}>
              <Pressable onPress={() => editItem(item)} style={styles.secondaryAction}><Text style={styles.secondaryActionText}>Edit details</Text></Pressable>
              <Pressable onPress={() => void toggleAvailability(item)} style={styles.secondaryAction}><Text style={styles.secondaryActionText}>{item.is_available ? 'Mark unavailable' : 'Make available'}</Text></Pressable>
            </View>
          </View>
        ))}
        <Text style={styles.footer}>Prices are stored in USD. Only items saved to this store are shown in your merchant catalogue.</Text>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#F6F7F9' },
  content: { padding: 16, paddingBottom: 112, gap: 12 },
  headingRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 4 },
  eyebrow: { color: C.red, fontSize: 9, fontWeight: '900', letterSpacing: 1.2 },
  title: { color: C.ink, fontSize: 24, fontWeight: '900', marginTop: 3 },
  subtitle: { color: C.muted, fontSize: 10, lineHeight: 15, marginTop: 4 },
  addButton: { backgroundColor: C.red, borderRadius: 11, paddingHorizontal: 12, paddingVertical: 11 },
  addButtonText: { color: C.white, fontSize: 10, fontWeight: '900' },
  notice: { backgroundColor: C.white, borderRadius: 16, borderWidth: 1, borderColor: C.line, padding: 16, gap: 7 },
  noticeTitle: { color: C.ink, fontSize: 14, fontWeight: '900' },
  noticeText: { color: C.muted, fontSize: 11, lineHeight: 17 },
  retry: { color: C.red, fontSize: 12, fontWeight: '900', marginTop: 4 },
  form: { backgroundColor: C.white, borderRadius: 17, borderWidth: 1, borderColor: C.line, padding: 15, gap: 8 },
  formTitle: { color: C.ink, fontSize: 15, fontWeight: '900', marginBottom: 3 },
  fieldLabel: { color: C.ink2, fontSize: 10, fontWeight: '900', marginTop: 3 },
  input: { minHeight: 44, borderWidth: 1, borderColor: C.line, borderRadius: 11, paddingHorizontal: 12, color: C.ink, fontSize: 12, backgroundColor: '#FAFAFA' },
  descriptionInput: { minHeight: 72, paddingTop: 11, textAlignVertical: 'top' },
  formActions: { flexDirection: 'row', justifyContent: 'flex-end', gap: 8, marginTop: 7 },
  cancelButton: { paddingHorizontal: 14, paddingVertical: 11, borderRadius: 10, backgroundColor: C.bgSoft },
  cancelText: { color: C.ink2, fontSize: 10, fontWeight: '900' },
  saveButton: { paddingHorizontal: 15, paddingVertical: 11, borderRadius: 10, backgroundColor: C.red },
  saveText: { color: C.white, fontSize: 10, fontWeight: '900' },
  disabled: { opacity: 0.5 },
  state: { minHeight: 120, alignItems: 'center', justifyContent: 'center', gap: 8 },
  stateText: { color: C.muted, fontSize: 11 },
  empty: { backgroundColor: C.white, borderRadius: 16, padding: 22, alignItems: 'center', gap: 6 },
  emptyTitle: { color: C.ink, fontSize: 14, fontWeight: '900' },
  emptyText: { color: C.muted, fontSize: 11, lineHeight: 16, textAlign: 'center' },
  emptyButton: { backgroundColor: C.red, borderRadius: 10, paddingHorizontal: 14, paddingVertical: 10, marginTop: 6 },
  emptyButtonText: { color: C.white, fontSize: 10, fontWeight: '900' },
  itemCard: { backgroundColor: C.white, borderRadius: 16, borderWidth: 1, borderColor: C.line, padding: 14, gap: 12 },
  itemMain: { flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
  itemName: { color: C.ink, fontSize: 13, fontWeight: '900' },
  itemDescription: { color: C.muted, fontSize: 10, lineHeight: 15, marginTop: 4 },
  itemPrice: { color: C.ink, fontSize: 13, fontWeight: '900', marginTop: 7 },
  availability: { borderRadius: 99, paddingHorizontal: 8, paddingVertical: 5 },
  available: { backgroundColor: '#EAF7EF' },
  unavailable: { backgroundColor: '#FDECEA' },
  availabilityText: { fontSize: 8, fontWeight: '900' },
  availableText: { color: C.green },
  unavailableText: { color: C.danger },
  itemActions: { flexDirection: 'row', gap: 8, borderTopWidth: 1, borderTopColor: C.line2, paddingTop: 10 },
  secondaryAction: { backgroundColor: C.bgSoft, borderRadius: 9, paddingHorizontal: 11, paddingVertical: 9 },
  secondaryActionText: { color: C.ink2, fontSize: 9, fontWeight: '900' },
  footer: { color: C.muted2, fontSize: 9, lineHeight: 14, textAlign: 'center', marginTop: 5 },
});