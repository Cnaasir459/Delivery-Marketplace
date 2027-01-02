type Listener = () => void;

const listeners = new Set<Listener>();
let pendingRequests = 0;
let isVisible = false;
let showTimer: ReturnType<typeof setTimeout> | null = null;
let hideTimer: ReturnType<typeof setTimeout> | null = null;

function notify() {
  for (const listener of listeners) listener();
}

function beginRequest() {
  pendingRequests += 1;
  if (pendingRequests === 1) {
    if (hideTimer) { clearTimeout(hideTimer); hideTimer = null; }
    showTimer = setTimeout(() => {
      showTimer = null;
      if (pendingRequests > 0 && !isVisible) {
        isVisible = true;
        notify();
      }
    }, 600);
  }
}

function endRequest() {
  pendingRequests = Math.max(0, pendingRequests - 1);
  if (pendingRequests === 0) {
    if (showTimer) {
      clearTimeout(showTimer);
      showTimer = null;
    }
    if (isVisible && !hideTimer) {
      hideTimer = setTimeout(() => {
        hideTimer = null;
        if (pendingRequests === 0 && isVisible) { isVisible = false; notify(); }
      }, 450);
    }
  }
}

export function subscribeToNetworkLoading(listener: Listener) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function getNetworkLoadingVisible() {
  return isVisible;
}

/** Fetch wrapper used by Supabase so slow backend requests share one global indicator. */
const originalFetch = globalThis.fetch.bind(globalThis);

export const networkLoadingFetch: typeof fetch = async (input, init) => {
  const requestUrl = typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url;
  // AI has its own inline typing indicator; never cover the chat with the global loader.
  if (requestUrl.includes('/functions/v1/dhaqso-ai')) return originalFetch(input, init);
  beginRequest();
  try {
    return await originalFetch(input, init);
  } finally {
    endRequest();
  }
};
