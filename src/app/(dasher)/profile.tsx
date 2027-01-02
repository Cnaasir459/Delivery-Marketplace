import React from 'react';
import { Alert } from 'react-native';
import { RolePage } from '../../components/RolePage';
import { AccountLanguageSettings } from '../../components/AccountLanguageSettings';
import { useApp } from '../../store/AppContext';

export default function DasherProfile() {
  const { signOut } = useApp();
  const confirmSignOut = () => Alert.alert(
    'Log out?',
    'You will need to sign in again to access your account.',
    [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Log Out', style: 'destructive', onPress: signOut },
    ]
  );
  return <RolePage title="Dasher Profile" subtitle="Manage delivery and account information." sections={['Personal information', 'Vehicle', 'Application status', 'Availability']} onSignOut={confirmSignOut} footer={<AccountLanguageSettings />} />;
}
