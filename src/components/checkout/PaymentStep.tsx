import React from 'react';
import { Pressable, StyleSheet, Text, TextInput, View, useWindowDimensions } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import type { Provider } from '../../data/types';
import { money } from '../../lib/format';
import { DEMO_PIN, type PaymentState } from '../../lib/payment';
import { formatSomaliPhoneInput } from '../../lib/phone';
import { C } from '../../theme';
import { Button } from '../Button';
import { Icon } from '../Icon';

interface Props {
  payment: PaymentState;
  errors: Record<string, string>;
  providers: Record<string, Provider>;
  providerOrder: string[];
  totals: { total: number };
  onPickProvider: (id: string) => void;
  onPhoneChange: (raw: string) => void;
  onRemember: (value: boolean) => void;
  onAutofill: () => void;
  onBack: () => void;
  onNext: () => void;
}

/** Step 2: choose a simulated mobile-money wallet and enter the paying number. */
export function PaymentStep({
  payment,
  errors,
  providers,
  providerOrder,
  totals,
  onPickProvider,
  onPhoneChange,
  onRemember,
  onAutofill,
  onBack,
  onNext,
}: Props) {
  const { width } = useWindowDimensions();
  const stackCards = width < 560;
  const prov = providers[payment.provider] || providers.evc;

  return (
    <View>
      <Text style={styles.title} testID="co-title">
        Review &amp; pay
      </Text>
      <Text style={styles.sub}>
        Check your order and total, then pay with mobile money. Choose a provider, enter the phone number linked to your
        wallet and approve the prompt on your phone.
      </Text>

      <View style={styles.due}>
        <View style={styles.dueLeft}>
          <Text style={styles.dueLabel}>Total due now</Text>
          <Text style={styles.dueAmount} testID="co-due-amount">
            {money(totals.total)}
          </Text>
        </View>
        <View style={styles.dueNote}>
          <Icon name="lock" size={15} color="#8a4a3c" />
          <Text style={styles.dueNoteText}>USD · secured by {prov.name}</Text>
        </View>
      </View>

      <View style={styles.optGroup}>
        <View style={styles.optTitleRow}>
          <View style={styles.numBadge}>
            <Text style={styles.numBadgeText}>1</Text>
          </View>
          <Text style={styles.optTitle}>Choose a mobile money provider</Text>
        </View>
        <View style={[styles.payGrid, stackCards && { flexDirection: 'column' }]} accessibilityRole="radiogroup">
          {providerOrder.map((id) => {
            const pr = providers[id];
            if (!pr) return null;
            const active = payment.provider === id;
            return (
              <Pressable
                key={id}
                testID={'provider-' + id}
                accessibilityRole="radio"
                accessibilityState={{ checked: active }}
                accessibilityLabel={pr.name + ', ' + pr.network + ', dial ' + pr.ussd}
                onPress={() => onPickProvider(id)}
                style={[
                  styles.payCard,
                  stackCards && { flex: undefined },
                  active && { borderColor: pr.color, backgroundColor: pr.accent },
                ]}
              >
                <LinearGradient
                  colors={[pr.color, pr.color2]}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 1 }}
                  style={styles.payLogo}
                >
                  <Text style={styles.payLogoText}>{pr.mark}</Text>
                </LinearGradient>
                <View style={{ flex: 1, minWidth: 0 }}>
                  <Text style={styles.payName} numberOfLines={1}>
                    {pr.name}
                  </Text>
                  <Text style={styles.payNet} numberOfLines={1}>
                    {pr.network}
                  </Text>
                  <View style={styles.payUssdRow}>
                    <Icon name="phone" size={12} color={pr.color} />
                    <Text style={[styles.payUssd, { color: pr.color }]} numberOfLines={1}>
                      Dial {pr.ussd}
                    </Text>
                  </View>
                </View>
                <View style={[styles.payRadio, active && { backgroundColor: pr.color, borderColor: pr.color }]}>
                  {active ? <Icon name="check" size={12} color={C.white} /> : null}
                </View>
              </Pressable>
            );
          })}
        </View>
        {errors.provider ? <Text style={styles.error}>{errors.provider}</Text> : null}
      </View>

      <View style={styles.payForm}>
        <View style={styles.optTitleRow}>
          <View style={styles.numBadge}>
            <Text style={styles.numBadgeText}>2</Text>
          </View>
          <Text style={styles.optTitle}>Enter your {prov.name} number</Text>
        </View>
        <View style={[styles.phoneField, { borderColor: errors.phone ? '#D93025' : C.line }, errors.phone && { backgroundColor: '#FFF9F8' }]}>
          <View style={styles.phonePrefix}>
            <Icon name="phone" size={17} color={C.muted} />
            <Text style={styles.phonePrefixText}>+252</Text>
          </View>
          <TextInput
            testID="co-phone"
            accessibilityLabel={prov.name + ' mobile money number'}
            value={payment.phone}
            onChangeText={(v) => onPhoneChange(formatSomaliPhoneInput(v))}
            placeholder={'0' + prov.prefix + ' 234 5678'}
            placeholderTextColor="#8A8A8A"
            keyboardType="phone-pad"
            inputMode="tel"
            autoCapitalize="none"
            autoCorrect={false}
            maxLength={16}
            style={styles.phoneInput}
          />
        </View>
        {errors.phone ? (
          <Text testID="err-phone" style={styles.error} accessibilityRole="alert">
            {errors.phone}
          </Text>
        ) : (
          <Text style={styles.hint}>
            {prov.name} numbers start with <Text style={styles.b}>0{prov.prefix}</Text> · {prov.network}. You can also type
            +252{prov.prefix}…
          </Text>
        )}
      </View>

      <Pressable
        testID="co-remember"
        accessibilityRole="checkbox"
        accessibilityState={{ checked: payment.remember }}
        accessibilityLabel="Remember this number for next time"
        onPress={() => onRemember(!payment.remember)}
        style={[styles.remember, payment.remember && { borderColor: C.red, backgroundColor: C.red50 }]}
      >
        <View style={[styles.checkbox, payment.remember && { backgroundColor: C.red, borderColor: C.red }]}>
          {payment.remember ? <Icon name="check" size={12} color={C.white} /> : null}
        </View>
        <Text style={styles.rememberText}>
          Remember this number for next time{' '}
          <Text style={styles.rememberSmall}>(demo only — stored on this device)</Text>
        </Text>
      </Pressable>

      <View style={styles.demoFill}>
        <Text style={styles.demoText}>
          Test mode: the demo PIN is <Text style={styles.b}>{DEMO_PIN}</Text> on the next step. No real money moves.
        </Text>
        <Pressable onPress={onAutofill} accessibilityRole="button" testID="co-autofill-2" hitSlop={6}>
          <Text style={styles.link}>Autofill demo number</Text>
        </Pressable>
      </View>

      <View style={styles.how}>
        {[
          ['Request', 'we trigger a ' + prov.name + ' payment prompt for your phone.'],
          ['Approve', 'check the amount, then enter your 4-digit PIN on your phone.'],
          ['Verified', 'the payment is confirmed and your order is placed instantly.'],
        ].map(([lead, rest], i) => (
          <View key={lead} style={styles.howRow}>
            <View style={styles.howNum}>
              <Text style={styles.howNumText}>{i + 1}</Text>
            </View>
            <Text style={styles.howText}>
              <Text style={styles.b}>{lead}</Text> — {rest}
            </Text>
          </View>
        ))}
      </View>

      <View style={styles.actions}>
        <Button testID="co-back" label="Back" variant="outline" icon="arrow-left" onPress={onBack} />
        <Button
          testID="co-next"
          label={'Pay ' + money(totals.total) + ' with ' + prov.name}
          icon="lock"
          size="lg"
          onPress={onNext}
          style={{ flexGrow: 1, flexBasis: 250 }}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  title: { fontSize: 25, fontWeight: '900', letterSpacing: -0.5, color: C.ink, lineHeight: 31 },
  sub: { fontSize: 14, color: C.muted, lineHeight: 21, marginTop: 6 },
  due: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    backgroundColor: '#FFF3EC',
    borderWidth: 1.5,
    borderColor: '#FFDCCB',
    borderRadius: 16,
    paddingVertical: 12,
    paddingHorizontal: 15,
    marginTop: 14,
    marginBottom: 18,
  },
  dueLeft: { flexDirection: 'row', alignItems: 'baseline', gap: 10, flexWrap: 'wrap' },
  dueLabel: { fontSize: 12, fontWeight: '800', letterSpacing: 0.6, color: '#9C3A26' },
  dueAmount: { fontSize: 28, fontWeight: '900', letterSpacing: -0.7, color: C.ink },
  dueNote: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  dueNoteText: { fontSize: 12, fontWeight: '700', color: '#8a4a3c' },
  optGroup: { marginBottom: 18 },
  optTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 10 },
  numBadge: { width: 22, height: 22, borderRadius: 11, backgroundColor: C.ink, alignItems: 'center', justifyContent: 'center' },
  numBadgeText: { color: C.white, fontSize: 12, fontWeight: '800' },
  optTitle: { fontSize: 13.5, fontWeight: '800', color: C.ink, flexShrink: 1 },
  payGrid: { flexDirection: 'row', gap: 10 },
  payCard: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderWidth: 1.5,
    borderColor: C.line,
    borderRadius: 14,
    paddingVertical: 11,
    paddingHorizontal: 11,
    backgroundColor: C.white,
    minWidth: 0,
  },
  payLogo: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  payLogoText: { color: C.white, fontWeight: '900', fontSize: 19 },
  payName: { fontWeight: '900', fontSize: 14.5, color: C.ink },
  payNet: { fontSize: 11.5, color: C.muted, fontWeight: '700' },
  payUssdRow: { flexDirection: 'row', alignItems: 'center', gap: 3, marginTop: 2 },
  payUssd: { fontSize: 11.5, fontWeight: '800' },
  payRadio: {
    position: 'absolute',
    top: 8,
    right: 8,
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 2,
    borderColor: '#d5d5d5',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: C.white,
  },
  payForm: { marginTop: 2 },
  phoneField: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 52,
    borderWidth: 1.5,
    borderRadius: 12,
    backgroundColor: C.white,
    overflow: 'hidden',
  },
  phonePrefix: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    height: '100%',
    paddingHorizontal: 12,
    backgroundColor: C.bgSoft,
    borderRightWidth: 1,
    borderRightColor: C.line,
  },
  phonePrefixText: { fontWeight: '800', fontSize: 14, color: '#333' },
  phoneInput: {
    flex: 1,
    height: '100%',
    fontSize: 16.5,
    fontWeight: '700',
    letterSpacing: 0.3,
    paddingHorizontal: 13,
    color: C.ink,
    outlineStyle: 'none',
  } as object,
  error: { color: '#B3261E', fontSize: 12.5, fontWeight: '600', marginTop: 6, lineHeight: 17 },
  hint: { color: C.muted, fontSize: 12, marginTop: 6, lineHeight: 17 },
  b: { fontWeight: '800', color: '#333' },
  remember: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderWidth: 1.5,
    borderColor: C.line,
    borderRadius: 12,
    paddingVertical: 11,
    paddingHorizontal: 12,
    marginTop: 12,
    backgroundColor: C.white,
  },
  checkbox: {
    width: 19,
    height: 19,
    borderRadius: 5,
    borderWidth: 2,
    borderColor: '#C4C4C4',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  rememberText: { flex: 1, fontSize: 13.5, fontWeight: '600', color: C.ink, lineHeight: 19 },
  rememberSmall: { color: C.muted, fontWeight: '500', fontSize: 12 },
  demoFill: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 8,
    backgroundColor: C.bgSoft,
    borderRadius: 12,
    paddingVertical: 10,
    paddingHorizontal: 12,
    marginTop: 12,
  },
  demoText: { fontSize: 12.5, color: '#555', flexShrink: 1, lineHeight: 18 },
  link: { color: C.redInk, fontWeight: '800', fontSize: 12.5, textDecorationLine: 'underline' },
  how: { marginTop: 16, gap: 8 },
  howRow: { flexDirection: 'row', gap: 9, alignItems: 'flex-start' },
  howNum: {
    width: 21,
    height: 21,
    borderRadius: 11,
    backgroundColor: C.bgSoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 1,
  },
  howNumText: { fontSize: 11.5, fontWeight: '800', color: '#444' },
  howText: { flex: 1, fontSize: 13, color: '#4a4a4a', lineHeight: 19 },
  actions: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 10, marginTop: 20 },
});
