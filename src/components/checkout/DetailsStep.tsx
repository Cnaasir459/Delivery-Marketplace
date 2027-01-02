import React from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import type { Restaurant } from '../../data/types';
import type { CheckoutDetails } from '../../lib/checkout';
import { formatSomaliPhoneInput } from '../../lib/phone';
import { C } from '../../theme';
import { Button } from '../Button';
import { Icon } from '../Icon';
import { AddressPinPicker, type MapPinCoordinate } from '../AddressPinPicker';

type DetailKey = keyof CheckoutDetails;

interface FieldProps {
  fieldKey: string;
  label: string;
  small?: string;
  value: string;
  error?: string;
  placeholder?: string;
  onChange: (v: string) => void;
  full?: boolean;
  keyboardType?: 'default' | 'phone-pad' | 'email-address';
  maxLength?: number;
  multiline?: boolean;
  hint?: string;
  testID?: string;
}

export function Field({
  fieldKey,
  label,
  small,
  value,
  error,
  placeholder,
  onChange,
  full,
  keyboardType,
  maxLength,
  multiline,
  hint,
  testID,
}: FieldProps) {
  return (
    <View style={[styles.field, full && { flexBasis: '100%' }]}>
      <Text style={styles.label}>
        {label}
        {small ? <Text style={styles.small}> {small}</Text> : null}
      </Text>
      <TextInput
        testID={testID || 'co-' + fieldKey}
        accessibilityLabel={label}
        value={value}
        onChangeText={onChange}
        placeholder={placeholder}
        placeholderTextColor="#8A8A8A"
        keyboardType={keyboardType || 'default'}
        inputMode={keyboardType === 'phone-pad' ? 'tel' : undefined}
        autoCapitalize={keyboardType === 'phone-pad' || keyboardType === 'email-address' ? 'none' : 'words'}
        autoCorrect={false}
        maxLength={maxLength}
        multiline={multiline}
        textAlignVertical={multiline ? 'top' : 'center'}
        style={[styles.input, multiline && styles.textarea, error ? styles.inputError : null]}
      />
      {error ? (
        <Text testID={'err-' + fieldKey} style={styles.error} accessibilityRole="alert">
          {error}
        </Text>
      ) : hint ? (
        <Text style={styles.hint}>{hint}</Text>
      ) : null}
    </View>
  );
}

interface Props {
  details: CheckoutDetails;
  errors: Record<string, string>;
  pickup: boolean;
  restaurant: Restaurant;
  onChange: (key: DetailKey, value: string) => void;
  onDropoff: (value: 'hand' | 'leave') => void;
  onAutofill: () => void;
  onNext: () => void;
  onBack: () => void;
  nextLabel?: string;
  deliveryPin?: MapPinCoordinate | null;
  onDeliveryPinChange?: (coordinate: MapPinCoordinate) => void;
  onDetectLocation?: () => void;
  detectingLocation?: boolean;
}

