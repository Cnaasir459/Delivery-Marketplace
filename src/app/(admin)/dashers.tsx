import React from 'react';
import { RolePage } from '../../components/RolePage';
export default function AdminDashers() {
  return <RolePage title="Dashers" subtitle="Review and manage delivery partners." sections={['Applications', 'Delivery activity', 'Suspensions', 'Reactivation']} />;
}
