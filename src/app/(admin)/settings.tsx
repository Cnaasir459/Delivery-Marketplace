import React from 'react';
import { Alert } from 'react-native';
import { RolePage } from '../../components/RolePage';
import { useApp } from '../../store/AppContext';

export default function AdminSettings() {
  const { signOut } = useApp();
  const confirmSignOut = () => Alert.alert(
    'Log out?',
    'You will need to sign in again to access your account.',
    [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Log Out', style: 'destructive', onPress: signOut },
    ]
  );
  return <RolePage title="Platform Settings" subtitle="Configure marketplace operations and permissions." sections={['Operational rules', 'Permissions', 'System settings', 'Visibility']} onSignOut={confirmSignOut} />;
}
