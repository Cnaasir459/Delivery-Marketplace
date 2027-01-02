import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useApp } from '../store/AppContext';
import { C } from '../theme';

export function AccountLanguageSettings() {
  const { language, setLanguage } = useApp();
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
});
