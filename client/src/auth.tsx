import { createContext, useContext, useState, type FormEvent, type ReactNode } from 'react';
import { resetClientId } from './api';

const STORAGE_KEY = 'plataqr_username';

interface AuthContextValue {
  username: string | null;
  login: (name: string) => void;
  logout: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [username, setUsername] = useState<string | null>(() => {
    const saved = localStorage.getItem(STORAGE_KEY)?.trim();
    return saved ? saved : null;
  });

  const login = (name: string) => {
    const clean = name.trim();
    if (!clean) return;
    localStorage.setItem(STORAGE_KEY, clean);
    setUsername(clean);
  };

  const logout = () => {
    localStorage.removeItem(STORAGE_KEY);
    resetClientId();
    setUsername(null);
  };

  return (
    <AuthContext.Provider value={{ username, login, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth trebuie folosit în interiorul AuthProvider');
  }
  return ctx;
}

export function LoginCard({
  title = 'Intră în cont',
}: {
  title?: string;
}) {
  const { login } = useAuth();
  const [name, setName] = useState('');

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (name.trim()) {
      login(name);
    }
  };

  return (
    <div className="mx-auto mt-6 grid max-w-3xl items-center gap-10 sm:mt-12 md:grid-cols-2">
      <div className="animate-fade-up">
        <p className="eyebrow">Cereri de plată prin QR</p>
        <h1 className="mt-3 font-display text-4xl font-bold leading-[1.05] tracking-tight sm:text-5xl">
          Nu mai alerga după prieteni pentru banii de pizza.
        </h1>
        <ol className="mt-6 space-y-3 text-sm text-stone-600">
          {['Creezi o cerere cu suma și motivul', 'Prietenii scanează codul QR', 'Vezi pe loc cine a acceptat'].map(
            (step, i) => (
              <li key={step} className="flex items-center gap-3">
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-latte text-xs font-bold text-caramel-dark">
                  {i + 1}
                </span>
                {step}
              </li>
            ),
          )}
        </ol>
      </div>

      <form onSubmit={handleSubmit} className="card animate-fade-up space-y-4 p-6 sm:p-7">
        <div>
          <h2 className="font-display text-xl font-bold tracking-tight">{title}</h2>
          <p className="mt-1 text-sm text-stone-500">Doar numele, fără parolă.</p>
        </div>

        <div>
          <label htmlFor="username" className="label">
            Numele tău
          </label>
          <input
            id="username"
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="ex. Ana-Maria"
            required
            autoFocus
            className="input"
          />
        </div>

        <button type="submit" className="btn btn-primary w-full py-3">
          Continuă →
        </button>
      </form>
    </div>
  );
}
