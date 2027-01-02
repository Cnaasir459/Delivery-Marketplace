import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useApp } from '../../store/AppContext';
import { C } from '../../theme';
import { Icon } from '../../components/Icon';
import { Button } from '../../components/Button';
import { AccountLanguageSettings } from '../../components/AccountLanguageSettings';
import { supabase } from '../../lib/supabase';
import { formatSomaliPhone, formatSomaliPhoneInput, isValidSomaliMobile, phoneDigits } from '../../lib/phone';

export default function CustomerAccountScreen() {
  const { user, location, openLocation, signOut, language, toast } = useApp();
  const insets = useSafeAreaInsets();
  const [phone, setPhone] = useState(user?.phone || '');
  const [pendingPhone, setPendingPhone] = useState('');
  const [otp, setOtp] = useState('');
  const [sending, setSending] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [phoneOpen, setPhoneOpen] = useState(false);

  useEffect(() => { if (user?.phone) setPhone(user.phone); }, [user?.phone]);

  const handleSignOut = () => {
    signOut();
    router.replace('/(auth)/account');
  };

  const sendCode = async () => {
    if (!isValidSomaliMobile(phone)) {
      toast('Enter a valid Somali mobile number, for example 061 234 5678.', 'error');
      return;
    }
    const e164 = '+252' + phoneDigits(phone);
    setSending(true);
    const { error } = await supabase.auth.updateUser({ phone: e164 });
    setSending(false);
    if (error) {
      toast(error.message || 'Could not send the verification code. Check SMS configuration.', 'error');
      return;
    }
    setPendingPhone(e164);
    setOtp('');
    toast('Verification code sent. Check your phone.');
  };

  const verifyCode = async () => {
    if (!pendingPhone || otp.trim().length < 6) {
      toast('Enter the six-digit verification code.', 'error');
      return;
    }
    setVerifying(true);
    const { data, error } = await supabase.auth.verifyOtp({ phone: pendingPhone, token: otp.trim(), type: 'phone_change' });
    if (error) {
      setVerifying(false);
      toast(error.message || 'Phone verification failed.', 'error');
      return;
    }
    const confirmedPhone = data.user?.phone || pendingPhone;
    const { error: profileError } = await supabase.from('profiles').update({ phone: formatSomaliPhone(confirmedPhone) }).eq('id', user?.id || '');
    setVerifying(false);
    if (profileError) {
      toast('Phone verified, but the profile could not be refreshed. Sign in again to sync it.', 'error');
      return;
    }
    setPhone(formatSomaliPhone(confirmedPhone));
    setPendingPhone('');
    setOtp('');
    setPhoneOpen(false);
    await supabase.auth.refreshSession();
    toast('Phone number verified.');
  };

  const detectedAddress = location.address
    ? [location.address, location.state].filter(Boolean).join(', ')
    : [location.town, location.city, location.state].filter(Boolean).join(', ');

  return (
    <View style={styles.root}>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 104 }]}>
        <View style={styles.heading}>
          <Text style={styles.eyebrow}>YOUR ACCOUNT</Text>
          <Text style={styles.pageTitle}>{language === 'so' ? 'Akoonkayga' : 'Account'}</Text>
          <Text style={styles.pageSub}>{language === 'so' ? 'Maamul xogtaada iyo goobta gaarsiinta.' : 'Manage your profile and delivery preferences.'}</Text>
        </View>

        <View style={styles.profileCard}>
          <View style={styles.avatar}><Icon name="user" size={30} color={C.white} /></View>
          <View style={{ flex: 1 }}>
            <Text style={styles.name}>{user?.name || 'SomaliDash Customer'}</Text>
            <Text style={styles.email}>{user?.email || 'Signed-in customer'}</Text>
            <View style={styles.memberBadge}><Icon name="check-circle" size={13} color={C.green} /><Text style={styles.memberText}>CUSTOMER ACCOUNT</Text></View>
          </View>
        </View>

        <Text style={styles.sectionTitle}>{language === 'so' ? 'Xogta gaarsiinta' : 'Delivery location'}</Text>
        <View style={styles.card}>
          <View style={styles.locationTop}>
            <View style={styles.locationIcon}><Icon name="pin" size={21} color={C.red} /></View>
            <View style={{ flex: 1 }}>
              <Text style={styles.rowLabel}>{language === 'so' ? 'GOOBTA SI TOOS AH LOO OGAADAY' : 'AUTOMATICALLY DETECTED'}</Text>
              <Text style={styles.locationValue}>{location.town ? location.town + ', ' : ''}{location.city}</Text>
            </View>
            <View style={styles.detectedBadge}><View style={styles.greenDot} /><Text style={styles.detectedText}>GPS</Text></View>
          </View>
          <Text style={styles.addressText}>{detectedAddress || 'Location not available'}</Text>
          <Pressable onPress={openLocation} style={styles.changeLocation}>
            <Text style={styles.changeLocationText}>{language === 'so' ? 'Beddel goobta' : 'Change delivery location'}</Text>
            <Icon name="chevron-right" size={16} color={C.red} />
          </Pressable>
        </View>

        <Text style={styles.sectionTitle}>{language === 'so' ? 'Xogta xiriirka' : 'Contact information'}</Text>
        <View style={styles.card}>
          <View style={styles.contactRow}>
            <View style={styles.contactIcon}><Icon name="phone" size={19} color={C.ink} /></View>
            <View style={{ flex: 1 }}>
              <Text style={styles.rowLabel}>PHONE NUMBER</Text>
              <Text style={styles.contactValue}>{user?.phone || 'No phone number added'}</Text>
              <View style={[styles.statusBadge, user?.phoneVerified ? styles.verifiedBadge : styles.unverifiedBadge]}>
                <Icon name={user?.phoneVerified ? 'shield-check' : 'alert-circle'} size={13} color={user?.phoneVerified ? C.green : '#A66A00'} />
                <Text style={[styles.statusText, { color: user?.phoneVerified ? C.green : '#986000' }]}>{user?.phoneVerified ? 'Verified' : 'Not verified'}</Text>
              </View>
            </View>
            <Pressable onPress={() => setPhoneOpen((v) => !v)} style={styles.addButton}>
              <Text style={styles.addText}>{user?.phoneVerified ? 'Update' : user?.phone ? 'Verify' : 'Add'}</Text>
            </Pressable>
          </View>
          {phoneOpen ? (
            <View style={styles.phoneForm}>
              <Text style={styles.formTitle}>{pendingPhone ? 'Enter verification code' : 'Add your Somali mobile number'}</Text>
              {!pendingPhone ? (
                <>
                  <TextInput value={phone} onChangeText={(v) => setPhone(formatSomaliPhoneInput(v))} keyboardType="phone-pad" placeholder="061 234 5678" placeholderTextColor={C.muted} style={styles.input} maxLength={16} />
                  <Button label={sending ? 'Sending code…' : 'Send verification code'} onPress={sendCode} disabled={sending} full />
                </>
              ) : (
                <>
                  <Text style={styles.formHint}>We sent a code to +252 {phoneDigits(pendingPhone)}.</Text>
                  <TextInput value={otp} onChangeText={(v) => setOtp(v.replace(/\D/g, '').slice(0, 6))} keyboardType="number-pad" placeholder="6-digit code" placeholderTextColor={C.muted} style={styles.input} maxLength={6} />
                  <Button label={verifying ? 'Verifying…' : 'Verify number'} onPress={verifyCode} disabled={verifying || otp.length !== 6} full />
                  <Pressable onPress={() => setPendingPhone('')}><Text style={styles.resend}>Use a different number</Text></Pressable>
                </>
              )}
              {(sending || verifying) ? <ActivityIndicator color={C.red} /> : null}
            </View>
          ) : null}
          <View style={styles.separator} />
          <InfoRow label="Email" value={user?.email || 'Not provided'} icon="mail" />
          <InfoRow label="Account status" value={user?.accountStatus || 'Active'} icon="shield" />
          <InfoRow label="Account type" value="Customer" icon="user" />
        </View>

        <AccountLanguageSettings />
        <Button label="Sign Out" variant="outline" onPress={handleSignOut} full />
      </ScrollView>
    </View>
  );
}

