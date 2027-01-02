import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Alert, Pressable, RefreshControl, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { supabase } from '../../lib/supabase';
import { useApp } from '../../store/AppContext';
import { C } from '../../theme';
import { Icon } from '../../components/Icon';

type UserRole = 'customer' | 'merchant' | 'dasher' | 'admin';
type UserRow = {
  id: string;
  full_name: string | null;
  email: string | null;
  phone: string | null;
  role: UserRole;
  is_active: boolean;
  created_at: string;
};

const filters: Array<{ label: string; value: 'all' | UserRole }> = [
  { label: 'All users', value: 'all' },
  { label: 'Customers', value: 'customer' },
  { label: 'Merchants', value: 'merchant' },
  { label: 'Dashers', value: 'dasher' },
  { label: 'Admins', value: 'admin' },
];

const roleColor = (role: UserRole) => role === 'admin' ? '#7654C8' : role === 'dasher' ? '#16845A' : role === 'merchant' ? '#B65C2D' : '#3567C8';

export default function AdminCustomers() {
  const { user: adminUser, toast } = useApp();
  const [users, setUsers] = useState<UserRow[]>([]);
  const [filter, setFilter] = useState<'all' | UserRole>('all');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadUsers = useCallback(async (quiet = false) => {
    if (quiet) setRefreshing(true);
    else setLoading(true);
    setError(null);
    const { data, error: queryError } = await supabase
      .from('profiles')
      .select('id,full_name,email,phone,role,is_active,created_at')
      .order('created_at', { ascending: false });
    if (queryError) {
      setError(queryError.message);
      setUsers([]);
    } else {
      setUsers((data || []) as UserRow[]);
    }
    setLoading(false);
    setRefreshing(false);
  }, []);

  useEffect(() => {
    if (adminUser?.role === 'admin') void loadUsers();
  }, [adminUser?.role, loadUsers]);

  const visibleUsers = useMemo(() => {
    const term = search.trim().toLowerCase();
    return users.filter((item) => {
      const matchesRole = filter === 'all' || item.role === filter;
      const matchesSearch = !term || [item.full_name, item.email, item.phone].some((value) => (value || '').toLowerCase().includes(term));
      return matchesRole && matchesSearch;
    });
  }, [users, filter, search]);

  const requestDelete = (target: UserRow) => {
    if (target.role === 'admin' || target.id === adminUser?.id) return;
    Alert.alert(
      'Remove this account?',
      'This permanently removes the sign-in account. Approved dasher and merchant identity records and documents are retained in a restricted administrator archive. Unapproved application documents are removed. Other account data is handled under the account-deletion policy.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Remove account',
          style: 'destructive',
          onPress: async () => {
            setDeletingId(target.id);
            try {
              const { data, error: invokeError } = await supabase.functions.invoke('admin-delete-user', {
                body: { targetUserId: target.id },
              });
              if (invokeError) {
                let message = invokeError.message || 'The account could not be deleted.';
                const context = (invokeError as any).context;
                if (context && typeof context.json === 'function') {
                  try {
                    const payload = await context.json();
                    if (payload?.message) message = payload.message;
                  } catch {}
                }
                throw new Error(message);
              }
              if (!data?.ok) throw new Error(data?.message || 'The account could not be deleted.');
              setUsers((current) => current.map((item) => item.id === target.id
                ? { ...item, is_active: false, full_name: 'Deleted account', email: null, phone: null }
                : item));
              toast('Account deleted. Approved identity records retained.');
            } catch (deleteError) {
              Alert.alert('Deletion blocked', deleteError instanceof Error ? deleteError.message : 'The account could not be deleted.');
            } finally {
              setDeletingId(null);
            }
          },
        },
      ]
    );
  };

  const totalActive = users.filter((item) => item.is_active).length;
  const totalDashers = users.filter((item) => item.role === 'dasher').length;
  const totalMerchants = users.filter((item) => item.role === 'merchant').length;

  return (
    <View style={styles.root}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => void loadUsers(true)} tintColor={C.red} />}
        contentContainerStyle={styles.content}
      >
        <View style={styles.heading}>
          <View style={{ flex: 1 }}>
            <Text style={styles.eyebrow}>ADMIN CENTER  /  PEOPLE</Text>
            <Text style={styles.title}>User management</Text>
            <Text style={styles.subtitle}>Search accounts, review roles and manage access from your phone.</Text>
          </View>
          <View style={styles.headingIcon}><Icon name="user" size={23} color={C.red} /></View>
        </View>

        <View style={styles.metrics}>
          <View style={styles.metric}><Text style={styles.metricValue}>{users.length}</Text><Text style={styles.metricLabel}>TOTAL USERS</Text></View>
          <View style={styles.metric}><Text style={styles.metricValue}>{totalActive}</Text><Text style={styles.metricLabel}>ACTIVE</Text></View>
          <View style={styles.metric}><Text style={styles.metricValue}>{totalDashers + totalMerchants}</Text><Text style={styles.metricLabel}>PARTNERS</Text></View>
        </View>

        <View style={styles.searchBox}>
          <Icon name="search" size={18} color="#8A929D" />
          <TextInput value={search} onChangeText={setSearch} placeholder="Search name, email or phone" placeholderTextColor="#9AA2AD" style={styles.searchInput} autoCapitalize="none" />
          {search.length > 0 ? <Pressable onPress={() => setSearch('')}><Icon name="close" size={17} color="#7E8793" /></Pressable> : null}
        </View>

        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filters}>
          {filters.map((item) => {
            const active = filter === item.value;
            return (
              <Pressable key={item.value} onPress={() => setFilter(item.value)} style={[styles.filter, active && styles.filterActive]}>
                <Text style={[styles.filterText, active && styles.filterTextActive]}>{item.label}</Text>
              </Pressable>
            );
          })}
        </ScrollView>

        <View style={styles.listHeader}>
          <View><Text style={styles.listTitle}>Accounts</Text><Text style={styles.listSubtitle}>{visibleUsers.length} matching records</Text></View>
          <Pressable onPress={() => void loadUsers(true)} style={styles.refreshButton}><Icon name="arrow-right" size={15} color={C.red} /><Text style={styles.refreshText}>Refresh</Text></Pressable>
        </View>

        {loading ? (
          <View style={styles.stateCard}><ActivityIndicator size="large" color={C.red} /><Text style={styles.stateText}>Loading user accounts…</Text></View>
        ) : error ? (
          <View style={styles.stateCard}>
            <Icon name="info" size={26} color={C.red} />
            <Text style={styles.stateTitle}>Could not load users</Text>
            <Text style={styles.stateText}>{error}</Text>
            <Pressable onPress={() => void loadUsers()} style={styles.retryButton}><Text style={styles.retryText}>Try again</Text></Pressable>
          </View>
        ) : visibleUsers.length === 0 ? (
          <View style={styles.stateCard}>
            <Icon name="search" size={27} color="#8B94A0" />
            <Text style={styles.stateTitle}>No matching accounts</Text>
            <Text style={styles.stateText}>Change the search or select another role filter.</Text>
          </View>
        ) : visibleUsers.map((item) => {
          const name = item.full_name || 'Unnamed user';
          const initials = name.split(' ').map((part) => part[0]).join('').slice(0, 2).toUpperCase();
          const protectedAccount = item.role === 'admin' || item.id === adminUser?.id;
          const removed = !item.is_active;
          const deleting = deletingId === item.id;
          return (
            <View key={item.id} style={styles.userCard}>
              <View style={styles.userTop}>
                <View style={[styles.avatar, { backgroundColor: roleColor(item.role) + '18' }]}><Text style={[styles.avatarText, { color: roleColor(item.role) }]}>{initials}</Text></View>
                <View style={styles.userCopy}>
                  <Text style={styles.userName} numberOfLines={1}>{name}</Text>
                  <Text style={styles.userContact} numberOfLines={1}>{item.email || item.phone || 'No contact details'}</Text>
                </View>
                <View style={[styles.roleBadge, { backgroundColor: roleColor(item.role) + '15' }]}><Text style={[styles.roleText, { color: roleColor(item.role) }]}>{item.role.toUpperCase()}</Text></View>
              </View>
              <View style={styles.userMeta}>
                <View style={styles.statusLine}><View style={[styles.statusDot, { backgroundColor: item.is_active ? '#1D9A64' : '#D97757' }]} /><Text style={styles.statusText}>{item.is_active ? 'Active account' : 'Inactive account'}</Text></View>
                <Text style={styles.dateText}>Joined {new Date(item.created_at).toLocaleDateString()}</Text>
              </View>
              <View style={styles.userFooter}>
                <Text style={styles.userId} numberOfLines={1}>ID · {item.id.slice(0, 8)}</Text>
                <Pressable
                  disabled={protectedAccount || removed || deleting}
                  onPress={() => requestDelete(item)}
                  style={[styles.deleteButton, (protectedAccount || removed || deleting) && styles.deleteDisabled]}
                >
                  {deleting ? <ActivityIndicator size="small" color="#B42318" /> : <Icon name="trash" size={15} color={protectedAccount || removed ? '#AAB1BA' : '#B42318'} />}
                  <Text style={[styles.deleteText, (protectedAccount || removed) && styles.deleteTextDisabled]}>{protectedAccount ? 'Protected' : removed ? 'Removed' : 'Remove'}</Text>
                </Pressable>
              </View>
            </View>
          );
        })}
        <Text style={styles.footer}>Removed accounts cannot sign in again. Historical orders, deliveries, stores and payout records remain linked for audit and operational records.</Text>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#F5F6F8' },
  content: { padding: 18, paddingBottom: 112 },
  heading: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 18 },
  eyebrow: { color: C.red, fontSize: 9, fontWeight: '900', letterSpacing: 1.2, marginBottom: 7 },
  title: { color: '#1D2026', fontSize: 27, fontWeight: '900' },
  subtitle: { color: '#7E8793', fontSize: 12, lineHeight: 18, marginTop: 5 },
  headingIcon: { width: 47, height: 47, borderRadius: 15, backgroundColor: '#FFF0EC', alignItems: 'center', justifyContent: 'center' },
  metrics: { flexDirection: 'row', gap: 9, marginBottom: 15 },
  metric: { flex: 1, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#E9ECF0', borderRadius: 15, padding: 12 },
  metricValue: { color: '#20232B', fontSize: 21, fontWeight: '900' },
  metricLabel: { color: '#929AA5', fontSize: 8, fontWeight: '900', letterSpacing: 0.7, marginTop: 5 },
  searchBox: { minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: 9, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#E6E9ED', borderRadius: 14, paddingHorizontal: 13 },
  searchInput: { flex: 1, color: '#20232B', fontSize: 13, paddingVertical: 10 },
  filters: { gap: 7, paddingVertical: 14 },
  filter: { paddingHorizontal: 13, paddingVertical: 9, borderRadius: 99, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#E6E9ED' },
  filterActive: { backgroundColor: '#20232B', borderColor: '#20232B' },
  filterText: { color: '#707985', fontSize: 10, fontWeight: '800' },
  filterTextActive: { color: '#FFFFFF' },
  listHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 4, marginBottom: 11 },
  listTitle: { color: '#22262D', fontSize: 17, fontWeight: '900' },
  listSubtitle: { color: '#8A929D', fontSize: 10, marginTop: 3 },
  refreshButton: { flexDirection: 'row', alignItems: 'center', gap: 5, backgroundColor: '#FFF0EC', borderRadius: 10, paddingHorizontal: 10, paddingVertical: 8 },
  refreshText: { color: C.red, fontSize: 10, fontWeight: '900' },
  userCard: { backgroundColor: '#FFFFFF', borderRadius: 17, borderWidth: 1, borderColor: '#E9ECF0', padding: 14, marginBottom: 10 },
  userTop: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  avatar: { width: 42, height: 42, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  avatarText: { fontSize: 13, fontWeight: '900' },
  userCopy: { flex: 1, minWidth: 0 },
  userName: { color: '#22262D', fontSize: 13, fontWeight: '900' },
  userContact: { color: '#87909B', fontSize: 10, marginTop: 3 },
  roleBadge: { borderRadius: 8, paddingHorizontal: 8, paddingVertical: 6 },
  roleText: { fontSize: 8, fontWeight: '900', letterSpacing: 0.5 },
  userMeta: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 13, paddingTop: 11, borderTopWidth: 1, borderTopColor: '#F0F1F3' },
  statusLine: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  statusDot: { width: 7, height: 7, borderRadius: 4 },
  statusText: { color: '#69727E', fontSize: 10, fontWeight: '700' },
  dateText: { color: '#9AA2AC', fontSize: 9 },
  userFooter: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 10 },
  userId: { color: '#A1A8B1', fontSize: 9, flex: 1, marginRight: 8 },
  deleteButton: { minHeight: 34, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, borderWidth: 1, borderColor: '#F2D3D0', backgroundColor: '#FFF7F6', borderRadius: 10, paddingHorizontal: 10 },
  deleteDisabled: { borderColor: '#E9ECF0', backgroundColor: '#F7F8F9' },
  deleteText: { color: '#B42318', fontSize: 9, fontWeight: '900' },
  deleteTextDisabled: { color: '#AAB1BA' },
  stateCard: { alignItems: 'center', backgroundColor: '#FFFFFF', borderRadius: 17, borderWidth: 1, borderColor: '#E9ECF0', padding: 24, marginTop: 5 },
  stateTitle: { color: '#242830', fontSize: 14, fontWeight: '900', marginTop: 10 },
  stateText: { color: '#858D98', fontSize: 11, lineHeight: 17, textAlign: 'center', marginTop: 6 },
  retryButton: { backgroundColor: C.red, borderRadius: 10, paddingHorizontal: 16, paddingVertical: 9, marginTop: 12 },
  retryText: { color: '#FFFFFF', fontSize: 10, fontWeight: '900' },
  footer: { color: '#9AA2AC', fontSize: 9, lineHeight: 14, textAlign: 'center', marginTop: 10 },
});