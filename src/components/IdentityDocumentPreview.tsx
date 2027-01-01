import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Image, StyleSheet, Text, View } from 'react-native';
import { supabase } from '../lib/supabase';

type IdentityDocuments = { type?: 'national_id' | 'passport'; front_path?: string; back_path?: string };
type Props = { applicationData: Record<string, unknown> };

export function IdentityDocumentPreview({ applicationData }: Props) {
  const documents = applicationData.identity_documents as IdentityDocuments | undefined;
  const [frontUrl, setFrontUrl] = useState<string | null>(null);
  const [backUrl, setBackUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    const load = async () => {
      if (!documents?.front_path) return;
      setLoading(true);
      const front = await supabase.storage.from('identity-documents').createSignedUrl(documents.front_path, 300);
      const back = documents.back_path
        ? await supabase.storage.from('identity-documents').createSignedUrl(documents.back_path, 300)
        : null;
      if (!active) return;
      if (front.error) setError(front.error.message);
      else setFrontUrl(front.data.signedUrl);
      if (back?.error) setError(back.error.message);
      else if (back?.data?.signedUrl) setBackUrl(back.data.signedUrl);
      setLoading(false);
    };
    void load();
    return () => { active = false; };
  }, [documents?.front_path, documents?.back_path]);

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Identity documents</Text>
      <Text style={styles.subtitle}>{documents?.type === 'passport' ? 'Passport' : documents?.type === 'national_id' ? 'National ID (NIRA)' : 'Not submitted'}</Text>
      {loading ? <ActivityIndicator color="#D83B32" /> : error ? <Text style={styles.empty}>{error}</Text> : !documents?.front_path ? (
        <Text style={styles.empty}>Applicant has not uploaded identity documents.</Text>
      ) : (
        <View style={styles.images}>
          {frontUrl ? <View style={styles.imageCard}><Text style={styles.imageLabel}>{documents.type === 'passport' ? 'Photo page' : 'Front'}</Text><Image source={{ uri: frontUrl }} style={styles.image} resizeMode="contain" /></View> : null}
          {backUrl ? <View style={styles.imageCard}><Text style={styles.imageLabel}>Back</Text><Image source={{ uri: backUrl }} style={styles.image} resizeMode="contain" /></View> : null}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { borderTopWidth: 1, borderTopColor: '#EEF0F3', paddingTop: 12, marginTop: 12 },
  title: { color: '#303640', fontSize: 11, fontWeight: '900' },
  subtitle: { color: '#7C8692', fontSize: 9, marginTop: 3, marginBottom: 8 },
  empty: { color: '#89929E', fontSize: 10, lineHeight: 15, marginTop: 7 },
  images: { flexDirection: 'row', gap: 9 },
  imageCard: { flex: 1, minWidth: 0 },
  imageLabel: { color: '#69737F', fontSize: 9, fontWeight: '800', marginBottom: 5 },
  image: { width: '100%', height: 116, borderRadius: 9, backgroundColor: '#F0F2F5' },
});
