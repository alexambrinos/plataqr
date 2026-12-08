import { useEffect, useState } from 'react';
import { Link, useParams } from '@tanstack/react-router';
import {
  formatDate,
  formatRon,
  getPaymentRequest,
  respondToPaymentRequest,
  type PaymentRequestItem,
} from '../api';
import { useAuth } from '../auth';
import { Avatar } from '../components/ui';

const QUICK_NOTES = ['Am plătit', 'Trimit acum', 'Îți dau la bursă', 'Mersi!'];

export function RequesteePage() {
  const { id } = useParams({ from: '/pay/$id' });
  const { username, login } = useAuth();

  const [request, setRequest] = useState<PaymentRequestItem | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [guestName, setGuestName] = useState('');
  const [note, setNote] = useState('');
  const [submittingStatus, setSubmittingStatus] = useState<'accepted' | 'declined' | null>(null);

  useEffect(() => {
    getPaymentRequest(id)
      .then((data) => {
        setRequest(data);
        setError(null);
      })
      .catch((err) => {
        setError(err instanceof Error ? err.message : 'Nu s-a putut încărca cererea.');
      })
      .finally(() => setLoading(false));
  }, [id, username]);

  const handleRespond = async (status: 'accepted' | 'declined') => {
    if (submittingStatus || request?.myResponse) return;
    setError(null);

    const effectiveName = (username || guestName).trim();
    if (!effectiveName) {
      setError('Introdu numele tău înainte de a răspunde.');
      return;
    }

    setSubmittingStatus(status);
    try {
      const updated = await respondToPaymentRequest(id, effectiveName, status, note);
      if (!username) {
        login(effectiveName);
      }
      setRequest(updated);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Nu s-a putut trimite răspunsul.');
      // Reîncarcă starea reală (ex. dacă răspunsul a fost deja salvat)
      getPaymentRequest(id).then(setRequest).catch(() => {});
    } finally {
      setSubmittingStatus(null);
    }
  };

  if (loading) {
    return <p className="py-12 text-center text-sm text-stone-400">Se încarcă...</p>;
  }

  if (!request) {
    return (
      <div className="mx-auto max-w-sm py-12 text-center">
        <p className="text-sm text-rose-600">{error || 'Cererea nu a fost găsită.'}</p>
        <Link to="/" className="mt-4 inline-block text-sm font-medium underline">
          Înapoi acasă
        </Link>
      </div>
    );
  }

  const myResponse = request.myResponse;
  const isSubmitting = submittingStatus !== null;

  return (
    <div className="animate-fade-up mx-auto max-w-md">
      <div className="card overflow-hidden">
        {/* Detaliile cererii */}
        <div className="bg-espresso px-6 pb-8 pt-6 text-center text-white">
          <div className="flex flex-col items-center gap-2">
            <Avatar name={request.createdBy} size="lg" />
            <p className="text-sm text-white/70">
              <strong className="font-semibold text-white">{request.createdBy}</strong> îți cere
            </p>
          </div>
          <p className="mt-3 font-display text-5xl font-extrabold tracking-tight tabular-nums">
            {formatRon(request.amount)}
          </p>
          <p className="mt-3 inline-block rounded-full bg-white/10 px-4 py-1.5 text-sm font-medium">
            {request.reason}
          </p>
          <p className="mt-3 text-xs text-white/40">
            {formatDate(request.createdAt)}
            {request.targetCount ? ` · nota împărțită la ${request.targetCount}` : ''}
          </p>
        </div>

        <div className="p-6">
          {myResponse ? (
            <div className="animate-fade-up py-2 text-center">
              <div
                className={`mx-auto flex h-16 w-16 items-center justify-center rounded-full text-3xl ${
                  myResponse.status === 'accepted' ? 'bg-emerald-100 text-emerald-600' : 'bg-rose-100 text-rose-600'
                }`}
              >
                {myResponse.status === 'accepted' ? '✓' : '✕'}
              </div>
              <p className="mt-4 font-display text-2xl font-bold">
                {myResponse.status === 'accepted' ? 'Ai acceptat plata' : 'Ai refuzat cererea'}
              </p>
              <p className="mt-1 text-sm text-stone-500">
                {myResponse.status === 'accepted'
                  ? `${request.createdBy} a fost anunțat. Mersi!`
                  : `${request.createdBy} a fost anunțat.`}
              </p>
              {myResponse.note && <p className="mt-3 text-sm italic text-stone-600">„{myResponse.note}”</p>}
              <p className="mt-4 text-xs text-stone-400">
                {myResponse.requestee} · {formatDate(myResponse.respondedAt)} · răspuns final
              </p>
            </div>
          ) : request.isClosed ? (
            <div className="py-6 text-center">
              <p className="font-semibold">Cererea a fost închisă</p>
              <p className="mt-1 text-sm text-stone-500">Nu se mai acceptă răspunsuri.</p>
            </div>
          ) : (
            <div className="space-y-4">
              {!username && (
                <div>
                  <label htmlFor="guestName" className="label">
                    Numele tău
                  </label>
                  <input
                    id="guestName"
                    type="text"
                    disabled={isSubmitting}
                    value={guestName}
                    onChange={(e) => setGuestName(e.target.value)}
                    placeholder="ex. Maria"
                    className="input py-3"
                  />
                </div>
              )}

              <div>
                <label htmlFor="note" className="label">
                  Mesaj (opțional)
                </label>
                <input
                  id="note"
                  type="text"
                  maxLength={120}
                  disabled={isSubmitting}
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="ex. Mersi pentru pizza"
                  className="input"
                />
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {QUICK_NOTES.map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      disabled={isSubmitting}
                      onClick={() => setNote(preset)}
                      className={`cursor-pointer rounded-full px-3 py-1 text-xs font-medium transition disabled:opacity-50 ${
                        note === preset
                          ? 'bg-espresso text-white'
                          : 'bg-stone-100 text-stone-600 hover:bg-stone-200'
                      }`}
                    >
                      {preset}
                    </button>
                  ))}
                </div>
              </div>

              {error && <p className="rounded-xl bg-rose-50 px-4 py-2.5 text-sm text-rose-700">{error}</p>}

              <div className="grid grid-cols-2 gap-3 pt-2">
                <button
                  type="button"
                  disabled={isSubmitting}
                  onClick={() => handleRespond('declined')}
                  className="btn btn-secondary py-3.5"
                >
                  {submittingStatus === 'declined' ? 'Se trimite...' : 'Refuză'}
                </button>
                <button
                  type="button"
                  disabled={isSubmitting}
                  onClick={() => handleRespond('accepted')}
                  className="btn bg-emerald-600 py-3.5 text-white hover:bg-emerald-700"
                >
                  {submittingStatus === 'accepted' ? 'Se trimite...' : 'Acceptă'}
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      <p className="mt-4 text-center text-xs text-stone-400">
        Nu ai nevoie de cont sau de aplicație.
      </p>
    </div>
  );
}
