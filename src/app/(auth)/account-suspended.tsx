/**
 * ACCOUNT SUSPENDED SCREEN
 * 
 * Shown when a user's account is suspended or restricted.
 * Provides information about the suspension and next steps.
 */
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button } from '../../components/Button';
import { Icon } from '../../components/Icon';
import { useApp } from '../../store/AppContext';
import { C } from '../../theme';
import { t } from '../../lib/i18n';

export default function AccountSuspendedScreen() {
  const { user, language } = useApp();
  const insets = useSafeAreaInsets();

  const handleContactSupport = () => {
    // Open email client or contact support
  };

  const handleBackToHome = () => {
    router.replace('/(customer)');
  };

  return (
    <View style={styles.root}>
      <View style={[styles.content, { paddingBottom: insets.bottom + 20 }]}>
        <View style={styles.card}>
          <View style={styles.icon}>
            <Icon name="shield-alert" size={48} color={C.danger} />
          </View>
          
          <Text style={styles.title}>Account Restricted</Text>
          
          <Text style={styles.message}>
            Your account has been restricted due to security or policy violations.
          </Text>
          
          <Text style={styles.details}>
            If you believe this was done in error, please contact support with your email address
            and any relevant information about your case.
          </Text>
          
          <View style={styles.actions}>
            <Button
              label="Contact Support"
              icon="mail"
              onPress={handleContactSupport}
              full
              style={styles.actionButton}
            />
            <Button
              label="Go to Home"
              variant="outline"
              onPress={handleBackToHome}
              full
            />
          </View>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: C.bgSofter,
  },
  content: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 20,
    paddingBottom: 20,
  },
  card: {
    backgroundColor: C.white,
    borderRadius: 24,
    padding: 24,
    borderWidth: 1,
    borderColor: C.line,
    alignItems: 'center',
    maxWidth: 480,
    width: '100%',
  },
  icon: {
    width: 96,
    height: 96,
    borderRadius: 48,
    backgroundColor: C.danger50,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 20,
  },
  title: { fontSize: 22, fontWeight: '900', color: C.ink, textAlign: 'center', marginBottom: 12 },
  message: { fontSize: 14, color: C.muted, textAlign: 'center', lineHeight: 20, marginBottom: 16 },
  details: { fontSize: 13, color: C.muted, textAlign: 'center', lineHeight: 19, marginBottom: 24 },
  actions: {
    flexDirection: 'row',
    gap: 12,
    flexWrap: 'wrap',
    width: '100%',
  },
  actionButton: {
    flex: 1,
    minWidth: 120,
  },
});