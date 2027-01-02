import React, { useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, TextInput, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { Button } from '../../components/Button';
import { useApp } from '../../store/AppContext';
import { supabase } from '../../lib/supabase';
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
  const [actualApplicationStatus, setActualApplicationStatus] = useState<'pending' | 'under_review' | 'approved' | 'rejected' | 'suspended' | null>(null);
  const [finished, setFinished] = useState(false);
  const [needsUsername, setNeedsUsername] = useState(false);
  const [username, setUsername] = useState('');
  const [savingUsername, setSavingUsername] = useState(false);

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
          .select('role,username')
          .eq('id', data.user.id)
          .maybeSingle();
        if (profileError) throw profileError;
        const role = profile?.role as Role | undefined;
        if (!role) throw new Error('Your account profile could not be loaded. Contact support if this continues.');
        if ((requestedRole === 'merchant' || requestedRole === 'dasher') && role !== requestedRole) {
          throw new Error('Your selected partner role was not saved. Please retry sign-in or contact support.');
        }
        let applicationStatus: 'pending' | 'under_review' | 'approved' | 'rejected' | 'suspended' | null = null;
        if (role === 'merchant' || role === 'dasher') {
          const table = role === 'merchant' ? 'merchant_applications' : 'dasher_applications';
          const { data: application, error: applicationError } = await supabase
            .from(table).select('application_status').eq('user_id', data.user.id).maybeSingle();
          if (applicationError) throw applicationError;
          applicationStatus = application?.application_status || null;
        }
        await supabase.auth.refreshSession();
        if (!active) return;
        setActualRole(role);
        setActualApplicationStatus(applicationStatus);
        if (!profile?.username) {
          setNeedsUsername(true);
          setMessage('Choose a unique username to finish setting up your account.');
          return;
        }
        setFinished(true);
        setMessage('Signed in. Loading your Dhaqso workspace…');
      } catch (cause) {
        if (!active) return;
        setError(cause instanceof Error ? cause.message : 'Secure sign-in could not be completed.');
      }
    };
    void complete();
    return () => { active = false; };
  }, [params.code, params.role, params.error, params.error_description]);

  const saveUsername = async () => {
    const normalized = username.trim().toLowerCase();
    if (!/^[a-z0-9][a-z0-9._]{1,22}[a-z0-9]$/.test(normalized)) {
      setError('Username must be 3–24 characters, start and end with a letter or number, and use only letters, numbers, dots or underscores.');
      return;
    }
    setSavingUsername(true);
    setError('');
    try {
      const { data: authData, error: authError } = await supabase.auth.getUser();
      if (authError || !authData.user) throw authError || new Error('Your sign-in session is unavailable. Sign in again.');
      const { error: saveError } = await supabase
        .from('profiles')
        .update({ username: normalized })
        .eq('id', authData.user.id)
        .select('id')
        .single();
      if (saveError) {
        setError(saveError.code === '23505' ? 'That username is already taken. Choose another.' : saveError.message);
        return;
      }
      setNeedsUsername(false);
      setFinished(true);
      setMessage('Username saved. Loading your Dhaqso workspace…');
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not save your username.');
    } finally {
      setSavingUsername(false);
    }
  };

  useEffect(() => {
    if (!finished || !actualRole) return;
    if (actualRole === 'admin') { router.replace('/(admin)/overview' as any); return; }
    if (actualRole === 'customer') { router.replace('/(customer)' as any); return; }
    if (actualApplicationStatus === 'approved') {
      router.replace((actualRole === 'merchant' ? '/(merchant)/dashboard' : '/(dasher)/dashboard') as any);
    } else {
      router.replace('/(auth)/application-status' as any);
    }
  }, [actualApplicationStatus, actualRole, finished]);

  return (
    <View style={styles.root}>
      {needsUsername ? (
        <View style={styles.card}>
          <Text style={styles.title}>Choose your username</Text>
          <Text style={styles.message}>Usernames are unique and case-insensitive. For example, Abdi and abdi are the same username.</Text>
          <TextInput value={username} onChangeText={setUsername} autoCapitalize="none" autoCorrect={false} placeholder="username" style={styles.input} />
          {error ? <Text style={styles.message}>{error}</Text> : null}
          <Button label={savingUsername ? 'Saving…' : 'Continue'} onPress={() => void saveUsername()} disabled={savingUsername} full />
        </View>
      ) : error ? (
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
  input: { width: '100%', height: 50, borderWidth: 1, borderColor: '#E8EBEF', borderRadius: 12, paddingHorizontal: 14, color: C.ink },
});
