import React from 'react';
import { RolePage } from '../../components/RolePage';
export default function AdminCustomers() {
  return <RolePage title="Customers" subtitle="Search profiles and manage customer account status." sections={['Search customers', 'Order history', 'Suspensions', 'Reactivation']} />;
}
