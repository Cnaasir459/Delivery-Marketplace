import React, { useEffect, useState } from 'react';
import { View, ActivityIndicator, StyleSheet } from 'react-native';
import { router } from 'expo-router';
import { useApp } from '../store/AppContext';
import { C } from '../theme';

/**
 * Role-based router that determines which app experience to load
 * based on the user's role after authentication.
 * 
 * This is the central routing logic that ensures:
 * - Customers see only customer-facing features
 * - Dashers see only dasher delivery features
 * - Merchants see only merchant management features
 * - Admins see the full platform control dashboard
 */
type UserRole = 'customer' | 'dasher' | 'merchant' | 'admin';

interface RoleRouterProps {
  userRole: UserRole | null;
  accountStatus: 'active' | 'suspended' | 'restricted';
  applicationStatus?: 'pending' | 'under_review' | 'approved' | 'rejected' | 'suspended' | null;
}

export function RoleRouter({ userRole, accountStatus, applicationStatus }: RoleRouterProps) {
  const [ready, setReady] = useState(false);

  useEffect(() => {
    // If no role, user will be redirected to sign-in
    if (!userRole) {
      setReady(true);
      return;
    }

    // If account is suspended or restricted, go to account-suspended screen
    if (accountStatus !== 'active') {
      router.replace('/(auth)/account-suspended');
      return;
    }

    // For non-customer roles, check application status
    if (userRole !== 'customer') {
      if (applicationStatus === 'approved') {
        // Route to the appropriate role-specific app
        router.replace(`/(${userRole})` as any);
      } else if (applicationStatus === 'rejected') {
        router.replace('/(auth)/application-status');
      } else {
        // Pending or under review
        router.replace('/(auth)/application-status');
      }
      return;
    }

    // Customer with active account goes to customer app
    router.replace('/(customer)');
    setReady(true);
  }, [userRole, accountStatus, applicationStatus]);

  if (!ready) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color={C.red} />
      </View>
    );
  }

  return null;
}

const styles = StyleSheet.create({
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: C.bgSofter,
  },
});