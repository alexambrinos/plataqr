import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useParams, useSearch } from '@tanstack/react-router';
import {
  formatDate,
  formatRon,
  formatTime,
  getPaymentRequest,
  subscribeToRequestStream,
  updatePaymentRequestStatus,
  type LatestResponseEvent,
  type PaymentRequestItem,
} from '../api';
import { LoginCard, useAuth } from '../auth';
import { Avatar, ProgressBar, StatusPill } from '../components/ui';

export function RequesterPage() {
  const { id } = useParams({ from: '/requests/$id' });
  const search = useSearch({ from: '/requests/$id' });
  const { username } = useAuth();

  const [request, setRequest] = useState<PaymentRequestItem | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [sseLive, setSseLive] = useState(false);
  const [projectorMode, setProjectorMode] = useState(Boolean(search.projector));
  const [liveToast, setLiveToast] = useState<LatestResponseEvent | null>(null);
  const [togglingStatus, setTogglingStatus] = useState(false);

  const loadRequest = useCallback(async () => {
    try {
      const data = await getPaymentRequest(id);
      setRequest(data);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Nu s-a putut încărca cererea.');
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    loadRequest();

    const unsubscribe = subscribeToRequestStream(id, {
      onConnected: () => setSseLive(true),
      onUpdate: ({ request: updated, latest }) => {
        setRequest(updated);
        if (latest) {
          setLiveToast(latest);
        }
      },
      onError: () => setSseLive(false),
    });

    return unsubscribe;
  }, [id, loadRequest]);

  // Câte răspunsuri știm deja (pentru a arăta notificarea doar la unul nou)
  const knownCountRef = useRef(-1);
  useEffect(() => {
    if (request) knownCountRef.current = request.responses.length;
  }, [request]);

  // Plan B: dacă actualizările live nu merg (ex. tunel Cloudflare fără cont), reîncărcăm la 3 secunde
  useEffect(() => {
    if (sseLive) return;
    const timer = window.setInterval(async () => {
      try {
        const fresh = await getPaymentRequest(id);
        const newest = fresh.responses[0];
        if (newest && knownCountRef.current >= 0 && fresh.responses.length > knownCountRef.current) {
          setLiveToast({
            requestee: newest.requestee,
            status: newest.status,
            note: newest.note,
            respondedAt: newest.respondedAt,
          });
        }
        setRequest(fresh);
      } catch {
        // Încercăm din nou la următorul interval
      }
    }, 3000);
    return () => window.clearInterval(timer);
  }, [id, sseLive]);

  useEffect(() => {
    if (!liveToast) return;
    const timer = window.setTimeout(() => setLiveToast(null), 4000);
    return () => window.clearTimeout(timer);
  }, [liveToast]);

  useEffect(() => {
    if (!projectorMode) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setProjectorMode(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [projectorMode]);

  if (!username) {
    return <LoginCard title="Intră în cont pentru detalii" />;
  }

  if (loading) {
    return <p className="py-12 text-center text-sm text-stone-400">Se încarcă...</p>;
  }

  if (error || !request) {
    return (
      <div className="py-12 text-center">
        <p className="text-sm text-rose-600">{error || 'Cererea nu a fost găsită.'}</p>
        <Link
          to="/"
          className="mt-4 inline-block text-sm font-medium text-espresso underline"
        >
          Înapoi acasă
        </Link>
      </div>
    );
  }

  const acceptedCount = request.responses.filter((r) => r.status === 'accepted').length;
  const declinedCount = request.responses.filter((r) => r.status === 'declined').length;
  const progressPct =
    request.targetTotal && request.targetTotal > 0
      ? Math.min(100, Math.round((request.total / request.targetTotal) * 100))
      : null;
  const goalReached =
    request.targetTotal != null && request.targetTotal > 0 && request.total >= request.targetTotal;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(request.payUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  const handleToggleClosed = async () => {
    setTogglingStatus(true);
    try {
      const updated = await updatePaymentRequestStatus(request.id, username, !request.isClosed);
      setRequest(updated);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Nu s-a putut actualiza starea.');
    } finally {
      setTogglingStatus(false);
    }
  };

  // Mod Proiector: ecran întreg, contrast mare, pentru sală
  if (projectorMode) {
    return (
      <div className="fixed inset-0 z-50 flex flex-col bg-espresso text-white">
        <header className="flex items-center justify-between border-b border-white/10 px-6 py-4 sm:px-10">
          <span className="font-display text-lg font-bold">PlatăQR</span>

          <div className="flex items-center gap-4 text-xs">
            <span className="inline-flex items-center gap-2 rounded-full bg-white/5 px-3 py-1.5 text-white/80">
              <span className={`h-2 w-2 rounded-full ${sseLive ? 'animate-pulse bg-emerald-400' : 'bg-amber-400'}`} />
              {sseLive ? 'Live' : 'Actualizare la 3 s'}
            </span>
            <button
              type="button"
              onClick={() => setProjectorMode(false)}
              className="btn btn-sm border border-white/15 text-white/80 hover:bg-white/10"
            >
              Ieși (Esc)
            </button>
          </div>
        </header>

        <div className="mx-auto grid w-full max-w-6xl flex-1 items-center gap-12 overflow-y-auto px-6 py-10 sm:px-10 lg:grid-cols-[340px_1fr]">
          {/* QR mare */}
          <div className="flex flex-col items-center text-center">
            <div className="rounded-3xl bg-white p-5">
              {request.qrCodeDataUrl && (
                <img src={request.qrCodeDataUrl} alt="Cod QR" className="h-64 w-64" />
              )}
            </div>
            <p className="mt-5 text-base font-medium text-caramel">
              Scanează codul ca să plătești
            </p>
            <p className="mt-1 font-display text-3xl font-bold tabular-nums">
              {formatRon(request.amount)}
              <span className="ml-1 text-base font-normal text-white/50">/ persoană</span>
            </p>
          </div>

          {/* Cifre mari + feed */}
          <div className="space-y-8">
            <div>
              <p className="text-sm text-white/50">Cerere de la {request.createdBy}</p>
              <h1 className="mt-1 font-display text-4xl font-bold tracking-tight sm:text-6xl">
                {request.reason}
              </h1>

              <div className="mt-8 flex flex-wrap items-end gap-x-12 gap-y-4 tabular-nums">
                <div>
                  <p className="text-sm text-white/50">Total colectat</p>
                  <p className="mt-1 font-display text-6xl font-extrabold tracking-tight text-emerald-400 sm:text-7xl">
                    {formatRon(request.total)}
                  </p>
                </div>
                <div>
                  <p className="text-sm text-white/50">Acceptate</p>
                  <p className="mt-1 font-display text-5xl font-bold">{acceptedCount}</p>
                </div>
                <div>
                  <p className="text-sm text-white/50">Refuzate</p>
                  <p className="mt-1 font-display text-5xl font-bold text-white/40">{declinedCount}</p>
                </div>
              </div>

              {progressPct !== null && request.targetTotal && (
                <div className="mt-8 max-w-xl">
                  <div className="flex items-center justify-between text-sm tabular-nums text-white/60">
                    <span>
                      {formatRon(request.total)} din {formatRon(request.targetTotal)}
                    </span>
                    <span className={goalReached ? 'font-semibold text-emerald-400' : ''}>
                      {goalReached ? 'Țintă atinsă' : `${progressPct}%`}
                    </span>
                  </div>
                  <div className="mt-2 h-3 overflow-hidden rounded-full bg-white/10">
                    <div
                      className={`h-full rounded-full transition-all duration-500 ${
                        goalReached ? 'bg-emerald-400' : 'bg-caramel'
                      }`}
                      style={{ width: `${progressPct}%` }}
                    />
                  </div>
                </div>
              )}
            </div>

            <div className="border-t border-white/10 pt-6">
              <p className="text-sm text-white/50">
                Răspunsuri ({request.responses.length})
              </p>

              {request.responses.length === 0 ? (
                <p className="mt-4 text-white/50">Încă nu a răspuns nimeni.</p>
              ) : (
                <ul className="mt-3 max-h-64 space-y-2 overflow-y-auto pr-1">
                  {request.responses.map((res) => (
                    <li
                      key={res.id}
                      className="animate-fade-up flex items-center justify-between gap-4 rounded-xl bg-white/5 px-4 py-3"
                    >
                      <div className="flex min-w-0 items-center gap-3">
                        <Avatar name={res.requestee} size="sm" />
                        <span className="font-semibold">{res.requestee}</span>
                        <span className="shrink-0 text-sm tabular-nums text-white/40">
                          {formatTime(res.respondedAt)}
                        </span>
                        {res.note && <span className="truncate text-sm text-white/50">„{res.note}”</span>}
                      </div>
                      <span
                        className={`shrink-0 font-semibold tabular-nums ${
                          res.status === 'accepted' ? 'text-emerald-400' : 'text-rose-400'
                        }`}
                      >
                        {res.status === 'accepted' ? `+${formatRon(request.amount)}` : 'Refuzat'}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {liveToast && (
        <div className="animate-fade-up fixed inset-x-4 bottom-4 z-40 mx-auto flex max-w-md items-center justify-between gap-3 rounded-2xl bg-espresso px-4 py-3 text-sm text-white shadow-[0_4px_16px_rgba(31,22,17,0.15)]">
          <span className="flex items-center gap-3">
            <Avatar name={liveToast.requestee} size="sm" />
            <span>
              <strong>{liveToast.requestee}</strong>{' '}
              {liveToast.status === 'accepted' ? `a acceptat ${formatRon(request.amount)}` : 'a refuzat'}
              {liveToast.note ? ` — „${liveToast.note}”` : ''}
            </span>
          </span>
          <button
            type="button"
            onClick={() => setLiveToast(null)}
            className="cursor-pointer text-white/50 hover:text-white"
            aria-label="Închide"
          >
            ✕
          </button>
        </div>
      )}

      {/* Bara de sus */}
      <div className="flex items-center justify-between gap-3">
        <Link to="/" className="text-sm font-medium text-stone-500 transition hover:text-espresso">
          ← Cererile mele
        </Link>

        <div className="flex items-center gap-3">
          <span className="inline-flex items-center gap-1.5 text-xs font-medium text-stone-500">
            <span className={`h-2 w-2 rounded-full ${sseLive ? 'animate-pulse bg-emerald-500' : 'bg-stone-300'}`} />
            {sseLive ? 'Live' : 'Actualizare la 3 s'}
          </span>
          <button type="button" onClick={() => setProjectorMode(true)} className="btn btn-sm btn-primary">
            Mod Proiector
          </button>
        </div>
      </div>

      {/* Detalii + QR */}
      <section className="card grid gap-8 p-5 sm:p-7 md:grid-cols-[1fr_auto]">
        <div className="space-y-6">
          <div>
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="font-display text-3xl font-bold tracking-tight">{request.reason}</h1>
              {request.isClosed && (
                <span className="rounded-full bg-stone-100 px-2.5 py-1 text-xs font-medium text-stone-500">
                  Închisă
                </span>
              )}
            </div>
            <p className="mt-1.5 flex items-center gap-2 text-sm text-stone-500">
              <Avatar name={request.createdBy} size="sm" />
              {request.createdBy} · {formatDate(request.createdAt)}
            </p>
          </div>

          <div className="grid grid-cols-2 gap-3 tabular-nums sm:max-w-md">
            <div className="rounded-xl bg-latte/50 p-4">
              <p className="text-xs font-medium text-stone-500">Total colectat</p>
              <p className="mt-1 font-display text-3xl font-bold text-espresso">{formatRon(request.total)}</p>
            </div>
            <div className="rounded-xl bg-stone-50 p-4">
              <p className="text-xs font-medium text-stone-500">Pe persoană</p>
              <p className="mt-1 font-display text-3xl font-bold text-stone-700">{formatRon(request.amount)}</p>
            </div>
          </div>

          {progressPct !== null && request.targetTotal && (
            <div className="sm:max-w-md">
              <div className="mb-2 flex items-center justify-between text-xs tabular-nums text-stone-500">
                <span>
                  Țintă {formatRon(request.targetTotal)}
                  {request.targetCount ? ` · ${acceptedCount}/${request.targetCount} persoane` : ''}
                </span>
                <span className={goalReached ? 'font-semibold text-emerald-600' : 'font-medium'}>
                  {goalReached ? 'Țintă atinsă' : `${progressPct}%`}
                </span>
              </div>
              <ProgressBar percent={progressPct} done={goalReached} />
            </div>
          )}

          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={handleCopy} className="btn btn-sm btn-secondary">
              {copied ? 'Copiat' : 'Copiază linkul'}
            </button>
            {request.qrCodeDataUrl && (
              <a
                href={request.qrCodeDataUrl}
                download={`plataqr-${request.id.slice(0, 8)}.png`}
                className="btn btn-sm btn-secondary"
              >
                Descarcă codul QR
              </a>
            )}
            <Link to="/pay/$id" params={{ id: request.id }} className="btn btn-sm btn-secondary">
              Pagina de plată
            </Link>
            {username === request.createdBy && (
              <button
                type="button"
                disabled={togglingStatus}
                onClick={handleToggleClosed}
                className="btn btn-sm text-stone-500 hover:text-espresso"
              >
                {request.isClosed ? 'Redeschide cererea' : 'Închide cererea'}
              </button>
            )}
          </div>
        </div>

        {request.qrCodeDataUrl && (
          <div className="flex flex-col items-center gap-2 md:border-l md:border-stone-100 md:pl-8">
            <div className="rounded-2xl border border-stone-200 bg-white p-2">
              <img src={request.qrCodeDataUrl} alt="Cod QR" className="h-44 w-44" />
            </div>
            <p className="text-xs text-stone-400">Scanează pentru a plăti</p>
          </div>
        )}
      </section>

      {/* Răspunsuri */}
      <section className="card p-5 sm:p-7">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="font-display text-xl font-bold tracking-tight">Răspunsuri</h2>
          <p className="text-xs font-medium tabular-nums">
            <span className="text-emerald-600">
              {acceptedCount} {acceptedCount === 1 ? 'acceptată' : 'acceptate'}
            </span>
            <span className="text-stone-300"> · </span>
            <span className="text-rose-600">
              {declinedCount} {declinedCount === 1 ? 'refuzată' : 'refuzate'}
            </span>
          </p>
        </div>

        {request.responses.length === 0 ? (
          <div className="mt-4 rounded-xl border-2 border-dashed border-stone-200 py-8 text-center text-sm text-stone-500">
            Niciun răspuns încă. Trimite linkul sau arată codul QR.
          </div>
        ) : (
          <ul className="mt-4 divide-y divide-stone-100">
            {request.responses.map((res) => (
              <li key={res.id} className="flex items-center justify-between gap-4 py-3.5">
                <div className="flex min-w-0 items-center gap-3">
                  <Avatar name={res.requestee} />
                  <div className="min-w-0">
                    <p className="flex items-baseline gap-2">
                      <span className="truncate font-semibold">{res.requestee}</span>
                      <span className="shrink-0 text-xs tabular-nums text-stone-400">
                        {formatTime(res.respondedAt)}
                      </span>
                    </p>
                    {res.note && <p className="truncate text-sm text-stone-500">„{res.note}”</p>}
                  </div>
                </div>
                <StatusPill status={res.status} />
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
