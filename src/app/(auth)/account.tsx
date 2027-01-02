/**
 * Dhaqso authentication entry.
 * Email/password remains available; Apple and Google use Supabase PKCE OAuth
 * and return through the mobile://auth/callback deep link.
 */
import React, { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Animated,
  Easing,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { router } from 'expo-router';
import * as ExpoLinking from 'expo-linking';
import * as WebBrowser from 'expo-web-browser';

WebBrowser.maybeCompleteAuthSession();
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button } from '../../components/Button';
import { BrandMark } from '../../components/Brand';
import { useApp } from '../../store/AppContext';
import { supabase } from '../../lib/supabase';
import { roleDestination } from '../../lib/role-routing';
import { C } from '../../theme';
import { t } from '../../lib/i18n';

type Provider = 'apple' | 'google';
type PartnerRole = 'customer' | 'dasher' | 'merchant';

export default function AccountScreen() {
  const { user, hydrated, authReady, language } = useApp();
  const insets = useSafeAreaInsets();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [oauthRole, setOauthRole] = useState<PartnerRole>('customer');
  const [loading, setLoading] = useState(false);
  const [providerLoading, setProviderLoading] = useState<Provider | null>(null);
  const [error, setError] = useState('');
  const lastDestination = useRef<string | null>(null);
  const entrance = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.timing(entrance, {
      toValue: 1,
      duration: 520,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start();
  }, [entrance]);

  useEffect(() => {
    if (!hydrated || !authReady || !user) return;
    const destination = roleDestination(user);
    if (lastDestination.current !== destination) {
      lastDestination.current = destination;
      router.replace(destination as any);
    }
  }, [authReady, hydrated, user]);

  const handleSubmit = async () => {
    setLoading(true);
    setError('');
    try {
      if (!email.trim() || password.length < 8) {
        throw new Error('Enter a valid email and a password with at least 8 characters.');
      }
      const { error: authError } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });
      if (authError) throw authError;
    } catch (authError) {
      setError(authError instanceof Error ? authError.message : 'Authentication failed.');
    } finally {
      setLoading(false);
    }
  };

  const continueWithProvider = async (provider: Provider) => {
    setProviderLoading(provider);
    setError('');
    try {
      const redirectTo = ExpoLinking.createURL('auth/callback', {
        queryParams: { role: oauthRole },
      });
      const { data, error: oauthError } = await supabase.auth.signInWithOAuth({
        provider,
        options: {
          redirectTo,
          skipBrowserRedirect: true,
        },
      });
      if (oauthError) throw oauthError;
      if (!data.url) throw new Error('The sign-in provider did not return an authorization URL.');
      const authResult = await WebBrowser.openAuthSessionAsync(data.url, redirectTo);
      if (authResult.type === 'success' && authResult.url) {
        const callback = ExpoLinking.parse(authResult.url);
        const params = callback.queryParams || {};
        const callbackError = typeof params.error_description === 'string'
          ? params.error_description
          : typeof params.error === 'string' ? params.error : '';
        if (callbackError) throw new Error(callbackError);
        const code = typeof params.code === 'string' ? params.code : '';
        if (!code) throw new Error('Google returned without an authorization code. Please try again.');
        router.replace({
          pathname: '/auth/callback',
          params: { code, role: typeof params.role === 'string' ? params.role : oauthRole },
        } as any);
      } else if (authResult.type === 'cancel' || authResult.type === 'dismiss') {
        setProviderLoading(null);
      } else {
        throw new Error('Google sign-in was not completed. Please try again.');
      }
    } catch (oauthError) {
      setError(oauthError instanceof Error ? oauthError.message : 'Could not start secure sign-in.');
      setProviderLoading(null);
    }
  };

  if (!hydrated || !authReady) {
    return (
      <View style={styles.loading}>
        <ActivityIndicator size="large" color={C.red} />
      </View>
    );
  }

  const animatedStyle = {
    opacity: entrance,
    transform: [{
      translateY: entrance.interpolate({ inputRange: [0, 1], outputRange: [18, 0] }),
    }],
  };

  return (
    <View style={styles.root}>
      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={[styles.content, { paddingTop: insets.top + 24, paddingBottom: insets.bottom + 34 }]}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <Animated.View style={[styles.card, animatedStyle]}>
          <View style={styles.hero}>
            <BrandMark size={62} />
            <Text style={styles.brand}>DHAQSO</Text>
            <Text style={styles.title}>{t(language, 'signIn')}</Text>
            <Text style={styles.sub}>Sign in or create your account securely.</Text>
          </View>

          <Text style={styles.sectionLabel}>CONTINUE WITH</Text>
          <View style={styles.providerRow}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Continue with Apple"
              onPress={() => void continueWithProvider('apple')}
              disabled={!!providerLoading || loading}
              style={({ pressed }) => [styles.providerButton, pressed && styles.pressed, (providerLoading && providerLoading !== 'apple') && styles.disabled]}
            >
              {providerLoading === 'apple' ? <ActivityIndicator color={C.ink} /> : (
                <>
                  <Text style={styles.appleMark}></Text>
                  <Text style={styles.providerText}>Apple</Text>
                </>
              )}
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Continue with Google"
              onPress={() => void continueWithProvider('google')}
              disabled={!!providerLoading || loading}
              style={({ pressed }) => [styles.providerButton, pressed && styles.pressed, (providerLoading && providerLoading !== 'google') && styles.disabled]}
            >
              {providerLoading === 'google' ? <ActivityIndicator color={C.ink} /> : (
                <>
                  <Text style={styles.googleMark}>G</Text>
                  <Text style={styles.providerText}>Google</Text>
                </>
              )}
            </Pressable>
          </View>

          <View style={styles.rolePanel}>
            <Text style={styles.roleLabel}>I want to continue as</Text>
            <View style={styles.roleRow}>
              {([
                ['customer', 'Customer'],
                ['dasher', 'Dasher'],
                ['merchant', 'Merchant'],
              ] as const).map(([role, label]) => (
                <Pressable
                  key={role}
                  onPress={() => setOauthRole(role)}
                  style={[styles.roleChip, oauthRole === role && styles.roleChipActive]}
                >
                  <Text style={[styles.roleChipText, oauthRole === role && styles.roleChipTextActive]}>{label}</Text>
                </Pressable>
              ))}
            </View>
            {oauthRole !== 'customer' ? (
              <Text style={styles.roleHint}>Partner access is not immediate. You must submit identity documents and wait for admin approval.</Text>
            ) : null}
          </View>

          <View style={styles.dividerRow}>
            <View style={styles.divider} />
            <Text style={styles.dividerText}>OR USE EMAIL</Text>
            <View style={styles.divider} />
          </View>

          <View style={styles.field}>
            <Text style={styles.label}>{t(language, 'email')}</Text>
            <TextInput
              value={email}
              onChangeText={setEmail}
              keyboardType="email-address"
              autoCapitalize="none"
              autoComplete="email"
              placeholder="you@example.com"
              placeholderTextColor={C.muted}
              style={styles.input}
              returnKeyType="next"
            />
          </View>

          <View style={styles.field}>
            <Text style={styles.label}>Password</Text>
            <TextInput
              value={password}
              onChangeText={setPassword}
              secureTextEntry
              autoCapitalize="none"
              autoComplete="password"
              placeholder="At least 8 characters"
              placeholderTextColor={C.muted}
              style={styles.input}
              onSubmitEditing={() => void handleSubmit()}
              returnKeyType="go"
            />
          </View>

          {error ? <Text accessibilityRole="alert" style={styles.error}>{error}</Text> : null}

          <Button
            label={loading ? 'Signing in...' : 'Sign In with Email'}
            onPress={handleSubmit}
            disabled={loading || !!providerLoading}
            full
          />
          <Pressable
            onPress={() => {
              setError('');
              router.push('/(auth)/register');
            }}
            style={styles.switch}
          >
            <Text style={styles.switchText}>New to Dhaqso? <Text style={styles.switchStrong}>Create an account</Text></Text>
          </Pressable>
          <Text style={styles.legal}>By continuing, you agree to Dhaqso account and verification requirements.</Text>
        </Animated.View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#F4F6F8' },
  loading: { flex: 1, backgroundColor: '#F4F6F8', alignItems: 'center', justifyContent: 'center' },
  content: { flexGrow: 1, justifyContent: 'center', paddingHorizontal: 20 },
  card: {
    width: '100%',
    maxWidth: 480,
    alignSelf: 'center',
    backgroundColor: C.white,
    borderRadius: 26,
    padding: 23,
    borderWidth: 1,
    borderColor: '#E8EBEF',
    shadowColor: '#15202B',
    shadowOpacity: 0.07,
    shadowRadius: 22,
    shadowOffset: { width: 0, height: 10 },
    elevation: 3,
  },
  hero: { alignItems: 'center', marginBottom: 25 },
  brand: { color: C.red, fontSize: 9, fontWeight: '900', letterSpacing: 2.2, marginBottom: 7 },
  title: { fontSize: 27, fontWeight: '900', color: C.ink, textAlign: 'center' },
  sub: { fontSize: 13, color: C.muted, marginTop: 7, textAlign: 'center' },
  sectionLabel: { color: '#7B8490', fontSize: 9, fontWeight: '900', letterSpacing: 1.2, marginBottom: 10 },
  providerRow: { flexDirection: 'row', gap: 10 },
  providerButton: { flex: 1, minHeight: 52, borderRadius: 14, borderWidth: 1, borderColor: '#DDE2E8', backgroundColor: '#FFFFFF', flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 9 },
  pressed: { opacity: 0.78, transform: [{ scale: 0.985 }] },
  disabled: { opacity: 0.5 },
  appleMark: { color: '#111820', fontSize: 16, fontWeight: '900' },
  googleMark: { color: '#4285F4', fontSize: 19, fontWeight: '900' },
  providerText: { color: '#202630', fontSize: 14, fontWeight: '800' },
  rolePanel: { marginTop: 17, padding: 13, borderRadius: 14, backgroundColor: '#F7F8FA', borderWidth: 1, borderColor: '#EEF0F3' },
  roleLabel: { color: '#626D79', fontSize: 11, fontWeight: '800', marginBottom: 9 },
  roleRow: { flexDirection: 'row', gap: 7 },
  roleChip: { flex: 1, minHeight: 36, borderRadius: 10, borderWidth: 1, borderColor: '#E0E4E9', backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center' },
  roleChipActive: { borderColor: C.red, backgroundColor: C.red50 },
  roleChipText: { color: '#65707D', fontSize: 10, fontWeight: '800' },
  roleChipTextActive: { color: C.redInk },
  roleHint: { color: '#7A8490', fontSize: 10, lineHeight: 15, marginTop: 9 },
  dividerRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginVertical: 19 },
  divider: { height: 1, flex: 1, backgroundColor: '#E9ECF0' },
  dividerText: { color: '#9AA2AC', fontSize: 9, fontWeight: '900', letterSpacing: 1 },
  field: { width: '100%', marginBottom: 14 },
  label: { fontSize: 12, fontWeight: '800', color: C.ink, marginBottom: 7 },
  input: { height: 50, borderWidth: 1, borderColor: '#E0E4E9', borderRadius: 13, paddingHorizontal: 14, color: C.ink, fontSize: 14, backgroundColor: '#FBFCFD' },
  error: { color: C.danger, fontSize: 12, marginBottom: 12, lineHeight: 18 },
  switch: { marginTop: 18 },
  switchText: { color: C.muted, fontSize: 12, textAlign: 'center' },
  switchStrong: { color: C.red, fontWeight: '900' },
  legal: { color: '#A0A7B0', fontSize: 9, lineHeight: 14, textAlign: 'center', marginTop: 17 },
});
