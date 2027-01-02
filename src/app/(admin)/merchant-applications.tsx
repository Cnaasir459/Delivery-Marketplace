import React, { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { supabase } from '../../lib/supabase';
import { C } from '../../theme';
import { useApp } from '../../store/AppContext';
import { Icon } from '../../components/Icon';
import { IdentityDocumentPreview } from '../../components/IdentityDocumentPreview';

type MerchantApplication = {
  id: string;
  user_id: string;
  application_status: 'pending' | 'under_review' | 'approved' | 'rejected' | 'suspended';
  application_data: Record<string, unknown>;
  created_at: string;
  profile: { id: string; full_name: string | null; email: string | null; phone: string | null } | null;
};

export default function MerchantApplicationsScreen() {
  const { user, toast } = useApp();
  const [applications, setApplications] = useState<MerchantApplication[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [processingId, setProcessingId] = useState<string | null>(null);

  const loadApplications = useCallback(async () => {
    setError('');
    const { data, error: queryError } = await supabase
      .from('merchant_applications')
      .select('id,user_id,application_status,application_data,created_at')
      .in('application_status', ['pending', 'under_review'])
      .order('created_at', { ascending: false });
    if (queryError) {
      setApplications([]);
      setError(queryError.message);
      setLoading(false);
      return;
    }
    const rows = (data || []).filter((row) => {
      const documents = row.application_data?.identity_documents as { front_path?: unknown; back_path?: unknown } | undefined;
      return typeof documents?.front_path === 'string' && !!documents.front_path
        && typeof documents?.back_path === 'string' && !!documents.back_path;
    });
    const ids = rows.map((row) => row.user_id);
    const { data: profiles, error: profileError } = ids.length
      ? await supabase.from('profiles').select('id,full_name,email,phone').in('id', ids)
      : { data: [], error: null };
    if (profileError) setError(profileError.message);
    const map = new Map((profiles || []).map((profile) => [profile.id, profile]));
    setApplications(rows.map((row) => ({ ...row, profile: map.get(row.user_id) || null })) as MerchantApplication[]);
    setLoading(false);
  }, []);

  useEffect(() => {
    if (user?.role === 'admin') void loadApplications();
  }, [loadApplications, user?.role]);

  const decide = (application: MerchantApplication, status: 'approved' | 'rejected') => {
    const action = status === 'approved' ? 'Approve' : 'Reject';
    const name = application.profile?.full_name || application.profile?.email || 'this applicant';
    Alert.alert(action + ' merchant application?', action + ' ' + name + '?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: action,
        style: status === 'rejected' ? 'destructive' : 'default',
        onPress: async () => {
          setProcessingId(application.id);
          try {
            const { error: rpcError } = await supabase.rpc('review_application', {
              application_type: 'merchant',
              target_user: application.user_id,
              next_status: status,
              reason: status === 'rejected' ? 'Application not approved by an administrator.' : null,
            });
            if (rpcError) throw rpcError;
            setApplications((current) => current.filter((item) => item.id !== application.id));
            toast(status === 'approved' ? 'Merchant application approved.' : 'Merchant application rejected.');
            void loadApplications();
          } catch (decisionError) {
            Alert.alert('Decision failed', decisionError instanceof Error ? decisionError.message : 'Could not update the application.');
          } finally {
            setProcessingId(null);
          }
        },
      },
    ]);
  };

  return (
    <View style={styles.root}>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.content}>
        <View style={styles.heading}>
          <View style={{ flex: 1 }}>
            <Text style={styles.eyebrow}>PARTNER MANAGEMENT</Text>
            <Text style={styles.title}>Merchant applications</Text>
            <Text style={styles.subtitle}>Review business details before approving a merchant.</Text>
          </View>
          <View style={styles.headingIcon}><Icon name="bag" size={24} color={C.red} /></View>
        </View>
        <View style={styles.summary}>
          <View style={styles.summaryIcon}><Icon name="clock" size={19} color="#FFFFFF" /></View>
          <View style={{ flex: 1 }}><Text style={styles.summaryValue}>{applications.length}</Text><Text style={styles.summaryLabel}>Awaiting review</Text></View>
          <Pressable onPress={() => { setLoading(true); void loadApplications(); }} style={styles.refresh}><Icon name="arrow-right" size={15} color="#FFFFFF" /><Text style={styles.refreshText}>Refresh</Text></Pressable>
        </View>
        {loading ? <View style={styles.state}><ActivityIndicator size="large" color={C.red} /><Text style={styles.stateText}>Loading applications…</Text></View> : error ? (
          <View style={styles.state}><Icon name="info" size={24} color={C.red} /><Text style={styles.stateTitle}>Could not load applications</Text><Text style={styles.stateText}>{error}</Text><Pressable style={styles.retry} onPress={() => { setLoading(true); void loadApplications(); }}><Text style={styles.retryText}>Try again</Text></Pressable></View>
        ) : applications.length === 0 ? (
          <View style={styles.state}><Icon name="check-circle" size={29} color={C.green} /><Text style={styles.stateTitle}>No pending applications</Text><Text style={styles.stateText}>New merchant applications will appear here.</Text></View>
        ) : applications.map((item) => {
          const name = item.profile?.full_name || 'New merchant';
          const business = String(item.application_data.business_name || 'Business name not provided');
          const phone = item.profile?.phone || String(item.application_data.phone || 'No phone provided');
          const busy = processingId === item.id;
          return (
            <View key={item.id} style={styles.card}>
              <View style={styles.cardTop}>
                <View style={styles.avatar}><Text style={styles.avatarText}>{name.split(' ').map((part) => part[0]).join('').slice(0, 2).toUpperCase()}</Text></View>
                <View style={{ flex: 1, minWidth: 0 }}><Text style={styles.name}>{name}</Text><Text style={styles.email}>{item.profile?.email || 'Email not provided'}</Text></View>
                <View style={styles.pending}><View style={styles.pendingDot} /><Text style={styles.pendingText}>PENDING</Text></View>
              </View>
              <View style={styles.details}>
                <View style={{ flex: 1 }}><Text style={styles.label}>BUSINESS</Text><Text style={styles.value}>{business}</Text></View>
                <View style={{ flex: 1 }}><Text style={styles.label}>PHONE</Text><Text style={styles.value}>{phone}</Text></View>
              </View>
              <IdentityDocumentPreview applicationData={item.application_data} />
              <Text style={styles.date}>Submitted {new Date(item.created_at).toLocaleDateString()}</Text>
              <View style={styles.actions}>
                <Pressable disabled={busy} style={styles.reject} onPress={() => decide(item, 'rejected')}><Text style={styles.rejectText}>Reject</Text></Pressable>
                <Pressable disabled={busy} style={styles.approve} onPress={() => decide(item, 'approved')}>{busy ? <ActivityIndicator size="small" color="#FFFFFF" /> : <><Icon name="check" size={15} color="#FFFFFF" /><Text style={styles.approveText}>Approve</Text></>}</Pressable>
              </View>
            </View>
          );
        })}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#F5F6F8' },
  content: { padding: 18, paddingBottom: 112 },
  heading: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 17 },
  eyebrow: { color: C.red, fontSize: 9, fontWeight: '900', letterSpacing: 1.2, marginBottom: 7 },
  title: { color: '#20232B', fontSize: 25, fontWeight: '900' },
  subtitle: { color: '#818995', fontSize: 11, lineHeight: 17, marginTop: 5 },
  headingIcon: { width: 47, height: 47, borderRadius: 15, backgroundColor: '#FFF0EC', alignItems: 'center', justifyContent: 'center' },
  summary: { flexDirection: 'row', alignItems: 'center', gap: 11, backgroundColor: '#20232B', borderRadius: 18, padding: 14, marginBottom: 17 },
  summaryIcon: { width: 40, height: 40, borderRadius: 13, backgroundColor: C.red, alignItems: 'center', justifyContent: 'center' },
  summaryValue: { color: '#FFFFFF', fontSize: 21, fontWeight: '900' },
  summaryLabel: { color: 'rgba(255,255,255,0.65)', fontSize: 10, marginTop: 2 },
  refresh: { flexDirection: 'row', alignItems: 'center', gap: 5, backgroundColor: 'rgba(255,255,255,0.12)', borderRadius: 10, paddingHorizontal: 10, paddingVertical: 8 },
  refreshText: { color: '#FFFFFF', fontSize: 9, fontWeight: '900' },
  state: { alignItems: 'center', backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#E9ECF0', borderRadius: 18, padding: 24, marginTop: 6 },
  stateTitle: { color: '#242830', fontSize: 14, fontWeight: '900', marginTop: 10 },
  stateText: { color: '#858D98', fontSize: 11, lineHeight: 17, textAlign: 'center', marginTop: 6 },
  retry: { backgroundColor: C.red, borderRadius: 10, paddingHorizontal: 16, paddingVertical: 9, marginTop: 12 },
  retryText: { color: '#FFFFFF', fontSize: 10, fontWeight: '900' },
  card: { backgroundColor: '#FFFFFF', borderRadius: 18, borderWidth: 1, borderColor: '#E9ECF0', padding: 14, marginBottom: 11 },
  cardTop: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  avatar: { width: 42, height: 42, borderRadius: 14, backgroundColor: '#FFF0EC', alignItems: 'center', justifyContent: 'center' },
  avatarText: { color: C.red, fontSize: 13, fontWeight: '900' },
  name: { color: '#22252B', fontSize: 13, fontWeight: '900' },
  email: { color: '#89919C', fontSize: 9, marginTop: 3 },
  pending: { flexDirection: 'row', alignItems: 'center', gap: 5, borderRadius: 99, backgroundColor: '#FFF6E8', paddingHorizontal: 8, paddingVertical: 6 },
  pendingDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: '#D99125' },
  pendingText: { color: '#A66B15', fontSize: 8, fontWeight: '900' },
  details: { flexDirection: 'row', gap: 10, borderTopWidth: 1, borderBottomWidth: 1, borderColor: '#F0F1F3', paddingVertical: 12, marginTop: 13 },
  label: { color: '#A0A7B1', fontSize: 8, fontWeight: '900', letterSpacing: 0.6 },
  value: { color: '#454B55', fontSize: 10, fontWeight: '700', marginTop: 4 },
  date: { color: '#A0A7B1', fontSize: 9, marginTop: 10, marginBottom: 10 },
  actions: { flexDirection: 'row', gap: 8 },
  reject: { flex: 1, minHeight: 40, borderRadius: 11, borderWidth: 1, borderColor: '#F0C9C5', alignItems: 'center', justifyContent: 'center' },
  rejectText: { color: '#B82D23', fontSize: 11, fontWeight: '900' },
  approve: { flex: 1, minHeight: 40, borderRadius: 11, backgroundColor: C.red, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 },
  approveText: { color: '#FFFFFF', fontSize: 11, fontWeight: '900' },
});