export function DetailsStep({ details, errors, pickup, restaurant, onChange, onDropoff, onAutofill, onNext, onBack, nextLabel, deliveryPin = null, onDeliveryPinChange, onDetectLocation, detectingLocation = false }: Props) {
  const F = (key: DetailKey, label: string, opts: Partial<FieldProps> = {}) => (
    <Field
      fieldKey={key}
      label={label}
      value={details[key]}
      error={errors[key]}
      onChange={(v) => onChange(key, key === 'phone' ? formatSomaliPhoneInput(v) : v)}
      {...opts}
    />
  );

  return (
    <View>
      <Text style={styles.title} testID="co-title">
        {pickup ? 'Pickup details' : 'Delivery details'}
      </Text>
      <Text style={styles.sub}>
        {pickup
          ? 'Tell us who is picking up the order at ' + restaurant.name + '.'
          : 'Where should we deliver your order?'}
      </Text>

      <View style={styles.demoFill}>
        <Text style={styles.demoText}>In a hurry? Fill this step with sample data. Demo Kitchen sends a test order to the dasher queue; no money is charged.</Text>
        <Pressable onPress={onAutofill} accessibilityRole="button" testID="co-autofill-1" hitSlop={6}>
          <Text style={styles.link}>Autofill demo details</Text>
        </Pressable>
      </View>

      {pickup ? (
        <View style={styles.pickupBox}>
          <Icon name="pin" size={19} color={C.ink} />
          <View style={{ flex: 1 }}>
            <Text style={styles.pickupTitle}>{restaurant.name}</Text>
            <Text style={styles.pickupText}>{restaurant.address}</Text>
            <Text style={styles.pickupText}>
              Pickup in {restaurant.etaMin}–{restaurant.etaMax} min · We'll text you when it's ready.
            </Text>
          </View>
        </View>
      ) : null}

      <View style={styles.grid}>
        {F('name', 'Full name', { placeholder: 'Amina Hassan' })}
        {F('phone', 'Phone number', {
          placeholder: '061 234 5678',
          keyboardType: 'phone-pad',
          maxLength: 16,
          hint: "Somali mobile number — we'll text you about your order.",
        })}
        {!pickup ? (
          <>
            {F('address', 'Street address / neighborhood', { placeholder: 'Road 1, Jigjiga Yar', full: true })}
            {F('apt', 'Apt / House no.', { placeholder: 'Apt 4', small: '(optional)' })}
            {F('city', 'City', { placeholder: 'Hargeisa' })}
            {F('state', 'Region / State', { placeholder: 'Maroodi Jeex' })}
          </>
        ) : null}
      </View>

      {!pickup ? (
        <View style={styles.pinSection}>
          <Text style={styles.optTitle}>Pin your exact delivery location</Text>
          <Text style={styles.pinHint}>We detect your location and place the pin automatically. Move the map and tap only if you need to correct the exact building or entrance.</Text>
          <Pressable
            testID="co-detect-location"
            accessibilityRole="button"
            disabled={detectingLocation}
            onPress={onDetectLocation}
            style={[styles.detectLocationButton, detectingLocation && { opacity: 0.65 }]}
          >
            <Icon name="location-arrow" size={16} color={C.redInk} />
            <Text style={styles.detectLocationText}>
              {detectingLocation ? 'Detecting current location…' : 'Use my current location'}
            </Text>
          </Pressable>
          <AddressPinPicker city={details.city} value={deliveryPin} onChange={(coordinate) => onDeliveryPinChange?.(coordinate)} />
          <Text style={[styles.pinCoordinates, !deliveryPin && styles.pinMissing]}>
            {deliveryPin
              ? deliveryPin.latitude.toFixed(6) + ', ' + deliveryPin.longitude.toFixed(6)
              : 'Location not detected — tap the map to place your delivery pin'}
          </Text>
        </View>
      ) : null}

      {!pickup ? (
        <View style={styles.optGroup}>
          <Text style={styles.optTitle}>Drop-off preference</Text>
          <View style={styles.pills}>
            {(
              [
                { key: 'hand', label: 'Hand it to me', icon: 'user' },
                { key: 'leave', label: 'Leave it at my door', icon: 'bag' },
              ] as const
            ).map((o) => {
              const active = details.dropoff === o.key;
              return (
                <Pressable
                  key={o.key}
                  testID={'dropoff-' + o.key}
                  accessibilityRole="button"
                  accessibilityState={{ selected: active }}
                  onPress={() => onDropoff(o.key)}
                  style={[styles.pill, active && styles.pillActive]}
                >
                  <Icon name={o.icon} size={15} color={active ? C.white : C.ink2} />
                  <Text style={[styles.pillText, active && { color: C.white }]}>{o.label}</Text>
                </Pressable>
              );
            })}
          </View>
        </View>
      ) : null}

      <View style={styles.noteField}>
        <Text style={styles.label}>
          {pickup ? 'Notes for the restaurant' : 'Delivery instructions'} <Text style={styles.small}>(optional)</Text>
        </Text>
        <TextInput
          testID="co-instructions"
          accessibilityLabel={pickup ? 'Notes for the restaurant' : 'Delivery instructions'}
          value={details.instructions}
          onChangeText={(v) => onChange('instructions', v)}
          maxLength={160}
          multiline
          placeholder={pickup ? 'e.g. Extra napkins, no cutlery' : 'e.g. Gate code 1234, call when you arrive'}
          placeholderTextColor="#8A8A8A"
          textAlignVertical="top"
          style={[styles.input, styles.textarea]}
        />
      </View>

      <View style={styles.actions}>
        <Button testID="co-back" label="Back to cart" variant="outline" icon="arrow-left" onPress={onBack} />
        <Button testID="co-next" label={nextLabel || 'Continue to payment'} rightIcon="arrow-right" size="lg" onPress={onNext} style={{ flexGrow: 1 }} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  title: { fontSize: 25, fontWeight: '900', letterSpacing: -0.5, color: C.ink, lineHeight: 31 },
  sub: { fontSize: 14, color: C.muted, lineHeight: 21, marginTop: 6 },
  demoFill: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 8,
    backgroundColor: C.bgSoft,
    borderRadius: 12,
    paddingVertical: 10,
    paddingHorizontal: 12,
    marginTop: 14,
    marginBottom: 16,
  },
  demoText: { fontSize: 12.5, color: '#555', flexShrink: 1, lineHeight: 18 },
  link: { color: C.redInk, fontWeight: '800', fontSize: 12.5, textDecorationLine: 'underline' },
  pickupBox: {
    flexDirection: 'row',
    gap: 10,
    alignItems: 'flex-start',
    borderWidth: 1.5,
    borderColor: C.line,
    borderRadius: 14,
    padding: 13,
    marginBottom: 16,
    backgroundColor: '#FCFCFC',
  },
  pickupTitle: { fontWeight: '800', fontSize: 14.5, color: C.ink, marginBottom: 2 },
  pickupText: { fontSize: 13, color: '#555', lineHeight: 19 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 14 },
  field: { flexGrow: 1, flexBasis: '46%', minWidth: 150 },
  label: { fontSize: 12.5, fontWeight: '800', color: '#2B2B2B', marginBottom: 6 },
  small: { fontWeight: '500', color: C.muted, fontSize: 12 },
  input: {
    height: 48,
    borderWidth: 1.5,
    borderColor: C.line,
    borderRadius: 12,
    paddingHorizontal: 13,
    fontSize: 15.5,
    color: C.ink,
    backgroundColor: C.white,
    outlineStyle: 'none',
  } as object,
  inputError: { borderColor: '#D93025', backgroundColor: '#FFF9F8' },
  textarea: { height: 84, paddingTop: 11, paddingBottom: 11, lineHeight: 21 },
  error: { color: '#B3261E', fontSize: 12.5, fontWeight: '600', marginTop: 5, lineHeight: 17 },
  hint: { color: C.muted, fontSize: 12, marginTop: 5, lineHeight: 17 },
  pinSection: { marginTop: 18, gap: 8 },
  detectLocationButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    minHeight: 42,
    borderRadius: 11,
    borderWidth: 1.2,
    borderColor: C.red,
    backgroundColor: C.red50,
  },
  detectLocationText: { color: C.redInk, fontSize: 12.5, fontWeight: '800' },
  pinHint: { color: C.muted, fontSize: 11, lineHeight: 16 },
  pinCoordinates: { color: C.ink, fontSize: 10, fontWeight: '800' },
  pinMissing: { color: C.red },
  optGroup: { marginTop: 18 },
  optTitle: { fontSize: 13.5, fontWeight: '800', color: C.ink, marginBottom: 9 },
  pills: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderWidth: 1.5,
    borderColor: C.line,
    borderRadius: 999,
    paddingVertical: 9,
    paddingHorizontal: 14,
    backgroundColor: C.white,
  },
  pillActive: { backgroundColor: C.ink, borderColor: C.ink },
  pillText: { fontSize: 13.5, fontWeight: '700', color: C.ink2 },
  noteField: { marginTop: 16 },
  actions: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 10, marginTop: 20 },
});
