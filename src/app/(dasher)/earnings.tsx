import React from 'react';
import { RolePage } from '../../components/RolePage';
export default function DasherEarnings() {
  return <RolePage title="Earnings" subtitle="Review delivery earnings and payout status." sections={['Today', 'Pending', 'Settled', 'Payout history']} />;
}
