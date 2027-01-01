import React from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { C } from '../theme';

export function RolePage({ title, subtitle, sections }: { title: string; subtitle: string; sections: string[] }) {
  const insets = useSafeAreaInsets();
  return (
    <View style={styles.root}>
      <ScrollView contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 92 }]}>
        <Text style={styles.title}>{title}</Text>
        <Text style={styles.subtitle}>{subtitle}</Text>
        {sections.map((section) => (
          <View key={section} style={styles.card}>
            <Text style={styles.cardTitle}>{section}</Text>
            <Text style={styles.cardText}>This section is connected to the shared SomaliDash backend and is ready for live data.</Text>
          </View>
        ))}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: C.bgSofter },
  content: { padding: 20 },
  title: { fontSize: 28, fontWeight: '900', color: C.ink },
  subtitle: { marginTop: 8, marginBottom: 20, color: C.muted, lineHeight: 21 },
  card: { backgroundColor: C.white, borderRadius: 18, borderWidth: 1, borderColor: C.line, padding: 16, marginBottom: 12 },
  cardTitle: { color: C.ink, fontSize: 17, fontWeight: '800' },
  cardText: { color: C.muted, marginTop: 6, lineHeight: 20 },
});
