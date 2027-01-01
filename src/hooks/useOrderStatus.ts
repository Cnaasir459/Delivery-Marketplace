import { useEffect, useState } from 'react';
import { orderStatusInfo, type Order, type OrderStatusInfo } from '../lib/tracking';

/** Live order status, ticking once a second until the demo timeline finishes. */
export function useOrderStatus(order: Order | null | undefined): OrderStatusInfo | null {
  const [now, setNow] = useState(() => Date.now());
  const active = !!order && !!order.tracking && !orderStatusInfo(order, now).done;

  useEffect(() => {
    if (!active) return;
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, [active]);

  // Recompute on every render so remounts and prop changes are immediately fresh.
  return order ? orderStatusInfo(order, Math.max(now, Date.now())) : null;
}
