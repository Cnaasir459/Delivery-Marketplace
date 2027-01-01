import React from 'react';
import { RolePage } from '../../components/RolePage';
export default function DasherDeliveries() {
  return <RolePage title="Available Deliveries" subtitle="Accept eligible assignments and manage active deliveries." sections={['Available', 'Active', 'Completed']} />;
}
