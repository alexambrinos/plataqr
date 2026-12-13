import { useEffect, useState, type FormEvent } from 'react';
import { Link } from '@tanstack/react-router';
import {
  createPaymentRequest,
  formatDate,
  formatRon,
  getServerConfig,
  listMyPaymentRequests,
  type PaymentRequestItem,
} from '../api';
import { LoginCard, useAuth } from '../auth';
import { ReceiptScanner } from '../components/ReceiptScanner';
import { ProgressBar } from '../components/ui';

type CreateMode = 'single' | 'split';

export function HomePage() {
  const { username } = useAuth();
  const [mode, setMode] = useState<CreateMode>('single');
  // Aceeași valoare e „Sumă” la Sumă fixă și „Total notă” la Împarte nota, ca să nu se piardă la schimbarea modului
  const [amount, setAmount] = useState('');
  const [peopleCount, setPeopleCount] = useState('4');
  const [reason, setReason] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [created, setCreated] = useState<PaymentRequestItem | null>(null);
  const [copied, setCopied] = useState(false);

  const [myRequests, setMyRequests] = useState<PaymentRequestItem[]>([]);
  const [loadingList, setLoadingList] = useState(false);
  const [receiptScanEnabled, setReceiptScanEnabled] = useState(false);

  useEffect(() => {
    getServerConfig()
      .then((config) => setReceiptScanEnabled(config.receiptScan))
      .catch(() => setReceiptScanEnabled(false));
  }, []);

  useEffect(() => {
    if (!username) {
      setMyRequests([]);
      setCreated(null);
      return;
    }

    setLoadingList(true);
    listMyPaymentRequests(username)
      .then(setMyRequests)
      .catch(() => {})
      .finally(() => setLoadingList(false));
  }, [username]);

  if (!username) {
    return <LoginCard />;
  }

  const parsedBillTotal = Number(amount.replace(',', '.'));
  const parsedPeople = Number(peopleCount);
  const splitPerPerson =
    mode === 'split' &&
    Number.isFinite(parsedBillTotal) &&
    parsedBillTotal > 0 &&
    Number.isInteger(parsedPeople) &&
    parsedPeople >= 1
      ? Math.round((parsedBillTotal / parsedPeople) * 100) / 100
      : null;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setCopied(false);

    if (!reason.trim()) {
      setError('Introdu motivul cererii.');
      return;
    }

    let finalAmount: number;
    let targetCount: number | undefined;
    let targetTotal: number | undefined;

    if (mode === 'split') {
      if (!splitPerPerson || splitPerPerson <= 0) {
        setError('Introdu totalul notei și numărul de persoane.');
        return;
      }
      finalAmount = splitPerPerson;
      targetCount = parsedPeople;
      targetTotal = Math.round(parsedBillTotal * 100) / 100;
    } else {
      const parsedAmount = Number(amount.replace(',', '.'));
      if (!Number.isFinite(parsedAmount) || parsedAmount <= 0) {
        setError('Introdu o sumă validă mai mare ca 0.');
        return;
      }
      finalAmount = parsedAmount;
    }

    setSubmitting(true);
    try {
      const req = await createPaymentRequest(username, {
        amount: finalAmount,
        reason: reason.trim(),
        targetCount,
        targetTotal,
      });
      setCreated(req);
      setMyRequests((prev) => [req, ...prev]);
      setAmount('');
      setReason('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Nu s-a putut crea cererea.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleCopy = async (url: string) => {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  const totalCollectedAll = myRequests.reduce((sum, r) => sum + r.total, 0);
  const totalAcceptedAll = myRequests.reduce(
    (sum, r) => sum + r.responses.filter((resp) => resp.status === 'accepted').length,
    0,
  );

  return (
    <div className="space-y-8">
      {/* Salut + rezumat */}
      <section className="animate-fade-up">
        <p className="eyebrow">Salut, {username}</p>
        <h1 className="mt-2 font-display text-3xl font-bold tracking-tight sm:text-4xl">
          Cererile tale de plată
        </h1>

        {myRequests.length > 0 && (
          <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3">
            <div className="card col-span-2 border-espresso bg-espresso p-5 text-white sm:col-span-1">
              <p className="text-xs font-medium text-white/60">Total colectat</p>
              <p className="mt-1 font-display text-3xl font-bold tabular-nums">
                {formatRon(totalCollectedAll)}
              </p>
            </div>
            <div className="card p-5">
              <p className="text-xs font-medium text-stone-500">Cereri create</p>
              <p className="mt-1 font-display text-3xl font-bold tabular-nums">{myRequests.length}</p>
            </div>
            <div className="card p-5">
              <p className="text-xs font-medium text-stone-500">Plăți acceptate</p>
              <p className="mt-1 font-display text-3xl font-bold tabular-nums text-emerald-600">
                {totalAcceptedAll}
              </p>
            </div>
          </div>
        )}
      </section>

      {/* Formular cerere nouă */}
      <section className="card p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-display text-xl font-bold tracking-tight">Cerere nouă</h2>

          <div className="inline-flex rounded-xl bg-stone-100 p-1 text-xs font-semibold">
            {(
              [
                ['single', 'Sumă fixă'],
                ['split', 'Împarte nota'],
              ] as const
            ).map(([value, label]) => (
              <button
                key={value}
                type="button"
                onClick={() => {
                  setMode(value);
                  setError(null);
                }}
                className={`cursor-pointer rounded-lg px-3 py-1.5 transition ${
                  mode === value ? 'bg-white text-espresso ring-1 ring-stone-200' : 'text-stone-500 hover:text-espresso'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          {receiptScanEnabled && (
            <ReceiptScanner
              username={username}
              onScanned={(scan) => {
                const value = scan.total.toFixed(2);
                setAmount(value);
                setReason(scan.description);
                setError(null);
              }}
            />
          )}

          <div className="grid gap-4 sm:grid-cols-2">
            {mode === 'single' ? (
              <div>
                <label htmlFor="amount" className="label">
                  Sumă (RON)
                </label>
                <input
                  id="amount"
                  type="number"
                  step="0.01"
                  min="0.01"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  placeholder="45.00"
                  required
                  className="input text-lg font-semibold tabular-nums"
                />
              </div>
            ) : (
              <div className="grid grid-cols-[1fr_96px] gap-3">
                <div>
                  <label htmlFor="billTotal" className="label">
                    Total notă (RON)
                  </label>
                  <input
                    id="billTotal"
                    type="number"
                    step="0.01"
                    min="0.01"
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                    placeholder="120"
                    required
                    className="input text-lg font-semibold tabular-nums"
                  />
                </div>
                <div>
                  <label htmlFor="peopleCount" className="label">
                    Persoane
                  </label>
                  <input
                    id="peopleCount"
                    type="number"
                    step="1"
                    min="1"
                    max="100"
                    value={peopleCount}
                    onChange={(e) => setPeopleCount(e.target.value)}
                    required
                    className="input text-lg font-semibold tabular-nums"
                  />
                </div>
              </div>
            )}

            <div>
              <label htmlFor="reason" className="label">
                Motiv
              </label>
              <input
                id="reason"
                type="text"
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="ex. Pizza după Pitch Day"
                required
                className="input text-lg"
              />
            </div>
          </div>

          {mode === 'split' && splitPerPerson && (
            <div className="flex items-center justify-between rounded-xl bg-latte/60 px-4 py-3 text-sm tabular-nums">
              <span className="text-stone-600">
                {parsedPeople} × {formatRon(splitPerPerson)} = {formatRon(parsedBillTotal)}
              </span>
              <span className="font-semibold text-caramel-dark">
                {formatRon(splitPerPerson)} / persoană
              </span>
            </div>
          )}

          {error && (
            <p className="rounded-xl bg-rose-50 px-4 py-2.5 text-sm text-rose-700">{error}</p>
          )}

          <button type="submit" disabled={submitting} className="btn btn-accent w-full py-3 sm:w-auto">
            {submitting ? 'Se creează...' : 'Generează cod QR'}
          </button>
        </form>

        {/* Cod QR generat */}
        {created && (
          <div className="animate-fade-up mt-6 flex flex-col items-center gap-6 rounded-2xl bg-espresso p-5 text-white sm:flex-row sm:p-6">
            {created.qrCodeDataUrl && (
              <div className="shrink-0 rounded-2xl bg-white p-2.5">
                <img src={created.qrCodeDataUrl} alt="Cod QR" className="h-40 w-40" />
              </div>
            )}

            <div className="min-w-0 flex-1 space-y-4 text-center sm:text-left">
              <div>
                <p className="text-sm font-medium text-emerald-400">Cererea a fost creată</p>
                <p className="mt-2 font-display text-2xl font-bold">{created.reason}</p>
                <p className="mt-1 text-lg tabular-nums text-white/80">
                  {formatRon(created.amount)} / persoană
                </p>
                <p className="mt-1 truncate text-xs text-white/40">{created.payUrl}</p>
              </div>

              <div className="flex flex-wrap justify-center gap-2 sm:justify-start">
                <Link
                  to="/requests/$id"
                  params={{ id: created.id }}
                  search={{ projector: true }}
                  className="btn btn-sm btn-accent"
                >
                  Mod Proiector
                </Link>
                <button
                  type="button"
                  onClick={() => handleCopy(created.payUrl)}
                  className="btn btn-sm bg-white/10 text-white hover:bg-white/20"
                >
                  {copied ? 'Copiat' : 'Copiază linkul'}
                </button>
                <Link
                  to="/requests/$id"
                  params={{ id: created.id }}
                  className="btn btn-sm bg-white/10 text-white hover:bg-white/20"
                >
                  Vezi detalii
                </Link>
              </div>
            </div>
          </div>
        )}
      </section>

      {/* Lista cererilor */}
      <section>
        <h2 className="font-display text-xl font-bold tracking-tight">Cererile mele</h2>

        {loadingList ? (
          <p className="mt-4 text-sm text-stone-400">Se încarcă...</p>
        ) : myRequests.length === 0 ? (
          <div className="mt-4 rounded-2xl border-2 border-dashed border-stone-200 px-6 py-10 text-center">
            <p className="font-medium">Nu ai nicio cerere încă</p>
            <p className="mt-1 text-sm text-stone-500">Creează prima cerere mai sus.</p>
          </div>
        ) : (
          <ul className="mt-4 space-y-2.5">
            {myRequests.map((item) => {
              const accepted = item.responses.filter((r) => r.status === 'accepted').length;
              const declined = item.responses.filter((r) => r.status === 'declined').length;
              const progress =
                item.targetTotal && item.targetTotal > 0
                  ? Math.min(100, Math.round((item.total / item.targetTotal) * 100))
                  : null;

              return (
                <li key={item.id}>
                  <Link
                    to="/requests/$id"
                    params={{ id: item.id }}
                    className="card block p-4 transition hover:border-stone-300 sm:p-5"
                  >
                    <div className="flex items-center justify-between gap-4">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="truncate font-semibold">{item.reason}</span>
                          {item.isClosed && (
                            <span className="shrink-0 rounded-full bg-stone-100 px-2 py-0.5 text-[11px] font-medium text-stone-500">
                              Închisă
                            </span>
                          )}
                        </div>
                        <p className="mt-1 text-xs text-stone-500 tabular-nums">
                          {formatRon(item.amount)} / persoană · {formatDate(item.createdAt)}
                        </p>
                      </div>

                      <div className="shrink-0 text-right tabular-nums">
                        <p className="font-display text-lg font-bold">{formatRon(item.total)}</p>
                        <p className="mt-0.5 text-xs">
                          <span className="font-medium text-emerald-600">
                            {accepted} {accepted === 1 ? 'acceptată' : 'acceptate'}
                          </span>
                          {declined > 0 && (
                            <span className="text-rose-600">
                              {' '}
                              · {declined} {declined === 1 ? 'refuzată' : 'refuzate'}
                            </span>
                          )}
                        </p>
                      </div>
                    </div>

                    {progress !== null && (
                      <div className="mt-3 flex items-center gap-3">
                        <div className="flex-1">
                          <ProgressBar percent={progress} done={progress >= 100} />
                        </div>
                        <span className="w-9 text-right text-xs font-medium tabular-nums text-stone-500">
                          {progress}%
                        </span>
                      </div>
                    )}
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}
