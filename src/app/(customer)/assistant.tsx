import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator, FlatList, KeyboardAvoidingView, Platform, Pressable,
  SafeAreaView, StyleSheet, Text, TextInput, View,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useApp } from '../../store/AppContext';
import { askDhaqsoAI, type DhaqsoAiTask } from '../../lib/ai';
import { C } from '../../theme';
import { Icon } from '../../components/Icon';

type Message = { id: string; role: 'user' | 'assistant'; content: string; createdAt: number };

const TASKS: Record<string, DhaqsoAiTask> = {
  customer: 'customer_support',
  merchant: 'merchant_assistant',
  dasher: 'delivery_help',
};

export default function AssistantScreen() {
  const { user, language } = useApp();
  const task = user?.role ? TASKS[user.role] : undefined;
  const storageKey = useMemo(() => user?.id ? 'dhaqso-ai-history:' + user.id : '', [user?.id]);
  const [messages, setMessages] = useState<Message[]>([]);
  const [draft, setDraft] = useState('');
  const [loading, setLoading] = useState(false);
  const [historyLoading, setHistoryLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    if (!storageKey) { setHistoryLoading(false); return; }
    AsyncStorage.getItem(storageKey).then((raw) => {
      if (!active) return;
      try {
        const parsed = raw ? JSON.parse(raw) : [];
        if (Array.isArray(parsed)) setMessages(parsed.slice(-40));
      } catch { setMessages([]); }
    }).catch(() => setError('Could not load saved chat history.')).finally(() => {
      if (active) setHistoryLoading(false);
    });
    return () => { active = false; };
  }, [storageKey]);

  useEffect(() => {
    if (!storageKey || historyLoading) return;
    AsyncStorage.setItem(storageKey, JSON.stringify(messages.slice(-40))).catch(() => {
      setError('Chat is available, but this conversation could not be saved on this device.');
    });
  }, [messages, storageKey, historyLoading]);

  const send = useCallback(async () => {
    const prompt = draft.trim();
    if (!prompt || loading || !task) return;
    if (prompt.length > 4000) { setError('Keep each message under 4,000 characters.'); return; }
    setDraft('');
    setError('');
    const userMessage: Message = { id: String(Date.now()) + '-u', role: 'user', content: prompt, createdAt: Date.now() };
    const previous = messages.slice(-8);
    const context = previous.map((item) => (item.role === 'user' ? 'User: ' : 'Assistant: ') + item.content).join('\n');
    const contextualPrompt = ((context ? 'Previous conversation:\n' + context + '\n\n' : '') + 'User: ' + prompt).slice(-4000);
    setMessages((current) => [...current, userMessage]);
    setLoading(true);
    try {
      const result = await askDhaqsoAI(task, contextualPrompt, language);
      setMessages((current) => [...current, {
        id: String(Date.now()) + '-a', role: 'assistant', content: result.reply, createdAt: Date.now(),
      }]);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Dhaqso AI could not respond. Try again.');
      setDraft(prompt);
    } finally {
      setLoading(false);
    }
  }, [draft, loading, task, messages]);

  const clearHistory = useCallback(async () => {
    if (loading) return;
    setMessages([]);
    setError('');
    if (storageKey) await AsyncStorage.removeItem(storageKey).catch(() => undefined);
  }, [loading, storageKey]);

  if (!user || !task || !['customer', 'merchant', 'dasher'].includes(user.role)) {
    return <SafeAreaView style={styles.root}><View style={styles.center}><Text style={styles.title}>Assistant unavailable</Text><Text style={styles.sub}>Sign in with a customer, approved merchant, or approved dasher account to use Dhaqso AI.</Text></View></SafeAreaView>;
  }

  return (
    <SafeAreaView style={styles.root}>
      <View style={styles.header}>
        <View style={styles.brandIcon}><Icon name="chat" size={22} color={C.white} /></View>
        <View style={styles.headerCopy}>
          <Text style={styles.title}>Dhaqso AI</Text>
          <Text style={styles.sub}>{language === 'so' ? (user.role === 'customer' ? 'Caawinta macaamiisha' : user.role === 'merchant' ? 'Caawinta ganacsatada' : 'Caawinta darawallada') : (user.role === 'customer' ? 'Customer support' : user.role === 'merchant' ? 'Merchant assistant' : 'Dasher delivery help')}</Text>
        </View>
        <Pressable onPress={() => void clearHistory()} disabled={loading || messages.length === 0} style={styles.clear}>
          <Text style={styles.clearText}>{language === 'so' ? 'Nadiifi' : 'Clear'}</Text>
        </Pressable>
      </View>

      <FlatList
        style={styles.list}
        contentContainerStyle={styles.listContent}
        data={messages}
        keyExtractor={(item) => item.id}
        keyboardShouldPersistTaps="handled"
        ListHeaderComponent={
          <View style={styles.welcome}>
            <Text style={styles.welcomeTitle}>{language === 'so' ? 'Sidee kuu caawin karaa?' : 'How can I help?'}</Text>
            <Text style={styles.welcomeText}>
              {user.role === 'customer'
                ? (language === 'so' ? 'Weydii isticmaalka Dhaqso, dalabka, gaarsiinta ama caawinta guud.' : 'Ask about using Dhaqso, delivery steps, or general support.')
                : user.role === 'merchant'
                  ? (language === 'so' ? 'Hel caawimo ku saabsan badeecooyinka, qiimaha iyo maamulka dukaanka.' : 'Get help with product listings, menu descriptions, and store operations.')
                  : (language === 'so' ? 'Hel caawimo ku saabsan habka gaarsiinta iyo isticmaalka app-ka. Meel ammaan ah istaag ka hor intaadan telefoonka isticmaalin.' : 'Get help with delivery workflows and app features. Stop safely before using your phone.')}
            </Text>
          </View>
        }
        ListEmptyComponent={historyLoading ? <ActivityIndicator color={C.red} /> : undefined}
        renderItem={({ item }) => (
          <View style={[styles.message, item.role === 'user' ? styles.userMessage : styles.aiMessage]}>
            <Text style={[styles.messageText, item.role === 'user' && styles.userText]}>{item.content}</Text>
          </View>
        )}
        ListFooterComponent={loading ? <View style={styles.typing}><ActivityIndicator size="small" color={C.red} /><Text style={styles.typingText}>{language === 'so' ? 'Dhaqso AI ayaa ka jawaabaya…' : 'Dhaqso AI is thinking…'}</Text></View> : undefined}
      />

      {error ? <View style={styles.error}><Text style={styles.errorText}>{error}</Text></View> : null}
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} keyboardVerticalOffset={8}>
        <View style={styles.composer}>
          <TextInput
            value={draft}
            onChangeText={setDraft}
            placeholder={language === 'so' ? 'Fariin u dir Dhaqso AI…' : 'Message Dhaqso AI…'}
            placeholderTextColor={C.muted2}
            multiline
            maxLength={4000}
            editable={!loading}
            style={styles.input}
            accessibilityLabel="Message Dhaqso AI"
          />
          <Pressable onPress={() => void send()} disabled={!draft.trim() || loading} style={[styles.send, (!draft.trim() || loading) && styles.sendDisabled]} accessibilityRole="button" accessibilityLabel="Send message">
            {loading ? <ActivityIndicator color={C.white} size="small" /> : <Icon name="arrow-right" size={19} color={C.white} />}
          </Pressable>
        </View>
        <Text style={styles.disclaimer}>{language === 'so' ? 'AI-gu wuu khaldami karaa. Ha wadaagin furaha sirta, koodhadhka xaqiijinta ama xogta lacag-bixinta.' : 'AI can make mistakes. Do not share passwords, verification codes, payment details, or personal information.'}</Text>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#F7F8FA' },
  header: { minHeight: 68, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, gap: 11, backgroundColor: C.white, borderBottomWidth: 1, borderBottomColor: C.line },
  brandIcon: { width: 42, height: 42, borderRadius: 14, backgroundColor: C.red, alignItems: 'center', justifyContent: 'center' },
  headerCopy: { flex: 1, gap: 2 },
  title: { color: C.ink, fontSize: 17, fontWeight: '900' },
  sub: { color: C.muted, fontSize: 11, lineHeight: 16 },
  clear: { paddingHorizontal: 11, paddingVertical: 8, borderRadius: 10, backgroundColor: C.bgSoft },
  clearText: { color: C.ink2, fontSize: 11, fontWeight: '800' },
  list: { flex: 1 },
  listContent: { padding: 16, gap: 10, flexGrow: 1 },
  welcome: { padding: 16, backgroundColor: C.white, borderWidth: 1, borderColor: C.line, borderRadius: 17, marginBottom: 8, gap: 7 },
  welcomeTitle: { color: C.ink, fontSize: 19, fontWeight: '900' },
  welcomeText: { color: C.muted, fontSize: 12, lineHeight: 18 },
  message: { maxWidth: '88%', borderRadius: 16, padding: 13 },
  userMessage: { alignSelf: 'flex-end', backgroundColor: C.red },
  aiMessage: { alignSelf: 'flex-start', backgroundColor: C.white, borderWidth: 1, borderColor: C.line },
  messageText: { color: C.ink, fontSize: 13, lineHeight: 19 },
  userText: { color: C.white },
  typing: { flexDirection: 'row', alignItems: 'center', gap: 8, padding: 10 },
  typingText: { color: C.muted, fontSize: 11 },
  error: { marginHorizontal: 14, marginBottom: 7, padding: 10, borderRadius: 10, backgroundColor: '#FFF0EC' },
  errorText: { color: C.dangerInk, fontSize: 11, lineHeight: 16 },
  composer: { flexDirection: 'row', alignItems: 'flex-end', gap: 9, marginHorizontal: 12, padding: 8, borderWidth: 1, borderColor: C.line, borderRadius: 17, backgroundColor: C.white },
  input: { flex: 1, maxHeight: 110, minHeight: 42, color: C.ink, fontSize: 14, paddingHorizontal: 8, paddingVertical: 9 },
  send: { width: 42, height: 42, borderRadius: 13, backgroundColor: C.red, alignItems: 'center', justifyContent: 'center' },
  sendDisabled: { opacity: 0.4 },
  disclaimer: { color: C.muted2, fontSize: 9, textAlign: 'center', paddingHorizontal: 16, paddingTop: 7, paddingBottom: 8 },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 24, gap: 10 },
});