function InfoRow({ label, value, icon }: { label: string; value: string; icon: 'mail' | 'shield' | 'user' }) {
  return <View style={styles.infoRow}><Icon name={icon} size={18} color={C.muted} /><View style={{ flex: 1 }}><Text style={styles.rowLabel}>{label}</Text><Text style={styles.infoValue}>{value}</Text></View></View>;
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#F7F7F8' },
  content: { padding: 17, paddingTop: 20, gap: 13 },
  heading: { marginBottom: 3 },
  eyebrow: { color: C.red, fontSize: 9, fontWeight: '900', letterSpacing: 1.3 },
  pageTitle: { color: C.ink, fontSize: 27, fontWeight: '900', marginTop: 5 },
  pageSub: { color: C.muted, fontSize: 12, marginTop: 4 },
  profileCard: { flexDirection: 'row', alignItems: 'center', gap: 13, padding: 16, borderRadius: 20, backgroundColor: '#242832' },
  avatar: { width: 58, height: 58, borderRadius: 19, backgroundColor: C.red, alignItems: 'center', justifyContent: 'center' },
  name: { color: C.white, fontSize: 18, fontWeight: '900' },
  email: { color: 'rgba(255,255,255,0.66)', fontSize: 11, marginTop: 3 },
  memberBadge: { flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 9 },
  memberText: { color: '#B6E9CB', fontSize: 8, fontWeight: '900', letterSpacing: 0.8 },
  sectionTitle: { color: C.ink, fontSize: 16, fontWeight: '900', marginTop: 6 },
  card: { backgroundColor: C.white, borderRadius: 18, borderWidth: 1, borderColor: C.line, padding: 15, gap: 12 },
  locationTop: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  locationIcon: { width: 40, height: 40, borderRadius: 13, backgroundColor: C.red50, alignItems: 'center', justifyContent: 'center' },
  rowLabel: { color: C.muted, fontSize: 8.5, fontWeight: '900', letterSpacing: 0.7 },
  locationValue: { color: C.ink, fontSize: 15, fontWeight: '900', marginTop: 3 },
  detectedBadge: { flexDirection: 'row', alignItems: 'center', gap: 5, backgroundColor: '#EAF7EF', borderRadius: 99, paddingHorizontal: 9, paddingVertical: 5 },
  greenDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: C.green },
  detectedText: { color: C.green, fontSize: 8, fontWeight: '900' },
  addressText: { color: C.ink2, fontSize: 12, lineHeight: 18, paddingLeft: 2 },
  changeLocation: { flexDirection: 'row', alignItems: 'center', gap: 4, alignSelf: 'flex-start' },
  changeLocationText: { color: C.red, fontSize: 11, fontWeight: '900' },
  contactRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  contactIcon: { width: 38, height: 38, borderRadius: 12, backgroundColor: C.bgSoft, alignItems: 'center', justifyContent: 'center' },
  contactValue: { color: C.ink, fontSize: 14, fontWeight: '800', marginTop: 3 },
  statusBadge: { flexDirection: 'row', alignItems: 'center', gap: 5, alignSelf: 'flex-start', paddingHorizontal: 8, paddingVertical: 4, borderRadius: 99, marginTop: 6 },
  verifiedBadge: { backgroundColor: '#EAF7EF' },
  unverifiedBadge: { backgroundColor: '#FFF3D8' },
  statusText: { fontSize: 10, fontWeight: '900' },
  addButton: { backgroundColor: C.red50, borderRadius: 10, paddingHorizontal: 13, paddingVertical: 9 },
  addText: { color: C.red, fontSize: 11, fontWeight: '900' },
  phoneForm: { backgroundColor: '#F7F7F8', borderRadius: 14, padding: 12, gap: 9 },
  formTitle: { color: C.ink, fontSize: 13, fontWeight: '900' },
  formHint: { color: C.muted, fontSize: 11 },
  input: { height: 48, borderRadius: 12, borderWidth: 1, borderColor: C.line, backgroundColor: C.white, color: C.ink, paddingHorizontal: 12, fontSize: 15 },
  resend: { color: C.red, fontSize: 11, fontWeight: '800', textAlign: 'center', paddingVertical: 5 },
  separator: { height: 1, backgroundColor: C.line },
  infoRow: { flexDirection: 'row', alignItems: 'center', gap: 11, paddingVertical: 3 },
  infoValue: { color: C.ink, fontSize: 12, fontWeight: '700', marginTop: 3 },
});
