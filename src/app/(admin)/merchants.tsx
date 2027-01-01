import React from 'react';
import { RolePage } from '../../components/RolePage';
export default function AdminMerchants() {
  return <RolePage title="Merchants" subtitle="Review and manage marketplace businesses." sections={['Applications', 'Business profiles', 'Activity', 'Suspensions']} />;
}
