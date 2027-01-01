import React from 'react';
import { RolePage } from '../../components/RolePage';
export default function AdminSettings() {
  return <RolePage title="Platform Settings" subtitle="Configure marketplace operations and permissions." sections={['Operational rules', 'Permissions', 'System settings', 'Visibility']} />;
}
