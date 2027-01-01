import React from 'react';
import { RolePage } from '../../components/RolePage';
export default function MerchantProducts() {
  return <RolePage title="Products" subtitle="Manage products, pricing, stock, and availability." sections={['All products', 'Categories', 'Stock', 'Unavailable']} />;
}
