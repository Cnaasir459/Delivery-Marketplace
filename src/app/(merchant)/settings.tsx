import React from 'react';
import { RolePage } from '../../components/RolePage';
export default function MerchantSettings() {
  return <RolePage title="Business Settings" subtitle="Manage your business profile and operations." sections={['Business information', 'Location', 'Opening hours', 'Availability']} />;
}
