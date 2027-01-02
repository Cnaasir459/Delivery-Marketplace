import React, { useState } from 'react';
import { Image, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { router, useLocalSearchParams } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button } from '../../../components/Button';
import { supabase } from '../../../lib/supabase';
import { C } from '../../../theme';
import { uploadPartnerIdentityImage } from '../../../lib/identity-documents';

type PublicRole = 'customer' | 'dasher' | 'merchant';

export default function RoleRegistrationScreen() {
  const params = useLocalSearchParams<{ role?: string }>();
  const role: PublicRole = params.role === 'dasher' || params.role === 'merchant' ? params.role : 'customer';
  const insets = useSafeAreaInsets();
  const [name, setName] = useState('');
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [phone, setPhone] = useState('');
  const [vehicle, setVehicle] = useState('');
  const [businessName, setBusinessName] = useState('');
  const [address, setAddress] = useState('');
  const [businessCity, setBusinessCity] = useState('');
  const [documentType, setDocumentType] = useState<'national_id' | 'passport'>('national_id');
  const [frontDocument, setFrontDocument] = useState<{ uri: string; mimeType: string | null } | null>(null);
  const [backDocument, setBackDocument] = useState<{ uri: string; mimeType: string | null } | null>(null);
  const [identityConsent, setIdentityConsent] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const chooseDocument = async (side: 'front' | 'back') => {
    setError('');
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      setError('Photo library permission is required to select your identity document.');
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: false,
      quality: 0.82,
    });
    if (result.canceled || !result.assets[0]?.uri) return;
    const asset = result.assets[0];
    const selected = { uri: asset.uri, mimeType: asset.mimeType || null };
    if (side === 'front') setFrontDocument(selected);
    else setBackDocument(selected);
  };

  const submit = async () => {
    setLoading(true);
    setError('');
    setSuccess('');
    try {
      if (!name.trim() || !email.trim() || password.length < 8) throw new Error('Enter a name, email and password with at least 8 characters.');
      const normalizedUsername = username.trim().toLowerCase();
      if (!/^[a-z0-9][a-z0-9._]{1,22}[a-z0-9]$/.test(normalizedUsername)) throw new Error('Username must be 3–24 characters, start and end with a letter or number, and use only letters, numbers, dots or underscores.');
      if (role !== 'customer' && !phone.trim()) throw new Error('Phone number is required.');
      if (role === 'dasher' && !vehicle.trim()) throw new Error('Vehicle or delivery method is required.');
      if (role === 'merchant' && (!businessName.trim() || !address.trim() || !businessCity.trim())) throw new Error('Business name, address and city are required.');
      if (role !== 'customer' && (!frontDocument || !backDocument)) throw new Error('Upload both the front and back of your national ID or passport.');
      if (role !== 'customer' && !identityConsent) throw new Error('Confirm that the documents belong to you before submitting.');

      const applicationData = role === 'dasher'
        ? { phone: phone.trim(), vehicle_type: vehicle.trim() }
        : role === 'merchant'
          ? { phone: phone.trim(), business_name: businessName.trim(), address: address.trim(), business_city: businessCity.trim() }
          : {};

      const { data: authData, error: authError } = await supabase.auth.signUp({
        email: email.trim(),
        password,
        options: {
          data: {
            full_name: name.trim(),
            username: normalizedUsername,
            phone: phone.trim(),
            requested_role: role,
            application_data: applicationData,
          },
        },
      });
      if (authError) throw authError;

      if (role !== 'customer' && authData.session && authData.user) {
        const frontPath = await uploadPartnerIdentityImage(authData.user.id, role, 'front', frontDocument!.uri, frontDocument!.mimeType);
        const backPath = await uploadPartnerIdentityImage(authData.user.id, role, 'back', backDocument!.uri, backDocument!.mimeType);
        const { error: applicationError } = await supabase.rpc('submit_role_application', {
          requested_role: role,
          application_data: {
            ...applicationData,
            identity_documents: { type: documentType, front_path: frontPath, back_path: backPath },
          },
        });
        if (applicationError) throw applicationError;
        router.replace('/(auth)/application-status');
        return;
      }
      setSuccess(
        role === 'customer'
          ? 'Account created. Check your email to confirm your account.'
          : 'Account created. Confirm your email, then sign in. Your application is not submitted or marked pending until both identity photos are uploaded.'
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
        <Field label="Username (unique)" value={username} onChangeText={setUsername} autoCapitalize="none" />
        <Field label="Email" value={email} onChangeText={setEmail} keyboardType="email-address" autoCapitalize="none" />
        <Field label="Password" value={password} onChangeText={setPassword} secureTextEntry />
        {role !== 'customer' ? <Field label="Phone" value={phone} onChangeText={setPhone} keyboardType="phone-pad" /> : null}
        {role === 'dasher' ? <Field label="Vehicle or delivery method" value={vehicle} onChangeText={setVehicle} /> : null}
        {role === 'merchant' ? (
          <>
            <Field label="Business name" value={businessName} onChangeText={setBusinessName} />
            <Field label="Business address" value={address} onChangeText={setAddress} />
            <Field label="Business city" value={businessCity} onChangeText={setBusinessCity} />
          </>
        ) : null}
        {role !== 'customer' ? (
          <View style={styles.documentSection}>
            <Text style={styles.documentTitle}>Identity verification</Text>
            <Text style={styles.documentSubtitle}>Upload both sides of your Somali national ID or your passport photo page and back. Both images are required before the application can be submitted.</Text>
            <View style={styles.documentTypes}>
              <Pressable onPress={() => { setDocumentType('national_id'); setFrontDocument(null); setBackDocument(null); }} style={[styles.documentType, documentType === 'national_id' && styles.documentTypeActive]}>
                <Text style={[styles.documentTypeText, documentType === 'national_id' && styles.documentTypeTextActive]}>National ID</Text>
              </Pressable>
              <Pressable onPress={() => { setDocumentType('passport'); setFrontDocument(null); setBackDocument(null); }} style={[styles.documentType, documentType === 'passport' && styles.documentTypeActive]}>
                <Text style={[styles.documentTypeText, documentType === 'passport' && styles.documentTypeTextActive]}>Passport</Text>
              </Pressable>
            </View>
            <View style={styles.documentRow}>
              <Pressable onPress={() => void chooseDocument('front')} style={styles.documentPick}>
                {frontDocument ? <Image source={{ uri: frontDocument.uri }} style={styles.documentImage} /> : <Text style={styles.documentPickText}>+ Add front photo</Text>}
              </Pressable>
              <Pressable onPress={() => void chooseDocument('back')} style={styles.documentPick}>
                {backDocument ? <Image source={{ uri: backDocument.uri }} style={styles.documentImage} /> : <Text style={styles.documentPickText}>+ Add back photo</Text>}
              </Pressable>
            </View>
            <Pressable onPress={() => setIdentityConsent(value => !value)} style={styles.documentConsent}>
              <View style={[styles.documentCheckbox, identityConsent && styles.documentCheckboxActive]}>{identityConsent ? <Text style={styles.documentCheck}>✓</Text> : null}</View>
              <Text style={styles.documentConsentText}>I confirm these documents belong to me and agree to partner identity verification.</Text>
            </Pressable>
          </View>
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
  documentSection: { borderWidth: 1, borderColor: C.line, borderRadius: 15, backgroundColor: C.white, padding: 13, marginBottom: 14, gap: 10 },
  documentTitle: { color: C.ink, fontSize: 15, fontWeight: '900' },
  documentSubtitle: { color: C.muted, fontSize: 11, lineHeight: 16 },
  documentTypes: { flexDirection: 'row', gap: 8 },
  documentType: { flex: 1, borderWidth: 1, borderColor: C.line, borderRadius: 10, padding: 10, alignItems: 'center' },
  documentTypeActive: { borderColor: C.red, backgroundColor: C.red50 },
  documentTypeText: { color: C.ink2, fontSize: 11, fontWeight: '800' },
  documentTypeTextActive: { color: C.redInk },
  documentRow: { flexDirection: 'row', gap: 9 },
  documentPick: { flex: 1, height: 104, borderWidth: 1, borderStyle: 'dashed', borderColor: C.line, borderRadius: 11, alignItems: 'center', justifyContent: 'center', overflow: 'hidden', backgroundColor: C.bgSofter },
  documentPickText: { color: C.red, fontSize: 11, fontWeight: '800', textAlign: 'center' },
  documentImage: { width: '100%', height: '100%' },
  documentConsent: { flexDirection: 'row', alignItems: 'center', gap: 9 },
  documentCheckbox: { width: 20, height: 20, borderWidth: 1.5, borderColor: C.line, borderRadius: 5, alignItems: 'center', justifyContent: 'center' },
  documentCheckboxActive: { backgroundColor: C.red, borderColor: C.red },
  documentCheck: { color: C.white, fontWeight: '900', fontSize: 13 },
  documentConsentText: { flex: 1, color: C.ink2, fontSize: 10, lineHeight: 15 },
  error: { color: C.danger, marginBottom: 12 },
  success: { color: C.green, marginBottom: 12, lineHeight: 20 },
  signIn: { marginTop: 18 },
  signInText: { color: C.red, fontWeight: '800', textAlign: 'center' },
});
