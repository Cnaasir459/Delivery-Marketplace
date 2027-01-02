import React, { useEffect, useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { currentCity, locationFromSaved, locationFromSuggestion, townsFor } from '../lib/location';
import { useApp } from '../store/AppContext';
import { C } from '../theme';
import { Icon } from './Icon';
import { Segmented } from './Controls';
import { Sheet } from './Sheet';

export function LocationSheet() {
  const { catalog, location, browseLocation, overlay, applyLocation, applyBrowseLocation, closeOverlay, savedAddresses, saveAddress, language, refreshLocation } = useApp();
  const browsing = overlay?.type === 'location' && overlay.purpose === 'browse';
  const activeLocation = browsing ? browseLocation : location;
  const insets = useSafeAreaInsets();
  const [mode, setMode] = useState<'delivery' | 'pickup'>(activeLocation.mode);
  const [cityId, setCityId] = useState(activeLocation.cityId);
  const [townId, setTownId] = useState(activeLocation.townId);

  useEffect(() => {
    setMode(activeLocation.mode);
    setCityId(activeLocation.cityId);
    setTownId(activeLocation.townId);
  }, [activeLocation.cityId, activeLocation.mode, activeLocation.townId]);

  const commitLocation = (next: Parameters<typeof applyLocation>[0]) => {
    if (browsing) applyBrowseLocation(next);
    else applyLocation(next);
  };
  const [query, setQuery] = useState('');
  const [manualAddress, setManualAddress] = useState('');
  const [manualApt, setManualApt] = useState('');
  const [manualLabel, setManualLabel] = useState(language === 'so' ? 'Hoyga' : 'Home');
  const [manualError, setManualError] = useState('');
  const [detectingLocation, setDetectingLocation] = useState(false);

  const delivery = mode === 'delivery';
  const q = query.trim().toLowerCase();
  const city = currentCity(catalog, { cityId });
  const towns = townsFor(catalog, cityId);

  const cities = catalog.CITIES.filter(
    (c) => !q || (c.name + ' ' + c.state + ' ' + c.zip).toLowerCase().indexOf(q) !== -1
  );

  const selectCity = (id: string) => {
    setCityId(id);
    setTownId('');
    // Keep the sheet open so the customer can choose a town or district
    // before confirming the new browsing location.
  };

  const confirmCity = () => {
    const selected = catalog.CITIES.find((item) => item.id === cityId);
    if (!selected) return;
    const town = towns.find((item) => item.id === townId);
    commitLocation({
      mode,
      cityId: selected.id,
      city: selected.name,
      town: town?.name || '',
      townId: town?.id || '',
      state: selected.state,
      zip: selected.zip,
      address: mode === 'delivery' ? [selected.name, town?.name].filter(Boolean).join(', ') : '',
      apt: '',
      label: town?.name || '',
    });
  };

  const selectTown = (id: string) => {
    setTownId(id);
  };
  const suggestions = q
    ? catalog.ADDRESS_SUGGESTIONS.filter((s) =>
        (s.address + ' ' + s.city + ' ' + s.state + ' ' + s.zip).toLowerCase().includes(q)
      ).slice(0, 6)
    : [];

  const onMode = (m: string) => {
    const next = m === 'pickup' ? 'pickup' : 'delivery';
    if (next === mode) return;
    setMode(next);
    setQuery('');
  };

  const pickTyped = () => {
    const c = currentCity(catalog, { cityId });
    commitLocation({
      mode: 'delivery',
      cityId: c.id,
      address: query.trim(),
      apt: '',
      city: c.name,
      town: '',
      townId: '',
      state: c.state,
      zip: c.zip,
      label: '',
    });
  };

  const detectMyLocation = async () => {
    if (detectingLocation) return;
    setDetectingLocation(true);
    try {
      await refreshLocation();
    } finally {
      setDetectingLocation(false);
    }
  };

  const saveManualAddress = () => {
    const address = manualAddress.trim();
    if (address.length < 5) {
      setManualError(language === 'so' ? 'Geli cinwaan dhammaystiran.' : 'Enter a complete address.');
      return;
    }
    const selected = catalog.CITIES.find((item) => item.id === cityId);
    if (!selected) return;
    const town = towns.find((item) => item.id === townId);
    const label = manualLabel.trim() || (language === 'so' ? 'Cinwaan kaydsan' : 'Saved address');
    saveAddress({
      label,
      icon: 'home',
      address,
      apt: manualApt.trim(),
      city: selected.name,
      state: selected.state,
      zip: selected.zip,
      cityId: selected.id,
    });
    commitLocation({
      mode: 'delivery',
      cityId: selected.id,
      city: selected.name,
      town: town?.name || '',
      townId: town?.id || '',
      state: selected.state,
      zip: selected.zip,
      address,
      apt: manualApt.trim(),
      label,
    });
  };

  const cityGrid = (
    <ScrollView
      nestedScrollEnabled
      showsVerticalScrollIndicator
      style={styles.cityScroll}
      contentContainerStyle={styles.cityGrid}
    >
      {cities.length ? (
        <View style={styles.cityGrid}>
          {cities.map((c) => {
            const active = c.id === cityId;
            return (
              <Pressable
                key={c.id}
                testID={'city-' + c.id}
                accessibilityRole="button"
                accessibilityLabel={c.name + ', ' + c.state}
                onPress={() => selectCity(c.id)}
                style={({ pressed }) => [styles.cityBtn, active && styles.cityBtnActive, pressed && { opacity: 0.8 }]}
              >
                <Text style={styles.cityEmoji}>{c.emoji}</Text>
                <Text style={[styles.cityText, active && { color: C.redInk }]} numberOfLines={2}>
                  {c.name}, {c.state}
                </Text>
              </Pressable>
            );
          })}
        </View>
      ) : (
        <Text style={styles.noMatch}>No cities match "{query.trim()}". Try Hargeisa, Mogadishu or Berbera.</Text>
      )}
    </ScrollView>
  );

  return (
    <Modal visible transparent animationType="slide" onRequestClose={closeOverlay} statusBarTranslucent>
      <Sheet
        testID="location-sheet"
        title={language === 'so' ? 'Dooro goobtaada' : 'Choose your location'}
        titleTestID="location-title"
        onClose={closeOverlay}
        maxWidth={580}
      >
      <ScrollView
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 22 }]}
      >
        <Segmented
          options={[
            { key: 'delivery', label: language === 'so' ? 'Gaarsiin' : 'Delivery', icon: 'scooter' },
            { key: 'pickup', label: language === 'so' ? 'Qaado' : 'Pickup', icon: 'bag' },
          ]}
          value={mode}
          onChange={onMode}
          testIDPrefix="loc-mode"
        />
        <View style={styles.search}>
          <Icon name="search" size={19} color={C.muted} />
          <TextInput
            testID="loc-search"
            accessibilityLabel="Search for an address or city"
            value={query}
            onChangeText={setQuery}
            placeholder={delivery ? (language === 'so' ? 'Geli cinwaan ama magaalo' : 'Enter a delivery address or city') : (language === 'so' ? 'Raadi magaalo ama xaafad' : 'Search for a city or neighborhood')}
            placeholderTextColor="#8A8A8A"
            autoCapitalize="none"
            autoCorrect={false}
            style={styles.searchInput}
          />
          {query ? (
            <Pressable onPress={() => setQuery('')} hitSlop={8} accessibilityLabel="Clear search">
              <Icon name="close" size={15} color={C.ink2} />
            </Pressable>
          ) : null}
        </View>

        {delivery ? (
          <>
            {!browsing ? (
              <Pressable
                testID="loc-use-current"
                accessibilityRole="button"
                disabled={detectingLocation}
                onPress={() => void detectMyLocation()}
                style={[styles.detectButton, detectingLocation && { opacity: 0.65 }]}
              >
                <Icon name="location-arrow" size={18} color={C.red} />
                <Text style={styles.detectButtonText}>
                  {detectingLocation
                    ? (language === 'so' ? 'Goobta waa la ogaanayaa…' : 'Detecting your location…')
                    : (language === 'so' ? 'Isticmaal goobtayda hadda' : 'Use my current location')}
                </Text>
              </Pressable>
            ) : null}
            {!q ? (
              <>
                <Text style={styles.sectionLabel}>{language === 'so' ? 'Cinwaanada kaydsan' : 'Saved addresses'}</Text>
                {[...savedAddresses, ...catalog.SAVED_ADDRESSES].filter((a, index, list) => list.findIndex((x) => x.address === a.address && x.cityId === a.cityId) === index).map((a) => {
                  const active =
                    activeLocation.mode === 'delivery' && activeLocation.address === a.address && activeLocation.cityId === a.cityId;
                  const loc = locationFromSaved(catalog, a.id);
                  return (
                    <Pressable
                      key={a.id}
                      testID={'loc-saved-' + a.id}
                      accessibilityRole="button"
                      onPress={() => {
                        if (loc) commitLocation(loc);
                        else commitLocation({
                          mode: 'delivery',
                          cityId: a.cityId,
                          city: a.city,
                          town: '',
                          townId: '',
                          state: a.state,
                          zip: a.zip,
                          address: a.address,
                          apt: a.apt,
                          label: a.label,
                        });
                      }}
                      style={({ pressed }) => [styles.savedItem, active && styles.savedActive, pressed && { opacity: 0.8 }]}
                    >
                      <View style={styles.savedIcon}>
                        <Icon name={a.icon} size={19} color={C.ink} />
                      </View>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.savedTitle}>{a.label}</Text>
                        <Text style={styles.savedAddr}>
                          {a.address}
                          {a.apt ? ', ' + a.apt : ''} · {a.city}, {a.state}
                          {a.zip ? ' ' + a.zip : ''}
                        </Text>
                      </View>
                      <Icon name="chevron-right" size={18} color={C.muted} />
                    </Pressable>
                  );
                })}
              </>
            ) : null}

            <Text style={styles.sectionLabel}>{language === 'so' ? 'Geli cinwaan gacanta' : 'Enter an address manually'}</Text>
            <View style={styles.manualCard}>
              <TextInput value={manualLabel} onChangeText={setManualLabel} placeholder={language === 'so' ? 'Magaca cinwaanka' : 'Address label'} placeholderTextColor={C.muted} style={styles.manualInput} />
              <TextInput value={manualAddress} onChangeText={(text) => { setManualAddress(text); setManualError(''); }} placeholder={language === 'so' ? 'Waddada, xaafadda, guri' : 'Street, neighborhood, building'} placeholderTextColor={C.muted} style={[styles.manualInput, styles.manualAddress]} multiline />
              <TextInput value={manualApt} onChangeText={setManualApt} placeholder={language === 'so' ? 'Dhismaha / dabaqa (ikhtiyaari)' : 'Building / apartment (optional)'} placeholderTextColor={C.muted} style={styles.manualInput} />
              {manualError ? <Text style={styles.manualError}>{manualError}</Text> : null}
              <Pressable onPress={saveManualAddress} accessibilityRole="button" style={styles.saveAddressBtn}>
                <Icon name="check" size={17} color={C.white} />
                <Text style={styles.saveAddressText}>{language === 'so' ? 'Kaydi cinwaanka' : 'Save and use address'}</Text>
              </Pressable>
            </View>

            {q ? (
              <>
                <Text style={styles.sectionLabel}>{suggestions.length ? 'Suggested addresses' : 'Use this address'}</Text>
                {suggestions.map((s) => {
                  const idx = catalog.ADDRESS_SUGGESTIONS.indexOf(s);
                  return (
                    <Pressable
                      key={idx}
                      testID={'loc-suggestion-' + idx}
                      accessibilityRole="button"
                      onPress={() => {
                        const loc = locationFromSuggestion(catalog, idx);
                        if (loc) commitLocation(loc);
                      }}
                      style={({ pressed }) => [styles.suggestItem, pressed && { opacity: 0.75 }]}
                    >
                      <Icon name="pin" size={19} color={C.ink2} />
                      <View style={{ flex: 1 }}>
                        <Text style={styles.suggestTitle}>{s.address}</Text>
                        <Text style={styles.suggestSub}>
                          {s.city}, {s.state}
                          {s.zip ? ' ' + s.zip : ''}
                        </Text>
                      </View>
                    </Pressable>
                  );
                })}
                {q.length >= 4 ? (
                  <Pressable testID="loc-use-typed" accessibilityRole="button" onPress={pickTyped} style={styles.suggestItem}>
                    <Icon name="location-arrow" size={19} color={C.red} />
                    <View style={{ flex: 1 }}>
                      <Text style={styles.suggestTitle}>Use "{query.trim()}"</Text>
                      <Text style={styles.suggestSub}>
                        {city.name}, {city.state} {city.zip}
                      </Text>
                    </View>
                  </Pressable>
                ) : null}
              </>
            ) : null}

            <Text style={styles.sectionLabel}>{language === 'so' ? (q ? 'Ama raadi magaalo' : 'Magaalooyinka caanka ah') : (q ? 'Or browse a city' : 'Popular cities')}</Text>
            {cityGrid}
            {towns.length ? (
              <>
                <Text style={styles.sectionLabel}>{language === 'so' ? 'Dooro degmo ama xaafad ku taal ' : 'Choose a town or district in '}{city.name}</Text>
                <View style={styles.townGrid}>
                  {towns.map((town) => (
                    <Pressable
                      key={town.id}
                      onPress={() => selectTown(town.id)}
                      accessibilityRole="button"
                      accessibilityState={{ selected: town.id === townId }}
                      style={[styles.townChip, town.id === townId && styles.townChipActive]}
                    >
                      <Text style={[styles.townText, town.id === townId && styles.townTextActive]}>{town.name}</Text>
                    </Pressable>
                  ))}
                </View>
              </>
            ) : null}
            <Pressable onPress={confirmCity} accessibilityRole="button" style={styles.confirmLocation}>
              <Text style={styles.confirmLocationText}>{language === 'so' ? 'Isticmaal ' : 'Use '}{townId ? towns.find((item) => item.id === townId)?.name : city.name}</Text>
              <Icon name="chevron-right" size={18} color={C.white} />
            </Pressable>
          </>
        ) : (
          <>
            <Text style={styles.sectionLabel}>{q ? 'Matching cities' : 'Pick up near'}</Text>
            {cityGrid}
            {towns.length ? (
              <>
                <Text style={styles.sectionLabel}>Choose a town or district in {city.name}</Text>
                <View style={styles.townGrid}>
                  {towns.map((town) => (
                    <Pressable
                      key={town.id}
                      onPress={() => selectTown(town.id)}
                      accessibilityRole="button"
                      accessibilityState={{ selected: town.id === townId }}
                      style={[styles.townChip, town.id === townId && styles.townChipActive]}
                    >
                      <Text style={[styles.townText, town.id === townId && styles.townTextActive]}>{town.name}</Text>
                    </Pressable>
                  ))}
                </View>
              </>
            ) : null}
            <Pressable onPress={confirmCity} accessibilityRole="button" style={styles.confirmLocation}>
              <Text style={styles.confirmLocationText}>Use {townId ? towns.find((item) => item.id === townId)?.name : city.name}</Text>
              <Icon name="chevron-right" size={18} color={C.white} />
            </Pressable>
          </>
        )}

        <View style={styles.hint}>
          <Icon name="info" size={17} color={C.muted} />
          <Text style={styles.hintText}>
            {language === 'so' ? 'Dooro cinwaan kaydsan, meel la soo jeediyay, magaalo ama degmo si aad u cusboonaysiiso dukaamada kuu muuqda.' : 'Choose a saved address, suggestion, city or town to refresh the stores shown in your feed.'}
          </Text>
        </View>
      </ScrollView>
      </Sheet>
    </Modal>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: 20, paddingTop: 4 },
  detectButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 9,
    minHeight: 48,
    marginTop: 14,
    paddingHorizontal: 14,
    borderRadius: 13,
    borderWidth: 1.5,
    borderColor: C.red,
    backgroundColor: C.red50,
  },
  detectButtonText: { color: C.redInk, fontSize: 14, fontWeight: '800' },
  search: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderWidth: 1.5,
    borderColor: C.line,
    borderRadius: 14,
    height: 50,
    paddingHorizontal: 13,
    marginTop: 14,
    backgroundColor: C.white,
  },
  searchInput: { flex: 1, fontSize: 15.5, color: C.ink, paddingVertical: 0, outlineStyle: 'none' } as object,
  sectionLabel: {
    fontSize: 11.5,
    fontWeight: '800',
    letterSpacing: 0.6,
    textTransform: 'uppercase',
    color: C.muted,
    marginTop: 18,
    marginBottom: 9,
  },
  savedItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
    borderWidth: 1.5,
    borderColor: C.line,
    borderRadius: 14,
    padding: 11,
    marginBottom: 8,
    backgroundColor: C.white,
  },
  savedActive: { borderColor: C.red, backgroundColor: C.red50 },
  savedIcon: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: C.bgSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  savedTitle: { fontSize: 14.5, fontWeight: '800', color: C.ink },
  savedAddr: { fontSize: 12.5, color: C.muted, marginTop: 2, lineHeight: 17 },
  suggestItem: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    paddingVertical: 10,
    paddingHorizontal: 4,
    borderBottomWidth: 1,
    borderBottomColor: C.line2,
  },
  suggestTitle: { fontSize: 14.5, fontWeight: '700', color: C.ink },
  suggestSub: { fontSize: 12.5, color: C.muted, marginTop: 1 },
  cityScroll: { maxHeight: '55%' },
  cityGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  cityBtn: {
    flexGrow: 1,
    flexBasis: '46%',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderWidth: 1.5,
    borderColor: C.line,
    borderRadius: 13,
    paddingVertical: 11,
    paddingHorizontal: 11,
    backgroundColor: C.white,
  },
  cityBtnActive: { borderColor: C.red, backgroundColor: C.red50 },
  cityEmoji: { fontSize: 20 },
  cityText: { fontSize: 13.5, fontWeight: '700', color: C.ink, flexShrink: 1 },
  townGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: -2 },
  townChip: { borderWidth: 1, borderColor: C.line, backgroundColor: C.white, borderRadius: 999, paddingHorizontal: 13, paddingVertical: 9 },
  townChipActive: { borderColor: C.red, backgroundColor: C.red50 },
  townText: { color: C.ink2, fontSize: 13, fontWeight: '700' },
  townTextActive: { color: C.redInk },
  manualCard: { backgroundColor: C.bgSofter, borderWidth: 1, borderColor: C.line, borderRadius: 16, padding: 12, gap: 9 },
  manualInput: { height: 46, borderWidth: 1, borderColor: C.line, borderRadius: 12, backgroundColor: C.white, paddingHorizontal: 12, color: C.ink, fontSize: 14 },
  manualAddress: { height: 72, paddingTop: 12, textAlignVertical: 'top' },
  manualError: { color: C.danger, fontSize: 12.5, lineHeight: 18 },
  saveAddressBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7, backgroundColor: C.ink, borderRadius: 12, paddingVertical: 12 },
  saveAddressText: { color: C.white, fontSize: 13.5, fontWeight: '900' },
  confirmLocation: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', backgroundColor: C.red, borderRadius: 14, paddingHorizontal: 16, paddingVertical: 14, marginTop: 14 },
  confirmLocationText: { color: C.white, fontSize: 14.5, fontWeight: '900' },
  noMatch: { fontSize: 14, color: C.muted, lineHeight: 20, marginVertical: 4 },
  hint: {
    flexDirection: 'row',
    gap: 8,
    alignItems: 'flex-start',
    backgroundColor: C.bgSoft,
    borderRadius: 12,
    padding: 11,
    marginTop: 18,
  },
  hintText: { flex: 1, fontSize: 12.5, color: C.muted, lineHeight: 18 },
});
