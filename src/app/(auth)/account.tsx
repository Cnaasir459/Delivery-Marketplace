/**
 * SIGN IN / SIGN UP SCREEN
 * 
 * Authentication screen for new and existing users.
 * Handles sign in and sign up for all user roles.
 */
import React, { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button } from '../../components/Button';
import { Icon } from '../../components/Icon';
import { useApp } from '../../store/AppContext';
import { supabase } from '../../lib/supabase';
import { roleDestination } from '../../lib/role-routing';
import { C } from '../../theme';
import { t } from '../../lib/i18n';

export default function AccountScreen() {
  const { user, hydrated, authReady, language } = useApp();
  const insets = useSafeAreaInsets();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const lastDestination = useRef<string | null>(null);

  useEffect(() => {
    let active = true;
    if (!hydrated || !authReady) return;
    if (!user) return;

    const destination = roleDestination(user);
    if (active && lastDestination.current !== destination) {
      lastDestination.current = destination;
      router.replace(destination as any);
    }
    return () => {
      active = false;
    };
  }, [authReady, hydrated, user]);

  const handleSubmit = async () => {
    setLoading(true);
    setError('');
    setSuccess('');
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

  if (!hydrated || !authReady) {
    return (
      <View style={styles.loading}>
        <ActivityIndicator size="large" color={C.red} />
      </View>
    );
  }

  return (
    <View style={styles.root}>
      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 92 }]}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.card}>
          <View style={styles.hero}>
            <View style={styles.mark}>
              <Icon name="user" size={32} color={C.white} />
            </View>
            <Text style={styles.title}>{t(language, 'signIn')}</Text>
            <Text style={styles.sub}>Enter your email and password to continue</Text>
          </View>

          <View style={styles.field}>
            <Text style={styles.label}>{t(language, 'email')}</Text>
            <TextInput
              value={email}
              onChangeText={setEmail}
              keyboardType="email-address"
              autoCapitalize="none"
              placeholder="you@example.com"
              placeholderTextColor={C.muted}
              style={styles.input}
            />
          </View>

          <View style={styles.field}>
            <Text style={styles.label}>Password</Text>
            <TextInput
              value={password}
              onChangeText={setPassword}
              secureTextEntry
              placeholder="••••••••"
              placeholderTextColor={C.muted}
              style={styles.input}
            />
          </View>

          {error ? <Text style={styles.error}>{error}</Text> : null}
          {success ? <Text style={styles.success}>{success}</Text> : null}

          <Button
            label={loading ? 'Signing in...' : 'Sign In'}
            onPress={handleSubmit}
            disabled={loading}
            full
          />
          <Pressable
            onPress={() => {
              setError('');
              setSuccess('');
              router.push('/(auth)/register');
            }}
            style={styles.switch}
          >
            <Text style={styles.switchText}>
              New to SomaliDash? Create Account
            </Text>
          </Pressable>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: C.bgSofter },
  loading: { flex: 1, backgroundColor: C.bgSofter, alignItems: 'center', justifyContent: 'center' },
  content: { flexGrow: 1, justifyContent: 'center', padding: 20 },
  card: {
    backgroundColor: C.white,
    borderRadius: 24,
    padding: 24,
    borderWidth: 1,
    borderColor: C.line,
    alignItems: 'center',
  },
  hero: { alignItems: 'center', marginBottom: 24 },
  mark: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: C.red,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
  },
  title: { fontSize: 26, fontWeight: '900', color: C.ink, textAlign: 'center' },
  sub: { fontSize: 14, color: C.muted, marginTop: 6, textAlign: 'center' },
  field: { width: '100%', marginBottom: 16 },
  label: { fontSize: 14, fontWeight: '800', color: C.ink, marginBottom: 8 },
  input: {
    height: 50,
    borderWidth: 1,
    borderColor: C.line,
    borderRadius: 14,
    paddingHorizontal: 14,
    color: C.ink,
    fontSize: 15,
    backgroundColor: C.bg,
  },
  error: { color: C.danger, fontSize: 13, marginTop: 6 },
  success: { color: C.green, fontSize: 13, marginTop: 6, textAlign: 'center' },
  switch: { marginTop: 18 },
  switchText: { color: C.red, fontSize: 14, fontWeight: '700', textAlign: 'center' },
});