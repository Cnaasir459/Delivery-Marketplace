import React from 'react';
import { RolePage } from '../../components/RolePage';
export default function MerchantOrders() {
  return <RolePage title="Orders" subtitle="Manage incoming orders for your business." sections={['New orders', 'Preparing', 'Ready for pickup', 'Completed']} />;
}
