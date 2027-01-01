import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { C } from '../../theme';
import { Icon } from '../Icon';

const LABELS = ['Details', 'Payment', 'Authorize'];

/** Three-step progress indicator at the top of the checkout card. */
export function Steps({ step }: { step: number }) {
  return (
    <View style={styles.row} accessibilityLabel="Checkout progress">
      {LABELS.map((label, i) => {
        const n = i + 1;
        const active = n === step;
        const done = n < step;
        return (
          <React.Fragment key={label}>
            <View
              style={styles.step}
              accessibilityLabel={label + (active ? ', current step' : done ? ', completed' : '')}
              testID={'co-step-' + n}
            >
              <View style={[styles.num, active && styles.numActive, done && styles.numDone, done && { backgroundColor: C.red, borderColor: C.red }]}>
                {done ? (
                  <Icon name="check" size={13} color={C.white} />
                ) : (
                  <Text style={[styles.numText, active && { color: C.white }]}>{n}</Text>
                )}
              </View>
              <Text style={[styles.label, (active || done) && { color: C.ink, fontWeight: '800' }]}>{label}</Text>
            </View>
            {n < LABELS.length ? <View style={[styles.line, done && { backgroundColor: C.red }]} /> : null}
          </React.Fragment>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 18 },
  step: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  num: {
    width: 27,
    height: 27,
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: C.line,
    backgroundColor: C.white,
    alignItems: 'center',
    justifyContent: 'center',
  },
  numActive: { backgroundColor: C.ink, borderColor: C.ink },
  numDone: {},
  numText: { fontSize: 12.5, fontWeight: '800', color: C.muted },
  label: { fontSize: 13.5, fontWeight: '600', color: C.muted },
  line: { flex: 1, height: 2, borderRadius: 1, backgroundColor: C.line2, minWidth: 10 },
});
