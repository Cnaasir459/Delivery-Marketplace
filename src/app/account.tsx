import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button } from '../components/Button';
import { Header } from '../components/Header';
import { Icon } from '../components/Icon';
import { money } from '../lib/format';
import { useOrderStatus } from '../hooks/useOrderStatus';
import { useApp } from '../store/AppContext';
import { supabase } from '../lib/supabase';
import { t } from '../lib/i18n';
import { C } from '../theme';

export default function AccountScreen() {
  const { user, favorites, lastOrder, signOut, location, language, setLanguage, refreshLocation } = useApp();
  const insets = useSafeAreaInsets();
  const info = useOrderStatus(lastOrder);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [mode, setMode] = useState<'signin' | 'signup'>('signin');
  const [accountRole, setAccountRole] = useState<'customer' | 'merchant' | 'dasher'>('customer');
  const [idType, setIdType] = useState<'national_id' | 'passport'>('national_id');
  const [idNumber, setIdNumber] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const submitAuth = async () => {
    const validName = mode === 'signup' ? name.trim().split(/\s+/).length >= 2 : true;
    const validEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
    if (!validName) {
      setError(language === 'so' ? 'Geli magacaaga dhabta ah.' : 'Enter your real full name.');
      return;
    }
    if (!validEmail) {
      setError(language === 'so' ? 'Geli email sax ah.' : 'Enter a valid email address.');
      return;
    }
    if (password.length < 8) {
      setError(language === 'so' ? 'Furaha waa inuu leeyahay ugu yaraan 8 xarfood.' : 'Password must contain at least 8 characters.');
      return;
    }
    if (mode === 'signup' && accountRole !== 'customer' && idNumber.trim().length < 4) {
      setError(language === 'so' ? 'Geli lambarka aqoonsigaaga.' : 'Enter your National ID or passport number.');
      return;
    }
    setError('');
    setBusy(true);
    try {
      if (mode === 'signup') {
        const { data, error: authError } = await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: {
            data: {
              full_name: name.trim(),
              role: accountRole,
              identity_type: accountRole === 'customer' ? null : idType,
              identity_number: accountRole === 'customer' ? null : idNumber.trim(),
            },
          },
        });
        if (authError) throw authError;
        if (!data.session) {
          setError('Check your email to confirm your account, then sign in.');
          return;
        }
      } else {
        const { error: authError } = await supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
        });
        if (authError) throw authError;
        const { data: authSession } = await supabase.auth.getSession();
        const authUser = authSession.session?.user;
        if (authUser) {
          const requestedRole = authUser.user_metadata?.role;
          if (requestedRole === 'merchant' || requestedRole === 'dasher') {
            const { error: applicationError } = await supabase.rpc('submit_role_application', {
              requested_role: requestedRole,
              application_data: {
                identity_type: authUser.user_metadata?.identity_type || null,
                identity_number: authUser.user_metadata?.identity_number || null,
                full_name: authUser.user_metadata?.full_name || name.trim(),
              },
            });
            if (applicationError) throw applicationError;
          }
          const { data: profile } = await supabase
            .from('profiles')
            .select('role')
            .eq('id', authUser.id)
            .maybeSingle();
          const role = profile?.role || 'customer';
          if (role === 'admin') router.replace('/admin');
          else if (role === 'merchant') router.replace('/merchant');
          else if (role === 'dasher') router.replace('/dasher');
          else router.replace('/');
        }
        if (accountRole !== 'customer') {
          const { error: applicationError } = await supabase.rpc('submit_role_application', {
            requested_role: accountRole,
            application_data: {
              identity_type: idType,
              identity_number: idNumber.trim(),
              full_name: name.trim(),
            },
          });
          if (applicationError) throw applicationError;
        }
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Authentication failed.');
    } finally {
      setBusy(false);
    }
  };

  if (!user) {
    return (
      <View style={styles.root}>
        <Header />
        <ScrollView
          style={{ flex: 1 }}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
          contentContainerStyle={[styles.emptyWrap, { paddingBottom: insets.bottom + 92 }]}
        >
          <View style={[styles.card, styles.signCard]}>
            <View style={styles.signHero}>
              <View style={styles.signMark}><Icon name="user" size={26} color={C.white} /></View>
              <Text style={styles.signKicker}>{language === 'so' ? 'KU SOO DHOWAAD' : 'WELCOME TO SOMALIDASH'}</Text>
              <Text style={styles.signTitle}>{t(language, 'signIn')}</Text>
              <Text style={styles.signSub}>{language === 'so' ? 'U dalbo, u keydi, oo la soco dalabkaaga.' : 'Order, save favorites, and track every delivery.'}</Text>
            </View>
            <View style={styles.authToggle}>
              <Pressable onPress={() => { setMode('signin'); setError(''); }} style={[styles.authToggleItem, mode === 'signin' && styles.authToggleItemActive]}>
                <Text style={[styles.authToggleText, mode === 'signin' && styles.authToggleTextActive]}>Sign in</Text>
              </Pressable>
              <Pressable onPress={() => { setMode('signup'); setError(''); }} style={[styles.authToggleItem, mode === 'signup' && styles.authToggleItemActive]}>
                <Text style={[styles.authToggleText, mode === 'signup' && styles.authToggleTextActive]}>Sign up</Text>
              </Pressable>
            </View>
            {mode === 'signup' ? (
              <>
                <Text style={styles.fieldLabel}>{language === 'so' ? 'Dooro akoonkaaga' : 'I want to join as'}</Text>
                <View style={styles.roleGrid}>
                  {([
                    { key: 'customer', label: 'Customer', icon: 'bag' },
                    { key: 'merchant', label: 'Merchant', icon: 'home' },
                    { key: 'dasher', label: 'Dasher', icon: 'scooter' },
                  ] as const).map((role) => (
                    <Pressable key={role.key} onPress={() => setAccountRole(role.key)} accessibilityRole="button" accessibilityState={{ selected: accountRole === role.key }} style={[styles.roleCard, accountRole === role.key && styles.roleCardActive]}>
                      <Icon name={role.icon} size={22} color={accountRole === role.key ? C.red : C.muted} />
                      <Text style={[styles.roleLabel, accountRole === role.key && styles.roleLabelActive]}>{role.label}</Text>
                    </Pressable>
                  ))}
                </View>
                {accountRole !== 'customer' ? (
                  <>
                    <Text style={styles.fieldLabel}>{language === 'so' ? 'Nooca aqoonsiga' : 'Identity document'}</Text>
                    <View style={styles.authToggle}>
                      <Pressable onPress={() => setIdType('national_id')} style={[styles.authToggleItem, idType === 'national_id' && styles.authToggleItemActive]}>
                        <Text style={[styles.authToggleText, idType === 'national_id' && styles.authToggleTextActive]}>Somali National ID</Text>
                      </Pressable>
                      <Pressable onPress={() => setIdType('passport')} style={[styles.authToggleItem, idType === 'passport' && styles.authToggleItemActive]}>
                        <Text style={[styles.authToggleText, idType === 'passport' && styles.authToggleTextActive]}>Passport</Text>
                      </Pressable>
                    </View>
                    <Text style={styles.fieldLabel}>{idType === 'national_id' ? 'National ID number' : 'Passport number'}</Text>
                    <TextInput value={idNumber} onChangeText={setIdNumber} autoCapitalize="characters" placeholder={idType === 'national_id' ? 'Somali National ID number' : 'Passport number'} placeholderTextColor={C.muted} style={styles.input} />
                    <Text style={styles.identityHint}>Your identity document is required for merchant/dasher verification and will be reviewed before approval.</Text>
                  </>
                ) : null}
              </>
            ) : null}
            {mode === 'signup' ? (
              <>
                <Text style={styles.fieldLabel}>{t(language, 'realName')}</Text>
                <TextInput value={name} onChangeText={setName} placeholder={language === 'so' ? 'Magacaaga oo buuxa' : 'Your full name'} placeholderTextColor={C.muted} style={styles.input} />
              </>
            ) : null}
            <Text style={styles.fieldLabel}>{t(language, 'email')}</Text>
            <TextInput value={email} onChangeText={setEmail} keyboardType="email-address" autoCapitalize="none" autoCorrect={false} placeholder="name@example.com" placeholderTextColor={C.muted} style={styles.input} />
            <Text style={styles.fieldLabel}>Password</Text>
            <TextInput value={password} onChangeText={setPassword} secureTextEntry autoCapitalize="none" placeholder="At least 8 characters" placeholderTextColor={C.muted} style={styles.input} />
            {error ? <Text style={styles.error}>{error}</Text> : null}
            <Button label={busy ? 'Please wait...' : mode === 'signup' ? 'Create account' : 'Sign in'} onPress={submitAuth} disabled={busy} full />
            <Text style={styles.legal}>By continuing, you agree to our Terms and Privacy Policy.</Text>
            <View style={styles.settingsSection}>
              <Text style={styles.settingsTitle}>{t(language, 'settings')}</Text>
              <View style={styles.locationSettingRow}>
                <View style={styles.locationSettingIcon}>
                  <Icon name="pin-fill" size={20} color={C.red} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.settingLabel}>{t(language, 'location')}</Text>
                  <Text style={styles.settingValue}>
                    {[location.town, location.city, location.state].filter(Boolean).join(', ')}
                  </Text>
                  <Text style={styles.locationSettingAddress} numberOfLines={2}>
                    {location.address || location.city}
                  </Text>
                </View>
                <Pressable onPress={refreshLocation} accessibilityRole="button" accessibilityLabel="Refresh current location" style={styles.locationRefreshButton}>
                  <Icon name="location-arrow" size={17} color={C.red} />
                </Pressable>
              </View>
              <View style={styles.languageRow}>
                <Text style={styles.settingLabel}>{t(language, 'language')}</Text>
                <View style={styles.languageSwitch}>
                  <Pressable onPress={() => setLanguage('en')} style={[styles.languageOption, language === 'en' && styles.languageOptionActive]}>
                    <Text style={[styles.languageText, language === 'en' && styles.languageTextActive]}>English</Text>
                  </Pressable>
                  <Pressable onPress={() => setLanguage('so')} style={[styles.languageOption, language === 'so' && styles.languageOptionActive]}>
                    <Text style={[styles.languageText, language === 'so' && styles.languageTextActive]}>Soomaali</Text>
                  </Pressable>
                </View>
              </View>
            </View>
          </View>
        </ScrollView>
      </View>
    );
  }

  const initials = (
    (user.name.trim().split(/\s+/)[0]?.[0] || 'U') +
    (user.name.trim().split(/\s+/).length > 1 ? user.name.trim().split(/\s+/).slice(-1)[0][0] : '')
  ).toUpperCase();

  const goTrack = () => {
    if (!lastOrder) return;
    router.push('/confirmation');
  };

  return (
    <View style={styles.root}>
      <Header />
      <ScrollView
        style={{ flex: 1 }}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingTop: 22, paddingHorizontal: 14, paddingBottom: insets.bottom + 92 }}
      >
        <View style={styles.card} testID="account-card">
          <View style={styles.accountHero}>
            <View style={styles.accountHeroCopy}>
              <Text style={styles.kicker}>YOUR SPACE</Text>
              <Text style={styles.title}>Your account</Text>
              <Text style={styles.heroSub}>Everything you love, your orders, and your details in one place.</Text>
            </View>
            <View style={styles.heroIcon}><Icon name="user" size={28} color={C.white} /></View>
          </View>

          <View style={styles.profileRow}>
            <View style={styles.avatar}>
              <Text style={styles.avatarText}>{initials}</Text>
            </View>
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text style={styles.name}>{user.name}</Text>
              <Text style={styles.email}>{user.email}</Text>
            <Text style={styles.email}>{user.phone}</Text>
            </View>
          </View>

          {lastOrder && lastOrder.id ? (
            <View style={styles.orderRow}>
              <Text style={styles.orderLabel}>Last order</Text>
              <Pressable
                testID="last-order-row"
                accessibilityRole="button"
                onPress={goTrack}
                style={styles.orderBtn}
              >
                <View style={styles.orderIcon}>
                  <Icon name="bag" size={19} color={C.ink} />
                </View>
                <View style={{ flex: 1, minWidth: 0 }}>
                  <Text style={styles.orderTitle}>{lastOrder.restaurantName}</Text>
                  <Text style={styles.orderMeta} numberOfLines={2}>
                    {lastOrder.id} · {lastOrder.itemsSummary || ''} · {money(lastOrder.totals.total)}
                    {lastOrder.payment ? ' · Paid with ' + (lastOrder.payment.providerName || '') : ''}
                  </Text>
                  <Text style={[styles.orderMeta, { color: lastOrder.tracking && !info?.done ? C.redInk : C.muted, fontWeight: '700' }]}>
                    {lastOrder.tracking && !info?.done ? 'Track your order →' : 'View receipt →'}
                  </Text>
                </View>
              </Pressable>
            </View>
          ) : null}

          <View style={styles.favRow}>
            <Text style={styles.favLabel}>Saved</Text>
            <View style={styles.favBtn}>
              <View style={styles.favIcon}>
                <Icon name="heart" size={19} color={C.ink} />
              </View>

              <View style={{ flex: 1, minWidth: 0 }}>
                <Text style={styles.favTitle}>
                  {favorites.length} {favorites.length === 1 ? 'favorite restaurant' : 'favorite restaurants'}
                </Text>
                <Text style={styles.favSub}>Tap the heart on any restaurant card to save it here.</Text>
              </View>
            </View>
          </View>

          <View style={styles.settingsSection}>
            <Text style={styles.settingsTitle}>{t(language, 'settings')}</Text>
            <View style={styles.locationSettingRow}>
              <View style={styles.locationSettingIcon}>
                <Icon name="pin-fill" size={20} color={C.red} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.settingLabel}>{t(language, 'location')}</Text>
                <Text style={styles.settingValue}>
                  {[location.town, location.city, location.state].filter(Boolean).join(', ')}
                </Text>
                <Text style={styles.locationSettingAddress} numberOfLines={2}>
                  {location.address || location.city}
                </Text>
              </View>
              <Pressable onPress={refreshLocation} accessibilityRole="button" accessibilityLabel="Refresh current location" style={styles.locationRefreshButton}>
                <Icon name="location-arrow" size={17} color={C.red} />
              </Pressable>
            </View>
            <View style={styles.languageRow}>
              <Text style={styles.settingLabel}>Language</Text>
              <View style={styles.languageSwitch}>
                <Pressable onPress={() => setLanguage('en')} style={[styles.languageOption, language === 'en' && styles.languageOptionActive]}>
                  <Text style={[styles.languageText, language === 'en' && styles.languageTextActive]}>English</Text>
                </Pressable>
                <Pressable onPress={() => setLanguage('so')} style={[styles.languageOption, language === 'so' && styles.languageOptionActive]}>
                  <Text style={[styles.languageText, language === 'so' && styles.languageTextActive]}>Soomaali</Text>
                </Pressable>
              </View>
            </View>
          </View>

          <View style={styles.actions}>
            <Button
              label="Sign out"
              variant="outline"
              icon="arrow-left"
              onPress={() => {
                signOut();
                router.replace('/');
              }}
              style={{ flex: 1 }}
            />
            <Button label="Done" onPress={() => router.back()} style={{ flex: 1 }} />
          </View>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: C.bgSofter },
  emptyWrap: { flexGrow: 1, alignItems: 'center', justifyContent: 'center', padding: 20 },
  card: {
    width: '100%',
    maxWidth: 520,
    alignSelf: 'center',
    backgroundColor: C.white,
    borderWidth: 1,
    borderColor: C.line,
    borderRadius: 24,
    paddingHorizontal: 20,
    paddingTop: 26,
    paddingBottom: 22,
    shadowColor: '#000',
    shadowOpacity: 0.06,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 8 },
    elevation: 4,
  },
  signCard: { marginVertical: 10 },
  accountHero: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 16, backgroundColor: C.red, borderRadius: 18, padding: 18, marginBottom: 18 },
  accountHeroCopy: { flex: 1 },
  kicker: { color: '#FF9A86', fontSize: 10, fontWeight: '900', letterSpacing: 1.3, marginBottom: 5 },
  title: { fontSize: 25, fontWeight: '900', letterSpacing: -0.5, color: C.white },
  heroSub: { color: '#CFCFCF', fontSize: 13, lineHeight: 19, marginTop: 5 },
  heroIcon: { width: 54, height: 54, borderRadius: 27, backgroundColor: C.red, alignItems: 'center', justifyContent: 'center' },
  emoji: { fontSize: 50, marginBottom: 8, textAlign: 'center' },
  sub: { fontSize: 14.5, color: C.muted, textAlign: 'center', lineHeight: 22, marginBottom: 18 },
  signHero: { alignItems: 'center', backgroundColor: C.ink, borderRadius: 20, padding: 22, marginBottom: 20 },
  signMark: { width: 52, height: 52, borderRadius: 26, backgroundColor: C.red, alignItems: 'center', justifyContent: 'center', marginBottom: 12 },
  signKicker: { color: '#FF9A86', fontSize: 10, fontWeight: '900', letterSpacing: 1.2 },
  signTitle: { color: C.white, fontSize: 25, fontWeight: '900', marginTop: 5 },
  signSub: { color: '#CFCFCF', fontSize: 13, lineHeight: 19, textAlign: 'center', marginTop: 5 },
  authToggle: { flexDirection: 'row', backgroundColor: C.bgSoft, borderRadius: 999, padding: 4, marginBottom: 4 },
  authToggleItem: { flex: 1, alignItems: 'center', paddingVertical: 10, borderRadius: 999 },
  authToggleItemActive: { backgroundColor: C.ink },
  authToggleText: { color: C.muted, fontSize: 13.5, fontWeight: '800' },
  authToggleTextActive: { color: C.white },
  roleGrid: { flexDirection: 'row', gap: 8, marginTop: 2 },
  roleCard: { flex: 1, minWidth: 90, alignItems: 'center', gap: 7, borderWidth: 1.5, borderColor: C.line, backgroundColor: C.white, borderRadius: 16, paddingVertical: 14, paddingHorizontal: 8 },
  roleCardActive: { borderColor: C.red, backgroundColor: C.red50 },
  roleLabel: { color: C.muted, fontSize: 12, fontWeight: '800', textAlign: 'center' },
  roleLabelActive: { color: C.redInk },
  identityHint: { color: C.muted, fontSize: 12, lineHeight: 18, marginTop: 8 },
  fieldLabel: { color: C.ink2, fontSize: 12.5, fontWeight: '800', marginBottom: 7, marginTop: 12 },
  input: { height: 50, borderWidth: 1, borderColor: C.line, borderRadius: 14, paddingHorizontal: 14, color: C.ink, backgroundColor: C.bgSofter, fontSize: 15 },
  phoneInput: { flexDirection: 'row', alignItems: 'center', height: 50, borderWidth: 1, borderColor: C.line, borderRadius: 14, backgroundColor: C.bgSofter, overflow: 'hidden' },
  phoneInputError: { borderColor: C.danger },
  phonePrefix: { backgroundColor: C.ink, color: C.white, height: 50, paddingHorizontal: 14, paddingTop: 14, fontSize: 15, fontWeight: '800' },
  phoneField: { flex: 1, height: 50, paddingHorizontal: 12, color: C.ink, fontSize: 15 },
  error: { color: C.danger, fontSize: 12.5, lineHeight: 18, marginTop: 7, marginBottom: 8 },
  legal: { color: C.muted, fontSize: 11, lineHeight: 17, textAlign: 'center', marginTop: 14 },
  profileRow: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 18 },
  avatar: { width: 46, height: 46, borderRadius: 23, backgroundColor: C.red, alignItems: 'center', justifyContent: 'center' },
  avatarText: { color: C.white, fontWeight: '800', fontSize: 17 },
  name: { fontSize: 16, fontWeight: '800', color: C.ink },
  email: { fontSize: 13.5, color: C.muted, marginTop: 2 },
  orderRow: { borderTopWidth: 1, borderTopColor: C.line2, paddingTop: 16, marginBottom: 16 },
  orderLabel: { fontSize: 11.5, fontWeight: '800', letterSpacing: 0.6, textTransform: 'uppercase', color: C.muted, marginBottom: 9 },
  orderBtn: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 11,
    borderWidth: 1.5,
    borderColor: C.line,
    borderRadius: 14,
    padding: 11,
    backgroundColor: C.white,
  },
  orderIcon: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: C.bgSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  orderTitle: { fontSize: 14.5, fontWeight: '800', color: C.ink },
  orderMeta: { fontSize: 12.5, color: C.muted, marginTop: 2, lineHeight: 17 },
  favRow: { borderTopWidth: 1, borderTopColor: C.line2, paddingTop: 16, marginBottom: 16 },
  favLabel: { fontSize: 11.5, fontWeight: '800', letterSpacing: 0.6, textTransform: 'uppercase', color: C.muted, marginBottom: 9 },
  favBtn: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 11,
    borderWidth: 1.5,
    borderColor: C.line,
    borderRadius: 14,
    padding: 11,
    backgroundColor: C.bgSofter,
  },
  favIcon: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: C.bgSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  favTitle: { fontSize: 14.5, fontWeight: '800', color: C.ink },
  favSub: { fontSize: 12.5, color: C.muted, marginTop: 2, lineHeight: 17 },
  settingsSection: { borderTopWidth: 1, borderTopColor: C.line2, paddingTop: 16, marginTop: 18, width: '100%' },
  settingsTitle: { fontSize: 11.5, fontWeight: '900', letterSpacing: 0.7, textTransform: 'uppercase', color: C.muted, marginBottom: 10 },
  settingRow: { flexDirection: 'row', alignItems: 'center', gap: 11, borderWidth: 1, borderColor: C.line, borderRadius: 14, padding: 12, backgroundColor: C.bgSofter },
  settingLabel: { fontSize: 14, fontWeight: '800', color: C.ink },
  settingValue: { fontSize: 12.5, color: C.muted, marginTop: 2 },
  locationSettingRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 11, borderWidth: 1, borderColor: C.line, borderRadius: 14, padding: 12, backgroundColor: C.bgSofter, marginBottom: 12 },
  locationSettingIcon: { width: 38, height: 38, borderRadius: 19, backgroundColor: C.red50, alignItems: 'center', justifyContent: 'center' },
  locationSettingAddress: { color: C.ink2, fontSize: 12.5, lineHeight: 18, marginTop: 4 },
  locationRefreshButton: { width: 36, height: 36, borderRadius: 18, backgroundColor: C.red50, alignItems: 'center', justifyContent: 'center' },
  languageRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, marginTop: 12 },
  languageSwitch: { flexDirection: 'row', backgroundColor: C.bgSoft, borderRadius: 999, padding: 3 },
  languageOption: { paddingHorizontal: 12, paddingVertical: 8, borderRadius: 999 },
  languageOptionActive: { backgroundColor: C.ink },
  languageText: { fontSize: 12, fontWeight: '800', color: C.muted },
  languageTextActive: { color: C.white },
  actions: { flexDirection: 'row', gap: 10, marginTop: 6, flexWrap: 'wrap' },
});
