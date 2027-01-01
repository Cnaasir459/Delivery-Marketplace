import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { money } from '../lib/format';
import {
  defaultChoices,
  draftSelections,
  draftUnitPrice,
  findMenuItem,
  itemGroups,
  type DraftChoices,
} from '../lib/totals';
import { useApp } from '../store/AppContext';
import { C } from '../theme';
import { Button } from './Button';
import { Cover } from './Cover';
import { QtyStepper } from './Controls';
import { Icon } from './Icon';
import { Sheet } from './Sheet';

export function ItemModal() {
  const { overlay } = useApp();
  if (!overlay || overlay.type !== 'item') return null;
  return <ItemModalInner key={overlay.restaurantId + ':' + overlay.itemId} restaurantId={overlay.restaurantId} itemId={overlay.itemId} />;
}

function ItemModalInner({ restaurantId, itemId }: { restaurantId: string; itemId: string }) {
  const { catalog, closeOverlay, addToCart, toast } = useApp();
  const insets = useSafeAreaInsets();
  const found = findMenuItem(catalog, restaurantId, itemId);
  const [choices, setChoices] = useState<DraftChoices>(() => (found ? defaultChoices(itemGroups(found.item, catalog.OPTION_GROUPS)) : {}));
  const [qty, setQty] = useState(1);
  const [note, setNote] = useState('');

  if (!found) return null;
  const { restaurant, item } = found;
  const cuisine = catalog.CUISINES[restaurant.cuisine] || catalog.CUISINES.pizza;
  const groups = itemGroups(item, catalog.OPTION_GROUPS);
  const unit = draftUnitPrice(item, groups, choices);

  const choose = (key: string, idx: number) => {
    const g = groups.find((x) => x.key === key);
    if (!g) return;
    if (g.group.type === 'radio') {
      setChoices((prev) => ({ ...prev, [key]: idx }));
      return;
    }
    const current = Array.isArray(choices[key]) ? (choices[key] as number[]) : [];
    if (current.includes(idx)) {
      setChoices((prev) => ({ ...prev, [key]: current.filter((i) => i !== idx) }));
      return;
    }
    if (g.group.max && current.length >= g.group.max) {
      toast('You can choose up to ' + g.group.max + ' add-ons for ' + g.group.label.toLowerCase() + '.', 'error');
      return;
    }
    setChoices((prev) => ({ ...prev, [key]: [...current, idx].sort((a, b) => a - b) }));
  };

  const add = () => {
    const selections = draftSelections(groups, choices);
    const cleanNote = note.trim();
    const restaurantRef = restaurant;
    const itemRef = item;
    closeOverlay();
    addToCart(restaurantRef, itemRef, selections, cleanNote, qty, unit);
  };

  return (
    <Sheet
      testID="item-modal"
      onClose={closeOverlay}
      maxWidth={660}
      centerOnWide
      footer={
        <Button
          testID="item-add"
          label={'Add to cart · ' + money(unit * qty)}
          size="lg"
          full
          onPress={add}
          haptic={false}
        />
      }
    >
      <ScrollView
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: 18 }}
      >
        <View style={styles.heroWrap}>
          <Cover cuisine={cuisine} seed={restaurant.id + item.id} height={176} emojiSize={86} borderRadius={0} />
          <Pressable
            testID="item-close"
            onPress={closeOverlay}
            accessibilityRole="button"
            accessibilityLabel="Close"
            style={styles.heroClose}
          >
            <Icon name="close" size={18} color={C.ink} />
          </Pressable>
        </View>
        <View style={styles.body}>
          <Text style={styles.title}>{item.name}</Text>
          {item.desc ? <Text style={styles.desc}>{item.desc}</Text> : null}
          <Text style={styles.basePrice}>{money(item.price)}</Text>
          <Text style={styles.rest}>{restaurant.name}</Text>

          {groups.map((g) => {
            const sel = choices[g.key];
            return (
              <View key={g.key} style={styles.group}>
                <View style={styles.groupHead}>
                  <Text style={styles.groupTitle}>{g.group.label}</Text>
                  {g.group.required ? (
                    <View style={styles.required}>
                      <Text style={styles.requiredText}>Required</Text>
                    </View>
                  ) : g.group.type === 'checkbox' ? (
                    <Text style={styles.optional}>
                      Optional{g.group.max ? ' · choose up to ' + g.group.max : ''}
                    </Text>
                  ) : null}
                </View>
                {g.group.choices.map((ch, i) => {
                  const isRadio = g.group.type === 'radio';
                  const checked = isRadio ? sel === i : Array.isArray(sel) && sel.includes(i);
                  return (
                    <Pressable
                      key={i}
                      testID={'opt-' + g.key + '-' + i}
                      accessibilityRole={isRadio ? 'radio' : 'checkbox'}
                      accessibilityState={{ checked }}
                      accessibilityLabel={ch.name + (ch.price ? ', plus ' + money(ch.price) : ', included')}
                      onPress={() => choose(g.key, i)}
                      style={({ pressed }) => [styles.optRow, checked && styles.optSelected, pressed && { opacity: 0.85 }]}
                    >
                      <View style={styles.optLeft}>
                        {isRadio ? (
                          <View style={[styles.radio, checked && { borderColor: C.red }]}>
                            {checked ? <View style={styles.radioDot} /> : null}
                          </View>
                        ) : (
                          <View style={[styles.checkbox, checked && { backgroundColor: C.red, borderColor: C.red }]}>
                            {checked ? <Icon name="check" size={12} color={C.white} /> : null}
                          </View>
                        )}
                        <Text style={styles.optName}>{ch.name}</Text>
                      </View>
                      <Text style={styles.optPrice}>{ch.price ? '+ ' + money(ch.price) : 'Included'}</Text>
                    </Pressable>
                  );
                })}
              </View>
            );
          })}

          <View style={styles.noteField}>
            <Text style={styles.noteLabel}>
              Special instructions <Text style={styles.noteOptional}>(optional)</Text>
            </Text>
            <TextInput
              testID="item-note"
              value={note}
              onChangeText={setNote}
              placeholder="Add a note for the restaurant, e.g. no onions"
              placeholderTextColor="#8A8A8A"
              multiline
              maxLength={140}
              style={styles.noteInput}
              textAlignVertical="top"
            />
          </View>

          <View style={styles.qtyRow}>
            <Text style={styles.qtyLabel}>Quantity</Text>
            <QtyStepper
              qty={qty}
              onDec={() => setQty((q) => Math.max(1, q - 1))}
              onInc={() => setQty((q) => Math.min(30, q + 1))}
              decTestID="item-qty-dec"
              incTestID="item-qty-inc"
              label="Quantity"
            />
          </View>
        </View>
      </ScrollView>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  heroWrap: { position: 'relative' },
  heroClose: {
    position: 'absolute',
    top: 12,
    right: 14,
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: C.white,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOpacity: 0.18,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 2 },
    elevation: 4,
  },
  body: { paddingHorizontal: 20, paddingTop: 16 },
  title: { fontSize: 23, fontWeight: '900', letterSpacing: -0.4, color: C.ink, lineHeight: 28 },
  desc: { fontSize: 14.5, color: '#5C5C5C', lineHeight: 22, marginTop: 6 },
  basePrice: { fontSize: 15, fontWeight: '800', color: C.ink, marginTop: 9 },
  rest: { fontSize: 13, color: C.muted, fontWeight: '600', marginTop: 3 },
  group: { borderTopWidth: 1, borderTopColor: C.line2, marginTop: 16, paddingTop: 14 },
  groupHead: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 9, flexWrap: 'wrap' },
  groupTitle: { fontSize: 14.5, fontWeight: '800', color: C.ink },
  required: { backgroundColor: C.red50, paddingVertical: 3, paddingHorizontal: 6, borderRadius: 5 },
  requiredText: { fontSize: 10.5, fontWeight: '800', color: C.redInk, letterSpacing: 0.4, textTransform: 'uppercase' },
  optional: { fontSize: 12, color: C.muted, fontWeight: '600' },
  optRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    borderWidth: 1.5,
    borderColor: C.line,
    borderRadius: 12,
    paddingVertical: 11,
    paddingHorizontal: 12,
    marginBottom: 8,
    backgroundColor: C.white,
  },
  optSelected: { borderColor: C.red, backgroundColor: C.red50 },
  optLeft: { flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1, minWidth: 0 },
  radio: {
    width: 19,
    height: 19,
    borderRadius: 10,
    borderWidth: 2,
    borderColor: '#C4C4C4',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  radioDot: { width: 9, height: 9, borderRadius: 5, backgroundColor: C.red },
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
  optName: { fontSize: 14, fontWeight: '600', color: C.ink, flexShrink: 1 },
  optPrice: { fontSize: 13.5, color: C.muted, fontWeight: '700' },
  noteField: { marginTop: 16 },
  noteLabel: { fontSize: 14, fontWeight: '800', color: C.ink, marginBottom: 6 },
  noteOptional: { fontWeight: '500', color: C.muted },
  noteInput: {
    borderWidth: 1.5,
    borderColor: C.line,
    borderRadius: 12,
    paddingVertical: 10,
    paddingHorizontal: 12,
    minHeight: 70,
    fontSize: 14,
    color: C.ink,
    lineHeight: 20,
    outlineStyle: 'none',
  } as object,
  qtyRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 16, gap: 14 },
  qtyLabel: { fontSize: 14, fontWeight: '800', color: C.ink },
});
