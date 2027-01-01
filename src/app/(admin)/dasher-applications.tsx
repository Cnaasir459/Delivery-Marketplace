import React, { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { supabase } from '../../lib/supabase';
import { C } from '../../theme';
import { useApp } from '../../store/AppContext';

type DasherApplication = {
  id: string;
  user_id: string;
  application_status: 'pending' | 'under_review' | 'approved' | 'rejected' | 'suspended';
  application_data: Record<string, unknown>;
  created_at: string;
  profiles: { id: string; full_name: string | null; email: string | null; phone: string | null } | null;
};

export default function DasherApplicationsScreen() {
  const { user } = useApp();
  const [applications, setApplications] = useState<DasherApplication[]>([]);
  const [loading, setLoading] = useState(true);
  const [processingId, setProcessingId] = useState<string | null>(null);

  const loadApplications = useCallback(async () => {
    setLoading(true);
    const { data, error } = await supabase
      .from('dasher_applications')
      .select('id,user_id,application_status,application_data,created_at')
      .in('application_status', ['pending', 'under_review'])
      .order('created_at', { ascending: false });
    if (error) {
      setApplications([]);
      setLoading(false);
      return;
    }
    const rows = (data || []) as Array<Omit<DasherApplication, 'profiles'>>;
    const userIds = rows.map((row) => row.user_id);
    const { data: profiles } = userIds.length
      ? await supabase.from('profiles').select('id,full_name,email,phone').in('id', userIds)
      : { data: [] };
    const profilesById = new Map((profiles || []).map((profile) => [profile.id, profile]));
    setApplications(rows.map((row) => ({
      ...row,
      profiles: profilesById.get(row.user_id) || null,
    })) as DasherApplication[]);
    setLoading(false);
  }, []);

  useEffect(() => {
    if (user?.role === 'admin') void loadApplications();
  }, [loadApplications, user?.role]);

  const decide = (application: DasherApplication, status: 'approved' | 'rejected') => {
    const action = status === 'approved' ? 'Approve' : 'Reject';
    Alert.alert(
      `${action} application?`,
      `${action} ${application.profiles?.full_name || application.profiles?.email || 'this applicant'}?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: action,
          style: status === 'rejected' ? 'destructive' : 'default',
          onPress: async () => {
            setProcessingId(application.id);
            const { error } = await supabase.rpc('review_application', {
              application_type: 'dasher',
              target_user: application.user_id,
              next_status: status,
              reason: status === 'rejected' ? 'Application not approved by an administrator.' : null,
            });
            setProcessingId(null);
            if (error) {
              Alert.alert('Decision failed', error.message);
              return;
            }
            await loadApplications();
          },
        },
      ]
    );
  };

  if (loading) return <View style={styles.center}><ActivityIndicator size="large" color={C.red} /></View>;

  return (
    <ScrollView style={styles.root} contentContainerStyle={styles.content}>
      <Text style={styles.title}>Dasher Applications</Text>
      <Text style={styles.subtitle}>Pending and under-review applicants</Text>
      {applications.length === 0 ? <Text style={styles.empty}>No pending Dasher applications.</Text> : applications.map((application) => (
        <View key={application.id} style={styles.card}>
          <Text style={styles.name}>{String(application.application_data.business_name || application.profiles?.full_name || application.profiles?.email || 'Applicant')}</Text>
          <Text style={styles.detail}>{application.profiles?.email || 'No email'}</Text>
          <Text style={styles.detail}>{application.profiles?.phone || String(application.application_data.phone || 'No phone')}</Text>
          <Text style={styles.detail}>Vehicle: {String(application.application_data.vehicle_type || 'Not provided')}</Text>
          <Text style={styles.date}>Submitted {new Date(application.created_at).toLocaleString()}</Text>
          <View style={styles.actions}>
            <Pressable
              style={[styles.button, styles.reject]}
              disabled={processingId === application.id}
              onPress={() => decide(application, 'rejected')}
            >
              <Text style={styles.rejectText}>Reject</Text>
            </Pressable>
            <Pressable
              style={[styles.button, styles.approve]}
              disabled={processingId === application.id}
              onPress={() => decide(application, 'approved')}
            >
              <Text style={styles.approveText}>{processingId === application.id ? 'Saving...' : 'Approve'}</Text>
            </Pressable>
          </View>
        </View>
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: C.bgSofter },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  content: { padding: 16, paddingBottom: 92 },
  title: { color: C.ink, fontSize: 26, fontWeight: '900' },
  subtitle: { color: C.muted, marginTop: 6, marginBottom: 18 },
  empty: { color: C.muted, textAlign: 'center', padding: 32 },
  card: { backgroundColor: C.white, borderWidth: 1, borderColor: C.line, borderRadius: 18, padding: 16, marginBottom: 12 },
  name: { color: C.ink, fontSize: 18, fontWeight: '900' },
  detail: { color: C.muted, marginTop: 5 },
  date: { color: C.muted, fontSize: 12, marginTop: 10 },
  actions: { flexDirection: 'row', gap: 10, marginTop: 16 },
  button: { flex: 1, alignItems: 'center', borderRadius: 12, paddingVertical: 12, borderWidth: 1 },
  reject: { borderColor: C.danger, backgroundColor: C.white },
  approve: { borderColor: C.green, backgroundColor: C.green },
  rejectText: { color: C.danger, fontWeight: '800' },
  approveText: { color: C.white, fontWeight: '800' },
});
