import React from 'react';
import { RolePage } from '../../components/RolePage';
export default function MerchantAnalytics() {
  return <RolePage title="Analytics" subtitle="Review sales and business performance." sections={['Revenue', 'Orders', 'Product performance', 'History']} />;
}
