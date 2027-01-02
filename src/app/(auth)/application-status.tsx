import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, AppState, ScrollView, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useApp } from '../../store/AppContext';
import { supabase } from '../../lib/supabase';
import { C } from '../../theme';
import { Header } from '../../components/Header';
import { Icon } from '../../components/Icon';
import { IdentityDocumentUpload } from '../../components/IdentityDocumentUpload';

type ApplicationStatus = 'incomplete' | 'pending' | 'under_review' | 'approved' | 'rejected' | 'suspended';

export default function ApplicationStatusScreen() {
  const { user, language } = useApp();
  const insets = useSafeAreaInsets();
  const [status, setStatus] = useState<ApplicationStatus>(user?.applicationStatus || 'incomplete');
  const [reason, setReason] = useState('');
  const [checking, setChecking] = useState(false);
  const [loadError, setLoadError] = useState('');
  const authRefreshRequested = useRef(false);

  const fetchStatus = useCallback(async (refreshAuth = false) => {
    if (!user?.id || (user.role !== 'dasher' && user.role !== 'merchant')) return;
    setChecking(true);
    setLoadError('');
    try {
      const table = user.role === 'merchant' ? 'merchant_applications' : 'dasher_applications';
      const { data, error } = await supabase.from(table).select('application_status,rejection_reason,application_data').eq('user_id', user.id).maybeSingle();
      if (error) throw error;
      const documents = (data?.application_data as Record<string, unknown> | undefined)?.identity_documents as { front_path?: unknown; back_path?: unknown } | undefined;
      const documentsComplete = typeof documents?.front_path === 'string' && !!documents.front_path
        && typeof documents?.back_path === 'string' && !!documents.back_path;
      const savedStatus = data?.application_status as ApplicationStatus | null;
      const submittedStatus = savedStatus === 'pending' || savedStatus === 'under_review'
        || savedStatus === 'approved' || savedStatus === 'rejected' || savedStatus === 'suspended';
      // A submitted review status is authoritative: never ask for ID uploads again
      // while the application is pending or already being reviewed.
      const nextStatus = (submittedStatus ? savedStatus : !documentsComplete ? 'incomplete' : savedStatus || 'pending') as ApplicationStatus;
      setStatus(nextStatus);
      setReason(data?.rejection_reason || '');
      if (nextStatus === 'approved' && refreshAuth && !authRefreshRequested.current) {
        authRefreshRequested.current = true;
        const { error: refreshError } = await supabase.auth.refreshSession();
        if (refreshError) authRefreshRequested.current = false;
      }
    } catch (error) {
      setLoadError(error instanceof Error ? error.message : 'Unable to check your application status.');
    } finally {
      setChecking(false);
    }
  }, [user?.id, user?.role]);

  useEffect(() => {
    void fetchStatus(true);
    const timer = setInterval(() => {
      if (AppState.currentState === 'active') void fetchStatus(true);
    }, 10000);
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') void fetchStatus(true);
    });
    return () => {
      clearInterval(timer);
      subscription.remove();
    };
  }, [fetchStatus]);

  useEffect(() => {
    if (user?.applicationStatus !== 'approved') return;
    if (user.role === 'merchant') router.replace('/(merchant)/dashboard' as any);
    else if (user.role === 'dasher') router.replace('/(dasher)/dashboard' as any);
  }, [user?.applicationStatus, user?.role]);

  const getStatusText = () => {
    switch (status) {
      case 'approved': return user?.applicationStatus === 'approved' ? 'Application approved' : 'Approval received';
      case 'rejected': return 'Application not approved';
      case 'under_review': return 'Under review';
      case 'suspended': return 'Application suspended';
      case 'incomplete': return 'Identity documents required';
      default: return 'Application pending';
    }
  };

  const getStatusMessage = () => {
    if (status === 'approved' && user?.applicationStatus !== 'approved') return 'Your approval is confirmed. We are updating your account access now. This should only take a moment.';
    switch (status) {
      case 'approved': return 'Your application has been approved. Your partner workspace is ready.';
      case 'rejected': return reason || 'Your application was not approved at this time. Please check your submitted information.';
      case 'under_review': return 'Your application is being reviewed by our team.';
      case 'suspended': return 'Your application has been suspended. Contact support if you need help.';
      case 'incomplete': return 'Your account exists, but your partner application has not been submitted. Upload the front and back of your national ID or passport below. It will enter the review queue only after both images are uploaded.';
      default: return 'Your application is waiting for review. This page checks for updates automatically.';
    }
  };

  return (
    <View style={styles.root}>
      <Header />
      <ScrollView contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 92 }]} showsVerticalScrollIndicator={false}>
        <View style={styles.card}>
          <View style={[styles.icon, status === 'approved' && styles.iconApproved, status === 'rejected' && styles.iconRejected]}>
            {status === 'approved' ? <Icon name="check-circle" size={42} color={C.green} /> : status === 'rejected' ? <Icon name="close" size={42} color={C.danger} /> : status === 'under_review' ? <Icon name="clock" size={42} color={C.yellow} /> : <Icon name="shield" size={42} color={C.yellow} />}
          </View>
          <Text style={styles.eyebrow}>DHAQSO PARTNER APPLICATION</Text>
          <Text style={styles.title}>{getStatusText()}</Text>
          <Text style={styles.message}>{getStatusMessage()}</Text>
          {checking ? <View style={styles.checking}><ActivityIndicator size="small" color={C.red} /><Text style={styles.checkingText}>Checking for updates…</Text></View> : null}
          {loadError ? <Text style={styles.error}>{loadError}</Text> : null}
          <View style={styles.divider} />
          <Text style={styles.help}>{status === 'incomplete' ? 'Your application will not be sent for review until both identity images are saved.' : status === 'pending' && language === 'so' ? 'Codsigaaga waa la helay. Waxaan si toos ah u hubinaynaa wixii isbeddel ah.' : 'You do not need to restart the app. Approval updates automatically.'}</Text>
          <Text style={styles.support}>Need help? support@somalidash.com</Text>
        </View>
        {user?.id && (user.role === 'dasher' || user.role === 'merchant')
          && (status === 'incomplete' || status === 'rejected') ? (
          <IdentityDocumentUpload userId={user.id} role={user.role} onSubmitted={() => fetchStatus(true)} />
        ) : null}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#F5F6F8' },
  content: { flexGrow: 1, justifyContent: 'center', padding: 18 },
  card: { backgroundColor: '#FFFFFF', borderRadius: 24, padding: 24, borderWidth: 1, borderColor: '#E8EBEF', alignItems: 'center' },
  icon: { width: 88, height: 88, borderRadius: 28, backgroundColor: '#FFF5E3', alignItems: 'center', justifyContent: 'center', marginBottom: 17 },
  iconApproved: { backgroundColor: '#EAF7EF' },
  iconRejected: { backgroundColor: '#FFF0EC' },
  eyebrow: { color: C.red, fontSize: 9, fontWeight: '900', letterSpacing: 1.2 },
  title: { color: '#20232B', fontSize: 23, fontWeight: '900', textAlign: 'center', marginTop: 9 },
  message: { color: '#77818D', fontSize: 13, lineHeight: 20, textAlign: 'center', marginTop: 9 },
  checking: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 17 },
  checkingText: { color: '#737D89', fontSize: 11, fontWeight: '700' },
  error: { color: C.danger, fontSize: 10, textAlign: 'center', marginTop: 12 },
  divider: { height: 1, backgroundColor: '#EEF0F3', alignSelf: 'stretch', marginTop: 20, marginBottom: 15 },
  help: { color: '#69737F', fontSize: 11, lineHeight: 17, textAlign: 'center' },
  support: { color: '#9AA2AC', fontSize: 10, marginTop: 12 },
});