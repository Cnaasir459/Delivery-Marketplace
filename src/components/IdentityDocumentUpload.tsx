import React, { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Image, Pressable, StyleSheet, Text, View } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { supabase } from '../lib/supabase';
import { C } from '../theme';

type PartnerRole = 'dasher' | 'merchant';
type DocumentType = 'national_id' | 'passport';
type Side = 'front' | 'back';
type DocumentPaths = { type: DocumentType; front_path?: string; back_path?: string };
type Props = { userId: string; role: PartnerRole };

const BUCKET = 'identity-documents';

export function IdentityDocumentUpload({ userId, role }: Props) {
  const table = role === 'merchant' ? 'merchant_applications' : 'dasher_applications';
  const [documentType, setDocumentType] = useState<DocumentType>('national_id');
  const [frontUri, setFrontUri] = useState<string | null>(null);
  const [backUri, setBackUri] = useState<string | null>(null);
  const [paths, setPaths] = useState<DocumentPaths>({ type: 'national_id' });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [consent, setConsent] = useState(false);
  const [message, setMessage] = useState('');

  const load = useCallback(async () => {
    const { data, error } = await supabase.from(table).select('application_data').eq('user_id', userId).maybeSingle();
    if (!error && data?.application_data) {
      const saved = (data.application_data as Record<string, unknown>).identity_documents as DocumentPaths | undefined;
      if (saved?.type) {
        setPaths(saved);
        setDocumentType(saved.type);
      }
    }
    setLoading(false);
  }, [table, userId]);

  useEffect(() => { void load(); }, [load]);

  const choose = async (side: Side, source: 'camera' | 'library') => {
    setMessage('');
    const permission = source === 'camera'
      ? await ImagePicker.requestCameraPermissionsAsync()
      : await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      setMessage(source === 'camera' ? 'Camera permission is required to take a photo.' : 'Photo library permission is required to select a photo.');
      return;
    }
    const result = source === 'camera'
      ? await ImagePicker.launchCameraAsync({ mediaTypes: ['images'], allowsEditing: false, quality: 0.82 })
      : await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsEditing: false, quality: 0.82 });
    if (result.canceled || !result.assets[0]?.uri) return;
    if (side === 'front') setFrontUri(result.assets[0].uri);
    else setBackUri(result.assets[0].uri);
  };

  const upload = async (uri: string, side: Side): Promise<string> => {
    // React Native file-URI fetches can label image Blobs as text/plain.
    // Upload the raw bytes with an explicit image content type instead.
    const extension = uri.split('?')[0].split('.').pop()?.toLowerCase() || '';
    const contentType = extension === 'png'
      ? 'image/png'
      : extension === 'webp'
        ? 'image/webp'
        : 'image/jpeg';
    const response = await fetch(uri);
    if (!response.ok) throw new Error('Could not read the selected image.');
    const bytes = await response.arrayBuffer();
    if (!bytes.byteLength) throw new Error('The selected image is empty.');
    if (bytes.byteLength > 8 * 1024 * 1024) throw new Error('Each image must be smaller than 8 MB.');
    const fileExtension = contentType === 'image/png' ? 'png' : contentType === 'image/webp' ? 'webp' : 'jpg';
    const path = userId + '/' + role + '/' + side + '-' + Date.now() + '.' + fileExtension;
    const { error } = await supabase.storage.from(BUCKET).upload(path, bytes, {
      contentType,
      cacheControl: '3600',
      upsert: false,
    });
    if (error) throw error;
    return path;
  };

  const save = async () => {
    if (!consent) {
      setMessage('Please confirm that these are your documents and agree to verification.');
      return;
    }
    const sameType = paths.type === documentType;
    const frontPath = frontUri ? null : sameType ? paths.front_path : undefined;
    const backPath = backUri ? null : sameType ? paths.back_path : undefined;
    if (!frontUri && !frontPath) {
      setMessage('Add the front of your national ID or the photo page of your passport.');
      return;
    }
    if (!backUri && !backPath) {
      setMessage('Add the back of your national ID or passport.');
      return;
    }
    setSaving(true);
    setMessage('');
    try {
      const next: DocumentPaths = {
        type: documentType,
        front_path: frontUri ? await upload(frontUri, 'front') : frontPath ?? undefined,
        back_path: backUri ? await upload(backUri, 'back') : backPath ?? undefined,
      };
      const { data, error: readError } = await supabase.from(table).select('application_data').eq('user_id', userId).maybeSingle();
      if (readError) throw readError;
      if (!data) throw new Error('Your application was not found. Sign in again and retry.');
      const applicationData = { ...(data.application_data as Record<string, unknown>), identity_documents: next };
      const { error: updateError } = await supabase.from(table).update({ application_data: applicationData }).eq('user_id', userId);
      if (updateError) throw updateError;
      setPaths(next);
      setFrontUri(null);
      setBackUri(null);
      setMessage('Identity documents submitted securely. Your application is ready for admin review.');
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Could not upload identity documents.');
    } finally {
      setSaving(false);
    }
  };

  const documentReady = Boolean(paths.front_path && paths.back_path && paths.type === documentType);

  return (
    <View style={styles.card}>
      <Text style={styles.title}>Identity verification</Text>
      <Text style={styles.description}>Upload a clear photo of your Somali national ID or passport. These documents are private and visible only to you and authorized administrators.</Text>
      <View style={styles.typeRow}>
        <Pressable onPress={() => { setDocumentType('national_id'); setFrontUri(null); setBackUri(null); }} style={[styles.typeButton, documentType === 'national_id' && styles.typeSelected]}>
          <Text style={[styles.typeText, documentType === 'national_id' && styles.typeTextSelected]}>National ID (NIRA / Somali ID)</Text>
        </Pressable>
        <Pressable onPress={() => { setDocumentType('passport'); setFrontUri(null); setBackUri(null); }} style={[styles.typeButton, documentType === 'passport' && styles.typeSelected]}>
          <Text style={[styles.typeText, documentType === 'passport' && styles.typeTextSelected]}>Passport</Text>
        </Pressable>
      </View>
      {loading ? <ActivityIndicator color={C.red} /> : (
        <>
          <PhotoField title={documentType === 'passport' ? 'Passport — photo page (front)' : 'National ID — front'} uri={frontUri} saved={documentType === paths.type && Boolean(paths.front_path)} onCamera={() => void choose('front', 'camera')} onLibrary={() => void choose('front', 'library')} />
          <PhotoField title={documentType === 'passport' ? 'Passport — back cover' : 'National ID — back'} uri={backUri} saved={documentType === paths.type && Boolean(paths.back_path)} onCamera={() => void choose('back', 'camera')} onLibrary={() => void choose('back', 'library')} />
          <Pressable onPress={() => setConsent((value) => !value)} style={styles.consentRow}>
            <View style={[styles.checkbox, consent && styles.checked]}>{consent ? <Text style={styles.checkmark}>✓</Text> : null}</View>
            <Text style={styles.consentText}>I confirm these are my documents and agree to their use for partner identity verification.</Text>
          </Pressable>
          {message ? <Text style={styles.message}>{message}</Text> : null}
          <Pressable disabled={saving} onPress={() => void save()} style={[styles.submit, saving && styles.disabled]}>
            {saving ? <ActivityIndicator color="#FFFFFF" /> : <Text style={styles.submitText}>{documentReady ? 'Update documents' : 'Submit documents'}</Text>}
          </Pressable>
        </>
      )}
    </View>
  );
}

