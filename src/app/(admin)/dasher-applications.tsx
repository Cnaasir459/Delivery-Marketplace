import React, { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { supabase } from '../../lib/supabase';
import { C } from '../../theme';
import { useApp } from '../../store/AppContext';
import { Icon } from '../../components/Icon';
import { IdentityDocumentPreview } from '../../components/IdentityDocumentPreview';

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
  const [loadError, setLoadError] = useState<string | null>(null);
  const [processingId, setProcessingId] = useState<string | null>(null);

  const loadApplications = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    const { data, error } = await supabase
      .from('dasher_applications')
      .select('id,user_id,application_status,application_data,created_at')
      .in('application_status', ['pending', 'under_review'])
      .order('created_at', { ascending: false });
    if (error) {
      setApplications([]);
      setLoadError(error.message);
      setLoading(false);
      return;
    }
    const rows = ((data || []) as Array<Omit<DasherApplication, 'profiles'>>).filter((row) => {
      const documents = row.application_data?.identity_documents as { front_path?: unknown; back_path?: unknown } | undefined;
      return typeof documents?.front_path === 'string' && !!documents.front_path
        && typeof documents?.back_path === 'string' && !!documents.back_path;
    });
    const userIds = rows.map((row) => row.user_id);
    const { data: profiles, error: profileError } = userIds.length
      ? await supabase.from('profiles').select('id,full_name,email,phone').in('id', userIds)
      : { data: [], error: null };
    if (profileError) setLoadError(profileError.message);
    const profilesById = new Map((profiles || []).map((profile) => [profile.id, profile]));
    setApplications(rows.map((row) => ({ ...row, profiles: profilesById.get(row.user_id) || null })) as DasherApplication[]);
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

  return (
    <View style={styles.root}>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.content}>
        <View style={styles.heading}>
          <View style={styles.headingCopy}>
            <Text style={styles.eyebrow}>PARTNER MANAGEMENT</Text>
            <Text style={styles.title}>Dasher applications</Text>
            <Text style={styles.subtitle}>Review each applicant before they can start delivering.</Text>
          </View>
          <View style={styles.headingIcon}><Icon name="scooter" size={25} color={C.red} /></View>
        </View>

        <View style={styles.summaryCard}>
          <View style={styles.summaryIcon}><Icon name="clock" size={20} color="#FFFFFF" /></View>
          <View style={styles.summaryCopy}>
            <Text style={styles.summaryValue}>{applications.length}</Text>
            <Text style={styles.summaryLabel}>Awaiting your review</Text>
          </View>
          <Pressable style={styles.refreshButton} onPress={() => void loadApplications()} accessibilityRole="button" accessibilityLabel="Refresh applications">
            <><Icon name="arrow-right" size={17} color="#FFFFFF" /><Text style={styles.refreshLabel}>Refresh</Text></>
          </Pressable>
        </View>

        <View style={styles.listHeading}>
          <Text style={styles.listTitle}>Review queue</Text>
          <Text style={styles.listMeta}>{applications.length} {applications.length === 1 ? 'applicant' : 'applicants'}</Text>
        </View>

        {loading ? (
          <View style={styles.stateCard}><ActivityIndicator size="large" color={C.red} /><Text style={styles.stateText}>Loading applications…</Text></View>
        ) : loadError ? (
          <View style={styles.stateCard}>
            <View style={styles.stateIcon}><Icon name="info" size={22} color={C.red} /></View>
            <Text style={styles.stateTitle}>Could not load applications</Text>
            <Text style={styles.stateText}>{loadError}</Text>
            <Pressable style={styles.retryButton} onPress={() => void loadApplications()}><Text style={styles.retryText}>Try again</Text></Pressable>
          </View>
        ) : applications.length === 0 ? (
          <View style={styles.stateCard}>
            <View style={styles.emptyIcon}><Icon name="check-circle" size={28} color="#25865B" /></View>
            <Text style={styles.stateTitle}>You’re all caught up</Text>
            <Text style={styles.stateText}>There are no pending dasher applications right now.</Text>
          </View>
        ) : applications.map((application) => {
          const applicantName = application.profiles?.full_name || 'New applicant';
          const initials = applicantName.split(' ').map((part) => part[0]).join('').slice(0, 2).toUpperCase();
          const vehicle = String(application.application_data.vehicle_type || 'Not provided');
          const phone = application.profiles?.phone || String(application.application_data.phone || 'No phone provided');
          const busy = processingId === application.id;
          return (
            <View key={application.id} style={styles.appCard}>
              <View style={styles.appTop}>
                <View style={styles.avatar}><Text style={styles.avatarText}>{initials}</Text></View>
                <View style={styles.applicantCopy}>
                  <Text style={styles.applicantName}>{applicantName}</Text>
                  <Text style={styles.applicantEmail}>{application.profiles?.email || 'Email not provided'}</Text>
                </View>
                <View style={styles.pendingBadge}><View style={styles.pendingDot} /><Text style={styles.pendingText}>PENDING</Text></View>
              </View>
              <View style={styles.detailsGrid}>
                <View style={styles.detailItem}><Icon name="phone" size={15} color="#7D8794" /><View style={styles.detailCopy}><Text style={styles.detailLabel}>PHONE</Text><Text style={styles.detailValue}>{phone}</Text></View></View>
                <View style={styles.detailItem}><Icon name="scooter" size={15} color="#7D8794" /><View style={styles.detailCopy}><Text style={styles.detailLabel}>VEHICLE</Text><Text style={styles.detailValue}>{vehicle}</Text></View></View>
              </View>
              <IdentityDocumentPreview applicationData={application.application_data} />
              <View style={styles.cardFooter}>
                <Text style={styles.submitted}>Submitted {new Date(application.created_at).toLocaleDateString()}</Text>
                <View style={styles.actions}>
                  <Pressable style={[styles.actionButton, styles.rejectButton]} disabled={busy} onPress={() => decide(application, 'rejected')}>
                    <Text style={styles.rejectText}>Reject</Text>
                  </Pressable>
                  <Pressable style={[styles.actionButton, styles.approveButton, busy && styles.disabledButton]} disabled={busy} onPress={() => decide(application, 'approved')}>
                    {busy ? <ActivityIndicator size="small" color="#FFFFFF" /> : <><Icon name="check" size={15} color="#FFFFFF" /><Text style={styles.approveText}>Approve</Text></>}
                  </Pressable>
                </View>
              </View>
            </View>
          );
        })}
        <Text style={styles.footer}>Applicant information is private. Review only for partner verification.</Text>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#F6F7F9' },
  content: { padding: 18, paddingBottom: 112 },
  heading: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 18 },
  headingCopy: { flex: 1, paddingRight: 12 },
  eyebrow: { color: C.red, fontSize: 10, fontWeight: '900', letterSpacing: 1.3, marginBottom: 7 },
  title: { color: '#1D2026', fontSize: 25, fontWeight: '900' },
  subtitle: { color: '#818995', fontSize: 12, lineHeight: 18, marginTop: 6 },
  headingIcon: { width: 48, height: 48, borderRadius: 16, backgroundColor: '#FFF0EC', alignItems: 'center', justifyContent: 'center' },
  summaryCard: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#242730', borderRadius: 19, padding: 16, marginBottom: 23 },
  summaryIcon: { width: 40, height: 40, borderRadius: 13, backgroundColor: C.red, alignItems: 'center', justifyContent: 'center' },
  summaryCopy: { flex: 1, marginLeft: 12 },
  summaryValue: { color: '#FFFFFF', fontSize: 22, fontWeight: '900' },
  summaryLabel: { color: 'rgba(255,255,255,0.68)', fontSize: 11, marginTop: 2 },
  refreshButton: { minWidth: 76, height: 38, borderRadius: 12, backgroundColor: 'rgba(255,255,255,0.12)', alignItems: 'center', justifyContent: 'center', flexDirection: 'row', gap: 5, paddingHorizontal: 9 },
  refreshLabel: { color: '#FFFFFF', fontSize: 10, fontWeight: '800' },
  listHeading: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 11 },
  listTitle: { color: '#242730', fontSize: 17, fontWeight: '900' },
  listMeta: { color: '#8A929D', fontSize: 11, fontWeight: '700' },
  appCard: { backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#E9ECF0', borderRadius: 19, padding: 15, marginBottom: 12 },
  appTop: { flexDirection: 'row', alignItems: 'center' },
  avatar: { width: 43, height: 43, borderRadius: 15, backgroundColor: '#F1ECFF', alignItems: 'center', justifyContent: 'center' },
  avatarText: { color: '#6542B5', fontSize: 14, fontWeight: '900' },
  applicantCopy: { flex: 1, marginLeft: 10, minWidth: 0 },
  applicantName: { color: '#22252B', fontSize: 14, fontWeight: '900' },
  applicantEmail: { color: '#89919C', fontSize: 10, marginTop: 3 },
  pendingBadge: { flexDirection: 'row', alignItems: 'center', gap: 5, borderRadius: 99, paddingHorizontal: 8, paddingVertical: 6, backgroundColor: '#FFF6E8' },
  pendingDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: '#D99125' },
  pendingText: { color: '#A66B15', fontSize: 8, fontWeight: '900', letterSpacing: 0.4 },
  detailsGrid: { flexDirection: 'row', gap: 10, marginTop: 15, paddingVertical: 13, borderTopWidth: 1, borderBottomWidth: 1, borderColor: '#F0F1F3' },
  detailItem: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 7, minWidth: 0 },
  detailCopy: { flex: 1, minWidth: 0 },
  detailLabel: { color: '#A0A7B1', fontSize: 8, fontWeight: '900', letterSpacing: 0.7 },
  detailValue: { color: '#454B55', fontSize: 10, fontWeight: '700', marginTop: 3 },
  cardFooter: { marginTop: 12 },
  submitted: { color: '#A0A7B1', fontSize: 10, marginBottom: 11 },
  actions: { flexDirection: 'row', gap: 9 },
  actionButton: { flex: 1, minHeight: 42, borderRadius: 12, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 },
  rejectButton: { backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#F0C9C5' },
  approveButton: { backgroundColor: C.red },
  disabledButton: { opacity: 0.65 },
  rejectText: { color: '#B82D23', fontWeight: '900', fontSize: 12 },
  approveText: { color: '#FFFFFF', fontWeight: '900', fontSize: 12 },
  stateCard: { backgroundColor: '#FFFFFF', borderRadius: 18, borderWidth: 1, borderColor: '#ECEEF2', padding: 25, alignItems: 'center', marginTop: 8 },
  stateIcon: { width: 48, height: 48, borderRadius: 16, backgroundColor: '#FFF0EC', alignItems: 'center', justifyContent: 'center', marginBottom: 12 },
  emptyIcon: { width: 54, height: 54, borderRadius: 18, backgroundColor: '#EAF7EF', alignItems: 'center', justifyContent: 'center', marginBottom: 12 },
  stateTitle: { color: '#242730', fontSize: 15, fontWeight: '900', marginTop: 12, textAlign: 'center' },
  stateText: { color: '#858D98', fontSize: 11, lineHeight: 17, textAlign: 'center', marginTop: 7 },
  retryButton: { backgroundColor: C.red, paddingHorizontal: 18, paddingVertical: 10, borderRadius: 10, marginTop: 15 },
  retryText: { color: '#FFFFFF', fontSize: 11, fontWeight: '900' },
  footer: { color: '#A0A6AF', fontSize: 9, lineHeight: 14, textAlign: 'center', marginTop: 16 },
});
