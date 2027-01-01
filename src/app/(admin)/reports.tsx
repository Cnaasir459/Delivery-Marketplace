import React from 'react';
import { RolePage } from '../../components/RolePage';
export default function AdminReports() {
  return <RolePage title="Reports" subtitle="Review platform activity and financial reports." sections={['Sales', 'Orders', 'Settlements', 'Operational reports']} />;
}
