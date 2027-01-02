import React, { useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { Button } from '../../components/Button';
import { useApp } from '../../store/AppContext';
import { supabase } from '../../lib/supabase';
import { roleDestination } from '../../lib/role-routing';
import { C } from '../../theme';

type Role = 'customer' | 'dasher' | 'merchant' | 'admin';

function first(value: string | string[] | undefined): string {
  return Array.isArray(value) ? value[0] || '' : value || '';
}

export default function OAuthCallbackScreen() {
  const params = useLocalSearchParams<{ code?: string | string[]; role?: string | string[]; error?: string | string[]; error_description?: string | string[] }>();
  const { user } = useApp();
  const [message, setMessage] = useState('Completing secure sign-in…');
  const [error, setError] = useState('');
  const [actualRole, setActualRole] = useState<Role | null>(null);
  const [finished, setFinished] = useState(false);

  useEffect(() => {
    let active = true;
    const complete = async () => {
      try {
        const providerError = first(params.error_description) || first(params.error);
        if (providerError) throw new Error(providerError);
        const code = first(params.code);
        if (!code) throw new Error('The sign-in callback did not include an authorization code. Please try again.');

        const { data, error: exchangeError } = await supabase.auth.exchangeCodeForSession(code);
        if (exchangeError) throw exchangeError;
        if (!data.user) throw new Error('The provider did not return an authenticated user.');

        const requestedRole = first(params.role);
        if (requestedRole === 'dasher' || requestedRole === 'merchant') {
          setMessage('Setting up your partner application…');
          const { error: roleError } = await supabase.rpc('start_partner_application', {
            requested_role: requestedRole,
          });
          if (roleError) throw roleError;
        }

        const { data: profile, error: profileError } = await supabase
          .from('profiles')
          .select('role')
          .eq('id', data.user.id)
          .maybeSingle();
        if (profileError) throw profileError;
        const role = profile?.role as Role | undefined;
        if (!role) throw new Error('Your account profile could not be loaded. Contact support if this continues.');
        await supabase.auth.refreshSession();
        if (!active) return;
        setActualRole(role);
        setFinished(true);
        setMessage('Signed in. Loading your SomaliDash workspace…');
      } catch (cause) {
        if (!active) return;
        setError(cause instanceof Error ? cause.message : 'Secure sign-in could not be completed.');
      }
    };
    void complete();
    return () => { active = false; };
  }, [params.code, params.role, params.error, params.error_description]);

  useEffect(() => {
    if (!finished || !actualRole || !user || user.role !== actualRole) return;
    router.replace(roleDestination(user) as any);
  }, [actualRole, finished, user]);

  return (
    <View style={styles.root}>
      {error ? (
        <View style={styles.card}>
          <Text style={styles.title}>Sign-in could not be completed</Text>
          <Text style={styles.message}>{error}</Text>
          <Button label="Return to sign in" onPress={() => router.replace('/(auth)/account')} full />
        </View>
      ) : (
        <View style={styles.card}>
          <ActivityIndicator size="large" color={C.red} />
          <Text style={styles.title}>Secure sign-in</Text>
          <Text style={styles.message}>{message}</Text>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 22, backgroundColor: '#F4F6F8' },
  card: { width: '100%', maxWidth: 420, alignItems: 'center', padding: 25, borderRadius: 22, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#E8EBEF', gap: 14 },
  title: { color: C.ink, fontSize: 20, fontWeight: '900', textAlign: 'center' },
  message: { color: C.muted, fontSize: 13, lineHeight: 20, textAlign: 'center', marginBottom: 8 },
});
