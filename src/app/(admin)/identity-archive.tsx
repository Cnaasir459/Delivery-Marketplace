import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { supabase } from '../../lib/supabase';
import { useApp } from '../../store/AppContext';
import { C } from '../../theme';
import { Icon } from '../../components/Icon';

type ArchivedIdentity = {
  id: string;
  original_user_id: string;
  role: 'dasher' | 'merchant';
  display_name: string;
  email: string | null;
  phone: string | null;
  business_name: string | null;
  application_status: string | null;
  verification_status: string;
  approved_at: string | null;
  archived_at: string;
  document_paths: string[];
};

type SignedDocument = { path: string; url: string | null };

export default function IdentityArchiveScreen() {
  const { user } = useApp();
  const [query, setQuery] = useState('');
  const [records, setRecords] = useState<ArchivedIdentity[]>([]);
  const [documents, setDocuments] = useState<Record<string, SignedDocument[]>>({});
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');

  const loadRecords = useCallback(async (quiet = false) => {
    if (quiet) setRefreshing(true);
    else setLoading(true);
    setError('');

    const term = query.trim().replace(/[^a-zA-Z0-9@.+\-\s]/g, '').trim();
    let request = supabase
      .from('identity_verifications')
      .select('id,original_user_id,role,display_name,email,phone,business_name,application_status,verification_status,approved_at,archived_at,document_paths')
      .order('archived_at', { ascending: false })
      .limit(50);

    if (term) {
      const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(term);
      const filters = [
        'display_name.ilike.%' + term + '%',
        'email.ilike.%' + term + '%',
        'phone.ilike.%' + term + '%',
        'business_name.ilike.%' + term + '%',
      ];
      if (uuid) filters.push('original_user_id.eq.' + term);
      request = request.or(filters.join(','));
    }

    const { data, error: queryError } = await request;
    if (queryError) {
      setRecords([]);
      setDocuments({});
      setError(queryError.message);
      setLoading(false);
      setRefreshing(false);
      return;
    }

    const rows = (data || []) as ArchivedIdentity[];
    setRecords(rows);
    const signed: Record<string, SignedDocument[]> = {};
    await Promise.all(rows.map(async (row) => {
      signed[row.id] = await Promise.all((row.document_paths || []).map(async (path) => {
        const { data: signedData } = await supabase.storage
          .from('identity-documents')
          .createSignedUrl(path, 300);
        return { path, url: signedData?.signedUrl || null };
      }));
    }));
    setDocuments(signed);
    setLoading(false);
    setRefreshing(false);
  }, [query]);

  useEffect(() => {
    if (user?.role === 'admin') void loadRecords();
  }, [loadRecords, user?.role]);

  return (
    <View style={styles.root}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => void loadRecords(true)} tintColor={C.red} />}
        contentContainerStyle={styles.content}
      >
        <Text style={styles.eyebrow}>RESTRICTED ADMIN RECORDS</Text>
        <Text style={styles.title}>Identity archive</Text>
        <Text style={styles.subtitle}>Approved partner verification records remain searchable after account deletion.</Text>

        <View style={styles.searchBox}>
          <Icon name="search" size={18} color="#8A929D" />
          <TextInput
            value={query}
            onChangeText={setQuery}
            onSubmitEditing={() => void loadRecords()}
            placeholder="Search name, email, phone, business or account ID"
            placeholderTextColor="#9AA2AD"
            style={styles.searchInput}
            autoCapitalize="none"
            returnKeyType="search"
          />
          {query ? <Pressable onPress={() => setQuery('')}><Icon name="close" size={17} color="#7E8793" /></Pressable> : null}
          <Pressable onPress={() => void loadRecords()} style={styles.searchAction}><Text style={styles.searchActionText}>Search</Text></Pressable>
        </View>

        {loading ? (
          <View style={styles.state}><ActivityIndicator size="large" color={C.red} /><Text style={styles.stateText}>Loading archived records…</Text></View>
        ) : error ? (
          <View style={styles.state}>
            <Icon name="alert-circle" size={25} color={C.red} />
            <Text style={styles.stateTitle}>Could not load the archive</Text>
            <Text style={styles.stateText}>{error}</Text>
            <Pressable onPress={() => void loadRecords()} style={styles.retry}><Text style={styles.retryText}>Try again</Text></Pressable>
          </View>
        ) : records.length === 0 ? (
          <View style={styles.state}>
            <Icon name="shield-check" size={28} color={C.green} />
            <Text style={styles.stateTitle}>No archived records found</Text>
            <Text style={styles.stateText}>Approved partner records will appear here when an account is permanently deleted.</Text>
          </View>
        ) : records.map((record) => (
          <View key={record.id} style={styles.card}>
            <View style={styles.cardHeader}>
              <View style={styles.avatar}><Icon name={record.role === 'dasher' ? 'scooter' : 'store'} size={20} color={C.red} /></View>
              <View style={styles.nameBlock}>
                <Text style={styles.name}>{record.display_name || 'Name not recorded'}</Text>
                <Text style={styles.role}>{record.role.toUpperCase()} · {record.verification_status.toUpperCase()}</Text>
              </View>
            </View>
            {record.business_name ? <Text style={styles.detail}>Business: {record.business_name}</Text> : null}
            {record.email ? <Text style={styles.detail}>Email: {record.email}</Text> : null}
            {record.phone ? <Text style={styles.detail}>Phone: {record.phone}</Text> : null}
            <Text style={styles.detail}>Original account: {record.original_user_id}</Text>
            <Text style={styles.detail}>Approved: {record.approved_at ? new Date(record.approved_at).toLocaleDateString() : 'Date unavailable'}</Text>
            <Text style={styles.detail}>Archived: {new Date(record.archived_at).toLocaleDateString()}</Text>
            <View style={styles.documents}>
              {(documents[record.id] || []).map((document) => (
                <View key={document.path} style={styles.document}>
                  {document.url ? <Image source={{ uri: document.url }} style={styles.image} resizeMode="contain" /> : <View style={[styles.image, styles.imageUnavailable]}><Icon name="file-image" size={24} color="#87909B" /></View>}
                  <Text style={styles.documentLabel}>{document.path.split('/').pop()}</Text>
                </View>
              ))}
              {!record.document_paths?.length ? <Text style={styles.detail}>No stored document paths were recorded.</Text> : null}
            </View>
          </View>
        ))}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#F5F6F8' },
  content: { padding: 18, paddingBottom: 112 },
  eyebrow: { color: C.red, fontSize: 9, fontWeight: '900', letterSpacing: 1.2, marginBottom: 7 },
  title: { color: '#1D2026', fontSize: 28, fontWeight: '900' },
  subtitle: { color: '#7E8793', fontSize: 12, lineHeight: 18, marginTop: 6, marginBottom: 18 },
  searchBox: { backgroundColor: '#FFFFFF', borderColor: '#E6E9ED', borderWidth: 1, borderRadius: 14, paddingHorizontal: 12, minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 16 },
  searchInput: { flex: 1, color: '#20242B', fontSize: 12, paddingVertical: 10 },
  searchAction: { backgroundColor: C.red, borderRadius: 9, paddingHorizontal: 12, paddingVertical: 8 },
  searchActionText: { color: '#FFFFFF', fontSize: 11, fontWeight: '900' },
  state: { backgroundColor: '#FFFFFF', borderRadius: 17, borderWidth: 1, borderColor: '#E9ECF0', alignItems: 'center', padding: 25, gap: 9 },
  stateTitle: { color: '#22252B', fontSize: 14, fontWeight: '900' },
  stateText: { color: '#7E8793', fontSize: 11, lineHeight: 17, textAlign: 'center' },
  retry: { backgroundColor: C.red, borderRadius: 10, paddingHorizontal: 16, paddingVertical: 9, marginTop: 5 },
  retryText: { color: '#FFFFFF', fontSize: 11, fontWeight: '900' },
  card: { backgroundColor: '#FFFFFF', borderRadius: 17, borderWidth: 1, borderColor: '#E9ECF0', padding: 15, marginBottom: 12 },
  cardHeader: { flexDirection: 'row', alignItems: 'center', gap: 11, marginBottom: 10 },
  avatar: { width: 42, height: 42, borderRadius: 13, backgroundColor: '#FFF0EC', alignItems: 'center', justifyContent: 'center' },
  nameBlock: { flex: 1 },
  name: { color: '#22252B', fontSize: 14, fontWeight: '900' },
  role: { color: C.red, fontSize: 9, fontWeight: '900', letterSpacing: 0.8, marginTop: 3 },
  detail: { color: '#68727E', fontSize: 10, lineHeight: 16, marginTop: 3 },
  documents: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, borderTopWidth: 1, borderTopColor: '#EEF0F3', paddingTop: 12, marginTop: 12 },
  document: { width: '48%' },
  image: { width: '100%', height: 126, borderRadius: 10, backgroundColor: '#F0F2F5' },
  imageUnavailable: { alignItems: 'center', justifyContent: 'center' },
  documentLabel: { color: '#7E8793', fontSize: 9, marginTop: 4 },
});
