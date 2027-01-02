import React, { useState } from 'react';
import { Alert } from 'react-native';
import { router } from 'expo-router';
import { supabase } from '../lib/supabase';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useApp } from '../store/AppContext';
import { C } from '../theme';

export function AccountLanguageSettings() {
  const { language, setLanguage, user, toast } = useApp();
  const [deleting, setDeleting] = useState(false);

  const confirmDelete = () => {
    if (!user?.id || deleting) return;
    Alert.alert(
      language === 'so' ? 'Tirtir akoonka?' : 'Delete your account?',
      language === 'so'
        ? 'Tani si joogto ah ayay u tirtiraysaa akoonkaaga Dhaqso iyo xogta caadiga ah. Diiwaannada aqoonsiga ganacsatada ama darawallada la ansixiyey waxaa laga yaabaa in loo hayo ujeeddooyin sharci iyo amni.'
        : 'This permanently deletes your Dhaqso sign-in and ordinary account data. Approved merchant or dasher identity records may be retained for legal and security requirements. Active orders or deliveries must be resolved first.',
      [
        { text: language === 'so' ? 'Ka noqo' : 'Cancel', style: 'cancel' },
        { text: language === 'so' ? 'Tirtir akoonka' : 'Delete account', style: 'destructive', onPress: () => { void deleteAccount(); } },
      ],
    );
  };

  const deleteAccount = async () => {
    if (!user?.id || deleting) return;
    setDeleting(true);
    const { data, error } = await supabase.functions.invoke('admin-delete-user', {
      body: { targetUserId: user.id, selfDelete: true },
    });
    setDeleting(false);
    if (error || !data?.ok) {
      toast(typeof data?.message === 'string' ? data.message : error?.message || 'Account deletion failed. Try again.', 'error');
      return;
    }
    await supabase.auth.signOut();
    router.replace('/(auth)/account' as any);
  };
  return (
    <View style={styles.card}>
      <Text style={styles.title}>{language === 'so' ? 'Luqadda app-ka' : 'App language'}</Text>
      <Text style={styles.description}>{language === 'so' ? 'Dooro luqadda aad rabto in Dhaqso isticmaasho.' : 'Choose the language used throughout Dhaqso.'}</Text>
      <View style={styles.options}>
        <Pressable accessibilityRole="button" accessibilityState={{ selected: language === 'so' }} onPress={() => setLanguage('so')} style={[styles.option, language === 'so' && styles.selected]}>
          <Text style={[styles.optionText, language === 'so' && styles.selectedText]}>Af-Soomaali</Text>
        </Pressable>
        <Pressable accessibilityRole="button" accessibilityState={{ selected: language === 'en' }} onPress={() => setLanguage('en')} style={[styles.option, language === 'en' && styles.selected]}>
          <Text style={[styles.optionText, language === 'en' && styles.selectedText]}>English</Text>
        </Pressable>
      </View>
      {user && user.role !== 'admin' ? (
        <Pressable accessibilityRole="button" onPress={() => router.push((user.role === 'merchant' ? '/(merchant)/assistant' : user.role === 'dasher' ? '/(dasher)/assistant' : '/(customer)/assistant') as any)} style={styles.aiButton}>
          <Text style={styles.aiText}>{language === 'so' ? 'Fur Dhaqso AI' : 'Open Dhaqso AI'}</Text>
        </Pressable>
      ) : null}
      {user && user.role !== 'admin' ? (
        <Pressable accessibilityRole="button" disabled={deleting} onPress={confirmDelete} style={styles.deleteButton}>
          <Text style={styles.deleteText}>{deleting ? (language === 'so' ? 'Waa la tirtirayaa…' : 'Deleting…') : (language === 'so' ? 'Tirtir akoonka' : 'Delete account')}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: C.white, borderWidth: 1, borderColor: C.line, borderRadius: 16, padding: 15, gap: 8, marginTop: 12 },
  title: { color: C.ink, fontSize: 14, fontWeight: '900' },
  description: { color: C.muted, fontSize: 11, lineHeight: 16 },
  options: { flexDirection: 'row', gap: 8, marginTop: 4 },
  option: { flex: 1, minHeight: 42, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: C.line, borderRadius: 11, backgroundColor: C.bgSoft },
  selected: { borderColor: C.red, backgroundColor: C.red50 },
  optionText: { color: C.ink2, fontSize: 11, fontWeight: '800' },
  selectedText: { color: C.redInk },
  aiButton: { alignSelf: 'flex-start', minHeight: 40, justifyContent: 'center', paddingHorizontal: 12, borderRadius: 10, backgroundColor: C.red50, marginTop: 4 },
  aiText: { color: C.redInk, fontSize: 11, fontWeight: '800' },
  deleteButton: { alignSelf: 'flex-start', minHeight: 40, justifyContent: 'center', paddingHorizontal: 12, borderRadius: 10, borderWidth: 1, borderColor: '#E7B7B2', marginTop: 4 },
  deleteText: { color: '#B42318', fontSize: 11, fontWeight: '800' },
});