function PhotoField({ title, uri, saved, onCamera, onLibrary }: { title: string; uri: string | null; saved: boolean; onCamera: () => void; onLibrary: () => void }) {
  return (
    <View style={styles.photoField}>
      <Text style={styles.photoTitle}>{title}</Text>
      {uri ? <Image source={{ uri }} style={styles.preview} resizeMode="contain" /> : (
        <View style={styles.placeholder}><Text style={styles.placeholderText}>{saved ? 'Document already submitted' : 'No photo selected'}</Text></View>
      )}
      <View style={styles.photoActions}>
        <Pressable onPress={onCamera} style={styles.photoButton}><Text style={styles.photoButtonText}>Take photo</Text></Pressable>
        <Pressable onPress={onLibrary} style={styles.photoButton}><Text style={styles.photoButtonText}>Choose photo</Text></Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: '#FFFFFF', borderRadius: 20, borderWidth: 1, borderColor: '#E7EAF0', padding: 16, marginTop: 14 },
  title: { color: '#20232B', fontSize: 17, fontWeight: '900' },
  description: { color: '#78828E', fontSize: 11, lineHeight: 17, marginTop: 6, marginBottom: 14 },
  typeRow: { flexDirection: 'row', gap: 8, marginBottom: 14 },
  typeButton: { flex: 1, borderWidth: 1, borderColor: '#E5E8ED', borderRadius: 11, paddingVertical: 10, alignItems: 'center' },
  typeSelected: { borderColor: C.red, backgroundColor: '#FFF2EF' },
  typeText: { color: '#69737F', fontSize: 10, fontWeight: '800' },
  typeTextSelected: { color: C.red },
  photoField: { borderTopWidth: 1, borderTopColor: '#EFF1F4', paddingTop: 12, marginTop: 3 },
  photoTitle: { color: '#303640', fontSize: 11, fontWeight: '900', marginBottom: 8 },
  preview: { width: '100%', height: 150, backgroundColor: '#F3F5F7', borderRadius: 12 },
  placeholder: { height: 64, borderWidth: 1, borderStyle: 'dashed', borderColor: '#D8DDE4', borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: '#FAFBFC' },
  placeholderText: { color: '#89929E', fontSize: 10 },
  photoActions: { flexDirection: 'row', gap: 8, marginTop: 8, marginBottom: 8 },
  photoButton: { flex: 1, paddingVertical: 10, borderRadius: 10, backgroundColor: '#F2F4F7', alignItems: 'center' },
  photoButtonText: { color: '#3D4652', fontSize: 10, fontWeight: '800' },
  consentRow: { flexDirection: 'row', alignItems: 'center', gap: 9, marginTop: 10 },
  checkbox: { width: 20, height: 20, borderWidth: 1, borderColor: '#C8CED7', borderRadius: 5, alignItems: 'center', justifyContent: 'center' },
  checked: { backgroundColor: C.red, borderColor: C.red },
  checkmark: { color: '#FFFFFF', fontSize: 13, fontWeight: '900' },
  consentText: { flex: 1, color: '#68727F', fontSize: 10, lineHeight: 15 },
  message: { color: C.red, fontSize: 10, lineHeight: 15, marginTop: 10 },
  submit: { minHeight: 44, backgroundColor: C.red, borderRadius: 12, alignItems: 'center', justifyContent: 'center', marginTop: 13 },
  disabled: { opacity: 0.65 },
  submitText: { color: '#FFFFFF', fontSize: 11, fontWeight: '900' },
});
