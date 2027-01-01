import React from 'react';
import { RolePage } from '../../components/RolePage';
export default function AdminOrders() {
  return <RolePage title="Orders" subtitle="Monitor and investigate marketplace orders." sections={['All orders', 'Active', 'Failed', 'Disputes']} />;
}
