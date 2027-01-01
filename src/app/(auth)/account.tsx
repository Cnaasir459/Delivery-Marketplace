/**
 * SIGN IN / SIGN UP SCREEN
 * 
 * Authentication screen for new and existing users.
 * Handles sign in and sign up for all user roles.
 */
import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button } from '../../components/Button';
import { Icon } from '../../components/Icon';
import { useApp } from '../../store/AppContext';
import { C } from '../../theme';
import { t } from '../../lib/i18n';

export default function AccountScreen() {
  const { user, language } = useApp();
  const insets = useSafeAreaInsets();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSignIn = async () => {
    setLoading(true);
    setError('');
    // Sign in logic would go here
    // On success, the onAuthStateChange in AppContext will redirect appropriately
    setLoading(false);
  };

  // If user is already signed in, redirect to their app
  if (user) {
    if (user.role === 'customer') router.replace('/(customer)' as any);
    else if (user.role === 'merchant') router.replace((user.applicationStatus === 'approved' ? '/(merchant)' : '/(auth)/application-status') as any);
    else if (user.role === 'dasher') router.replace((user.applicationStatus === 'approved' ? '/(dasher)' : '/(auth)/application-status') as any);
    else if (user.role === 'admin') router.replace('/(admin)' as any);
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

          <Button
            label={loading ? 'Signing in...' : 'Sign In'}
            onPress={handleSignIn}
            disabled={loading}
            full
          />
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
});