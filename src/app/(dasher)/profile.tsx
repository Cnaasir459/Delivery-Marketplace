import React from 'react';
import { RolePage } from '../../components/RolePage';
export default function DasherProfile() {
  return <RolePage title="Dasher Profile" subtitle="Manage delivery and account information." sections={['Personal information', 'Vehicle', 'Application status', 'Availability']} />;
}
