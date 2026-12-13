export interface PaymentResponseItem {
  id: number;
  requestee: string;
  status: 'accepted' | 'declined';
  note: string | null;
  respondedAt: string;
}

export interface PaymentRequestItem {
  id: string;
  amount: number;
  reason: string;
  createdAt: string;
  createdBy: string;
  targetCount: number | null;
  targetTotal: number | null;
  isClosed: boolean;
  responses: PaymentResponseItem[];
  myResponse: PaymentResponseItem | null;
  total: number;
  payUrl: string;
  qrCodeDataUrl?: string;
}

export interface LatestResponseEvent {
  requestee: string;
  status: 'accepted' | 'declined';
  note: string | null;
  respondedAt: string;
}

const CLIENT_ID_KEY = 'plataqr_client_id';

function generateId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`;
}

export function getClientId(): string {
  let id = localStorage.getItem(CLIENT_ID_KEY);
  if (!id) {
    id = generateId();
    localStorage.setItem(CLIENT_ID_KEY, id);
  }
  return id;
}

export function resetClientId(): void {
  localStorage.setItem(CLIENT_ID_KEY, generateId());
}

export function formatRon(amount: number): string {
  return `${new Intl.NumberFormat('ro-RO', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount)} RON`;
}

export function formatDate(iso: string): string {
  return new Intl.DateTimeFormat('ro-RO', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(new Date(iso));
}

// Ora răspunsului (ex. „16:02”); dacă nu e de azi, adaugă și ziua (ex. „7 dec., 16:02”)
export function formatTime(iso: string): string {
  const date = new Date(iso);
  const isToday = date.toDateString() === new Date().toDateString();
  return new Intl.DateTimeFormat('ro-RO', {
    ...(isToday ? {} : { day: 'numeric', month: 'short' }),
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
}

async function apiFetch<T>(
  path: string,
  options: RequestInit = {},
  username?: string | null,
): Promise<T> {
  const headers = new Headers(options.headers);
  headers.set('X-App-Origin', window.location.origin);
  headers.set('X-Client-Id', getClientId());

  if (options.body && !(options.body instanceof FormData) && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  if (username) {
    headers.set('X-Username', username);
  }

  const res = await fetch(path, { ...options, headers });
  const data = await res.json().catch(() => ({}));

  if (!res.ok) {
    throw new Error(data?.error || 'A apărut o eroare. Te rugăm să încerci din nou.');
  }

  return data as T;
}

export interface ReceiptScanResult {
  isReceipt: boolean;
  total: number;
  currency: string;
  description: string;
}

export function getServerConfig(): Promise<{ receiptScan: boolean }> {
  return apiFetch<{ receiptScan: boolean }>('/api/config');
}

export function scanReceipt(username: string, image: Blob): Promise<ReceiptScanResult> {
  const form = new FormData();
  form.append('image', image, 'receipt.jpg');
  return apiFetch<ReceiptScanResult>(
    '/api/receipts/scan',
    { method: 'POST', body: form },
    username,
  );
}

export function createPaymentRequest(
  username: string,
  payload: {
    amount: number;
    reason: string;
    targetCount?: number;
    targetTotal?: number;
  },
): Promise<PaymentRequestItem> {
  return apiFetch<PaymentRequestItem>(
    '/api/requests',
    {
      method: 'POST',
      body: JSON.stringify(payload),
    },
    username,
  );
}

export function listMyPaymentRequests(username: string): Promise<PaymentRequestItem[]> {
  return apiFetch<PaymentRequestItem[]>('/api/requests', {}, username);
}

export function getPaymentRequest(id: string): Promise<PaymentRequestItem> {
  return apiFetch<PaymentRequestItem>(`/api/requests/${encodeURIComponent(id)}`);
}

export function updatePaymentRequestStatus(
  id: string,
  username: string,
  isClosed: boolean,
): Promise<PaymentRequestItem> {
  return apiFetch<PaymentRequestItem>(
    `/api/requests/${encodeURIComponent(id)}/status`,
    {
      method: 'PATCH',
      body: JSON.stringify({ isClosed }),
    },
    username,
  );
}

export function respondToPaymentRequest(
  id: string,
  username: string,
  status: 'accepted' | 'declined',
  note?: string,
): Promise<PaymentRequestItem> {
  return apiFetch<PaymentRequestItem>(
    `/api/requests/${encodeURIComponent(id)}/respond`,
    {
      method: 'POST',
      body: JSON.stringify({ status, note: note?.trim() || undefined }),
    },
    username,
  );
}

export function subscribeToRequestStream(
  id: string,
  handlers: {
    onConnected?: () => void;
    onUpdate: (data: { request: PaymentRequestItem; latest?: LatestResponseEvent }) => void;
    onError?: () => void;
  },
): () => void {
  const source = new EventSource(`/api/requests/${encodeURIComponent(id)}/stream`);

  source.addEventListener('connected', () => {
    handlers.onConnected?.();
  });

  source.addEventListener('update', (event) => {
    try {
      const parsed = JSON.parse((event as MessageEvent).data) as {
        request: PaymentRequestItem;
        latest?: LatestResponseEvent;
      };
      handlers.onUpdate(parsed);
    } catch {
      // Ignoră payload invalid
    }
  });

  source.onerror = () => {
    handlers.onError?.();
  };

  return () => {
    source.close();
  };
}

function urlBase64ToUint8Array(base64String: string): Uint8Array<ArrayBuffer> {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = window.atob(base64);
  const outputArray = new Uint8Array(new ArrayBuffer(rawData.length));
  for (let i = 0; i < rawData.length; i += 1) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

export function isPushSupported(): boolean {
  return (
    typeof window !== 'undefined' &&
    'serviceWorker' in navigator &&
    'PushManager' in window &&
    'Notification' in window
  );
}

export async function subscribeToPush(username: string): Promise<void> {
  if (!isPushSupported()) {
    throw new Error('Browserul nu suportă notificări push pe această adresă.');
  }

  const permission = await Notification.requestPermission();
  if (permission !== 'granted') {
    throw new Error('Permisiunea pentru notificări a fost refuzată.');
  }

  const registration = await navigator.serviceWorker.register('/sw.js');
  await navigator.serviceWorker.ready;

  const { publicKey } = await apiFetch<{ publicKey: string }>('/api/push/public-key');

  let subscription = await registration.pushManager.getSubscription();
  if (!subscription) {
    subscription = await registration.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: urlBase64ToUint8Array(publicKey),
    });
  }

  await apiFetch(
    '/api/push/subscribe',
    {
      method: 'POST',
      body: JSON.stringify(subscription.toJSON()),
    },
    username,
  );
}
