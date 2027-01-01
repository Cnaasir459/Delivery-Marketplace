import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button } from '../../../components/Button';
import { supabase } from '../../../lib/supabase';
import { C } from '../../../theme';

type PublicRole = 'customer' | 'dasher' | 'merchant';

export default function RoleRegistrationScreen() {
  const params = useLocalSearchParams<{ role?: string }>();
  const role: PublicRole = params.role === 'dasher' || params.role === 'merchant' ? params.role : 'customer';
  const insets = useSafeAreaInsets();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [phone, setPhone] = useState('');
  const [vehicle, setVehicle] = useState('');
  const [businessName, setBusinessName] = useState('');
  const [address, setAddress] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const submit = async () => {
    setLoading(true);
    setError('');
    setSuccess('');
    try {
      if (!name.trim() || !email.trim() || password.length < 8) throw new Error('Enter a name, email and password with at least 8 characters.');
      if (role !== 'customer' && !phone.trim()) throw new Error('Phone number is required.');
      if (role === 'dasher' && !vehicle.trim()) throw new Error('Vehicle or delivery method is required.');
      if (role === 'merchant' && (!businessName.trim() || !address.trim())) throw new Error('Business name and address are required.');

      const applicationData = role === 'dasher'
        ? { phone: phone.trim(), vehicle_type: vehicle.trim() }
        : role === 'merchant'
          ? { phone: phone.trim(), business_name: businessName.trim(), address: address.trim() }
          : {};

      const { data: authData, error: authError } = await supabase.auth.signUp({
        email: email.trim(),
        password,
        options: {
          data: {
            full_name: name.trim(),
            phone: phone.trim(),
            requested_role: role,
            application_data: applicationData,
          },
        },
      });
      if (authError) throw authError;

      if (role !== 'customer' && authData.session) {
        router.replace('/(auth)/application-status');
        return;
      }
      setSuccess(
        role === 'customer'
          ? 'Account created. Check your email to confirm your account.'
          : 'Account created. Confirm your email, then sign in. You must upload the front and back of your national ID or the photo page of your passport from Application Status before your application can be reviewed.'
      );
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : 'Registration failed.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <View style={styles.root}>
      <ScrollView contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 24 }]} keyboardShouldPersistTaps="handled">
        <Pressable onPress={() => router.replace('/(auth)/register')} style={styles.back}>
          <Text style={styles.backText}>Back to account types</Text>
        </Pressable>
        <Text style={styles.title}>Create {role === 'dasher' ? 'Dasher' : role === 'merchant' ? 'Merchant' : 'Customer'} Account</Text>
        <Text style={styles.subtitle}>
          {role === 'customer' ? 'Start browsing and ordering.' : 'Your application will be reviewed before access is approved.'}
        </Text>
        <Field label="Full name" value={name} onChangeText={setName} />
        <Field label="Email" value={email} onChangeText={setEmail} keyboardType="email-address" autoCapitalize="none" />
        <Field label="Password" value={password} onChangeText={setPassword} secureTextEntry />
        {role !== 'customer' ? <Field label="Phone" value={phone} onChangeText={setPhone} keyboardType="phone-pad" /> : null}
        {role === 'dasher' ? <Field label="Vehicle or delivery method" value={vehicle} onChangeText={setVehicle} /> : null}
        {role === 'merchant' ? (
          <>
            <Field label="Business name" value={businessName} onChangeText={setBusinessName} />
            <Field label="Business address" value={address} onChangeText={setAddress} />
          </>
        ) : null}
        {error ? <Text style={styles.error}>{error}</Text> : null}
        {success ? <Text style={styles.success}>{success}</Text> : null}
        <Button label={loading ? 'Submitting...' : 'Create Account'} onPress={submit} disabled={loading} full />
        <Pressable onPress={() => router.replace('/(auth)/account')} style={styles.signIn}>
          <Text style={styles.signInText}>Already have an account? Sign in</Text>
        </Pressable>
      </ScrollView>
    </View>
  );
}

function Field({ label, ...props }: { label: string; value: string; onChangeText: (value: string) => void; secureTextEntry?: boolean; keyboardType?: 'email-address' | 'phone-pad'; autoCapitalize?: 'none' }) {
  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>
      <TextInput style={styles.input} placeholder={label} placeholderTextColor={C.muted} {...props} />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: C.bgSofter },
  content: { padding: 20 },
  back: { marginBottom: 16 },
  backText: { color: C.red, fontWeight: '800' },
  title: { color: C.ink, fontSize: 26, fontWeight: '900' },
  subtitle: { color: C.muted, lineHeight: 20, marginTop: 8, marginBottom: 20 },
  field: { marginBottom: 14 },
  label: { color: C.ink, fontWeight: '800', marginBottom: 7 },
  input: { height: 50, borderWidth: 1, borderColor: C.line, borderRadius: 14, backgroundColor: C.white, paddingHorizontal: 14, color: C.ink },
  error: { color: C.danger, marginBottom: 12 },
  success: { color: C.green, marginBottom: 12, lineHeight: 20 },
  signIn: { marginTop: 18 },
  signInText: { color: C.red, fontWeight: '800', textAlign: 'center' },
});
