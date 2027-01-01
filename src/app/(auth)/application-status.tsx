/**
 * APPLICATION STATUS SCREEN
 *
 * Shows the current status of merchant/dasher applications
 * for users who have applied for non-customer roles.
 */
import React, { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useApp } from '../../store/AppContext';
import { supabase } from '../../lib/supabase';
import { C } from '../../theme';
import { Header } from '../../components/Header';
import { Icon } from '../../components/Icon';

export default function ApplicationStatusScreen() {
  const { user, language } = useApp();
  const insets = useSafeAreaInsets();
  const [status, setStatus] = useState<'pending' | 'under_review' | 'approved' | 'rejected' | 'suspended'>('pending');
  const [reason, setReason] = useState('');

  useEffect(() => {
    if (!user?.id) return;

    let cancelled = false;
    const fetchStatus = async () => {
      if (user.role === 'merchant') {
        const { data } = await supabase
          .from('merchant_applications')
          .select('application_status, rejection_reason')
          .eq('user_id', user.id)
          .maybeSingle();
        if (cancelled) return;
        setStatus(data?.application_status as any || 'pending');
        setReason(data?.rejection_reason || '');
      } else if (user.role === 'dasher') {
        const { data } = await supabase
          .from('dasher_applications')
          .select('application_status, rejection_reason')
          .eq('user_id', user.id)
          .maybeSingle();
        if (cancelled) return;
        setStatus(data?.application_status as any || 'pending');
        setReason(data?.rejection_reason || '');
      }
    };
    void fetchStatus();
    return () => {
      cancelled = true;
    };
  }, [user?.id, user?.role]);

  // Route approved applicants to real dashboard files; group roots have no index route.
  useEffect(() => {
    if (status !== 'approved') return;
    if (user?.role === 'merchant') router.replace('/(merchant)/dashboard' as any);
    else if (user?.role === 'dasher') router.replace('/(dasher)/dashboard' as any);
  }, [status, user?.role]);

  const getStatusText = () => {
    switch (status) {
      case 'approved':
        return 'Application Approved!';
      case 'rejected':
        return 'Application Not Approved';
      case 'under_review':
        return 'Under Review';
      case 'suspended':
        return 'Application Suspended';
      default:
        return 'Application Pending';
    }
  };

  const getStatusMessage = () => {
    switch (status) {
      case 'approved':
        return 'Your application has been approved. You now have access to your ' +
               (user?.role === 'merchant' ? 'merchant' : 'dasher') + ' dashboard.';
      case 'rejected':
        return reason || 'Your application was not approved at this time. Please check your documents are valid.';
      case 'under_review':
        return 'Your application is being reviewed by our team. This typically takes 1-3 business days.';
      case 'suspended':
        return 'Your application has been suspended due to policy violations.';
      default:
        return 'Your application is pending review. We will notify you via email once a decision is made.';
    }
  };

  return (
    <View style={styles.root}>
      <Header />
      <ScrollView
        contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 92 }]}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.card}>
          <View style={styles.icon}>
            {status === 'approved' ? (
              <Icon name="check" size={48} color={C.green} />
            ) : status === 'rejected' ? (
              <Icon name="close" size={48} color={C.danger} />
            ) : status === 'under_review' ? (
              <Icon name="clock" size={48} color={C.yellow} />
            ) : (
              <Icon name="shield" size={48} color={C.yellow} />
            )}
          </View>

          <Text style={styles.title}>{getStatusText()}</Text>
          <Text style={styles.message}>{getStatusMessage()}</Text>
          <Text style={styles.help}>
            {status === 'pending' && language === 'so'
              ? 'Waa inka xii fikir doonto inka fikirkaaga ' + (user?.role === 'merchant' ? 'Walaal' : 'Waaliba') + ' u keydhaa.'
              : 'Need help? Contact support@somalidash.com'}
          </Text>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: C.bgSofter },
  content: { flexGrow: 1, justifyContent: 'center', padding: 20 },
  card: {
    backgroundColor: C.white,
    borderRadius: 24,
    padding: 24,
    borderWidth: 1,
    borderColor: C.line,
    alignItems: 'center',
  },
  icon: {
    width: 96,
    height: 96,
    borderRadius: 48,
    backgroundColor: C.bgSoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 20,
  },
  title: { fontSize: 22, fontWeight: '900', color: C.ink, textAlign: 'center', marginBottom: 12 },
  message: { fontSize: 14, color: C.muted, textAlign: 'center', lineHeight: 20, marginBottom: 16 },
  help: { fontSize: 12, color: C.muted, textAlign: 'center', fontStyle: 'italic' },
});
