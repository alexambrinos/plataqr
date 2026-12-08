import { useEffect, useRef, useState } from 'react';
import { Link } from '@tanstack/react-router';
import { isPushSupported, subscribeToPush } from '../api';
import { useAuth } from '../auth';
import { Avatar } from './ui';

export function Navbar() {
  const { username, logout } = useAuth();
  const [menuOpen, setMenuOpen] = useState(false);
  const [pushState, setPushState] = useState<'idle' | 'active' | 'loading' | 'error'>('idle');
  const [pushMessage, setPushMessage] = useState<string | null>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!username || !isPushSupported()) return;

    if (Notification.permission === 'granted') {
      subscribeToPush(username)
        .then(() => {
          setPushState('active');
          setPushMessage(null);
        })
        .catch(() => setPushState('idle'));
    } else {
      setPushState('idle');
    }
  }, [username]);

  // Închide meniul la click în afara lui sau la Escape
  useEffect(() => {
    if (!menuOpen) return;
    const onClick = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) setMenuOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMenuOpen(false);
    };
    document.addEventListener('mousedown', onClick);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onClick);
      document.removeEventListener('keydown', onKey);
    };
  }, [menuOpen]);

  const handleEnablePush = async () => {
    if (!username) return;
    setPushState('loading');
    setPushMessage(null);

    try {
      await subscribeToPush(username);
      setPushState('active');
    } catch (err) {
      setPushState('error');
      setPushMessage(err instanceof Error ? err.message : 'Nu s-au putut activa notificările.');
    }
  };

  const handleLogout = () => {
    setMenuOpen(false);
    logout();
  };

  return (
    <header className="bg-cream">
      <div className="mx-auto flex max-w-4xl items-center justify-between gap-4 px-4 py-4 sm:px-6">
        <div className="flex items-center gap-6">
          <Link to="/" className="font-display text-lg font-bold tracking-tight">
            PlatăQR
          </Link>
          <Link to="/pitch" className="text-sm text-stone-500 transition hover:text-espresso">
            Pitch
          </Link>
        </div>

        {username && (
          <div ref={menuRef} className="relative">
            <button
              type="button"
              onClick={() => setMenuOpen((open) => !open)}
              aria-haspopup="menu"
              aria-expanded={menuOpen}
              aria-label="Meniul contului"
              className="flex cursor-pointer items-center gap-2 rounded-full p-0.5 transition hover:bg-stone-200/60 sm:pr-3"
            >
              <Avatar name={username} size="sm" />
              <span className="hidden max-w-32 truncate text-sm font-medium sm:inline">{username}</span>
            </button>

            {menuOpen && (
              <div
                role="menu"
                className="absolute right-0 top-full z-40 mt-2 w-56 overflow-hidden rounded-xl border border-stone-200 bg-white py-1 text-sm shadow-[0_4px_16px_rgba(31,22,17,0.06)]"
              >
                <div className="border-b border-stone-100 px-4 py-2.5">
                  <p className="text-xs text-stone-500">Conectat ca</p>
                  <p className="truncate font-medium">{username}</p>
                </div>

                {isPushSupported() && (
                  <button
                    type="button"
                    role="menuitem"
                    onClick={handleEnablePush}
                    disabled={pushState === 'loading' || pushState === 'active'}
                    className="flex w-full cursor-pointer items-center justify-between px-4 py-2 text-left transition hover:bg-stone-50 disabled:cursor-default disabled:hover:bg-transparent"
                  >
                    <span>Notificări</span>
                    <span className={`text-xs ${pushState === 'active' ? 'text-emerald-600' : 'text-stone-400'}`}>
                      {pushState === 'loading' ? 'Se activează...' : pushState === 'active' ? 'Active' : 'Activează'}
                    </span>
                  </button>
                )}

                <button
                  type="button"
                  role="menuitem"
                  onClick={handleLogout}
                  className="w-full cursor-pointer px-4 py-2 text-left text-rose-600 transition hover:bg-rose-50"
                >
                  Ieși din cont
                </button>
              </div>
            )}
          </div>
        )}
      </div>

      {pushMessage && (
        <div className="bg-amber-50 px-5 py-2 text-center text-xs text-amber-900">{pushMessage}</div>
      )}
    </header>
  );
}
