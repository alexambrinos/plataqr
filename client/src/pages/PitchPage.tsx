import { useEffect, useState, type ReactNode } from 'react';
import { Link } from '@tanstack/react-router';
import { Avatar } from '../components/ui';

const TEAM_NAME = 'Pauza de Cafea';

const TEAM_MEMBERS = [
  {
    name: 'Ambrinos Ana-Maria',
    role: 'Team Lead · Backend',
    did: 'API-ul în Hono, baza de date (Drizzle + SQLite), notificările push și actualizările live.',
  },
  {
    name: 'Andrei Crina Stefania',
    role: 'Frontend · UI/UX Design',
    did: 'Interfața în React și TanStack Router, designul ecranelor și Modul Proiector.',
  },
  {
    name: 'Andrei Maria Lavinia',
    role: 'Produs · Prezentare · Testare',
    did: 'Cercetarea problemei, modelul de business, testarea aplicației și prezentarea.',
  },
];

/* ---------- Elemente vizuale mici ---------- */

// Un „cod QR” decorativ (doar pentru slide-uri, nu se poate scana)
function FakeQr({ className = '' }: { className?: string }) {
  const n = 25;
  const cells: ReactNode[] = [];
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      const inFinder = (x < 8 && y < 8) || (x >= n - 8 && y < 8) || (x < 8 && y >= n - 8);
      if (!inFinder && (x * 7 + y * 13 + x * y) % 5 < 2) {
        cells.push(<rect key={`${x}-${y}`} x={x} y={y} width="1" height="1" />);
      }
    }
  }
  const finder = (fx: number, fy: number) => (
    <g key={`f-${fx}-${fy}`}>
      <rect x={fx} y={fy} width="7" height="7" />
      <rect x={fx + 1} y={fy + 1} width="5" height="5" fill="white" />
      <rect x={fx + 2} y={fy + 2} width="3" height="3" />
    </g>
  );
  return (
    <svg viewBox={`0 0 ${n} ${n}`} className={className} fill="currentColor" shapeRendering="crispEdges">
      {cells}
      {finder(0, 0)}
      {finder(n - 7, 0)}
      {finder(0, n - 7)}
    </svg>
  );
}

// Telefon cu ecranul de plată (ce vede prietenul după ce scanează)
function PhoneMockup() {
  return (
    <div className="mx-auto w-60 rounded-[2.2rem] border-[7px] border-espresso bg-white">
      <div className="overflow-hidden rounded-[1.7rem]">
        <div className="bg-espresso px-4 pb-6 pt-7 text-center text-white">
          <div className="flex justify-center">
            <Avatar name="Ana-Maria" />
          </div>
          <p className="mt-2 text-[11px] text-white/70">
            <strong className="text-white">Ana-Maria</strong> îți cere
          </p>
          <p className="mt-1 font-display text-3xl font-extrabold">40,00 RON</p>
          <p className="mt-2 inline-block rounded-full bg-white/10 px-3 py-1 text-[11px]">Pizza</p>
        </div>
        <div className="space-y-2.5 p-4">
          <div className="h-8 rounded-lg border border-stone-200 px-2.5 text-[11px] leading-8 text-stone-400">
            Mersi pentru pizza!
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div className="rounded-lg border border-stone-300 py-2 text-center text-[11px] font-semibold">Refuză</div>
            <div className="rounded-lg bg-emerald-600 py-2 text-center text-[11px] font-semibold text-white">
              Acceptă
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function SlideTitle({ eyebrow, title, light }: { eyebrow: string; title: ReactNode; light?: boolean }) {
  return (
    <div>
      <p className="eyebrow">{eyebrow}</p>
      <h2
        className={`mt-3 max-w-3xl font-display text-4xl font-bold leading-[1.05] tracking-tight sm:text-5xl ${
          light ? 'mx-auto text-white' : ''
        }`}
      >
        {title}
      </h2>
    </div>
  );
}

/* ---------- Slide-urile ---------- */

const slides: { dark?: boolean; content: ReactNode }[] = [
  // 0 · Copertă
  {
    content: (
      <div className="grid w-full items-center gap-12 md:grid-cols-[1.2fr_1fr]">
        <div>
          <span className="inline-flex items-center gap-2 rounded-full bg-latte px-3 py-1 text-xs font-semibold text-caramel-dark">
            Echipa {TEAM_NAME} · Pitch Day 2026
          </span>
          <h1 className="mt-6 font-display text-7xl font-extrabold tracking-tight sm:text-8xl">PlatăQR</h1>
          <p className="mt-5 max-w-lg text-2xl leading-snug text-stone-600">
            Ceri bani prietenilor printr-un cod QR. Ei îl scanează și apasă <strong>Acceptă</strong>, iar tu vezi imediat cine a plătit.
          </p>
        </div>

        <div className="mx-auto">
          <div className="card p-6">
            <FakeQr className="h-56 w-56 text-espresso" />
            <div className="mt-4 flex items-center justify-between border-t border-stone-100 pt-4">
              <div>
                <p className="text-xs text-stone-500">Pizza după curs</p>
                <p className="font-display text-xl font-bold">40,00 RON</p>
              </div>
              <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700">
                5 din 6 au plătit
              </span>
            </div>
          </div>
        </div>
      </div>
    ),
  },

  // 1 · Problema
  {
    content: (
      <div className="w-full space-y-10">
        <SlideTitle
          eyebrow="Problema"
          title={
            <>
              Ieșiți 6 la pizza, nota e de <span className="text-caramel">240 de lei</span> și plătește unul singur.
            </>
          }
        />
        <div className="grid gap-4 sm:grid-cols-3">
          {[
            ['IBAN-ul pe WhatsApp', 'Trimiți contul pe grup, iar colegii tot întreabă cât au de dat și pentru ce.'],
            ['Cine a plătit?', 'Nu vezi dintr-o privire cine a dat banii, cine a uitat și cât mai lipsește.'],
            ['Încă o aplicație?', 'Dacă prietenii trebuie să-și facă un cont nou, plata se amână „pe mâine”.'],
          ].map(([title, text]) => (
            <div key={title} className="card p-6">
              <h3 className="text-lg font-bold">{title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-stone-600">{text}</p>
            </div>
          ))}
        </div>
      </div>
    ),
  },

  // 2 · Soluția
  {
    content: (
      <div className="grid w-full items-center gap-12 md:grid-cols-[1.3fr_1fr]">
        <div className="space-y-8">
          <SlideTitle eyebrow="Soluția" title="De la notă la confirmare în câteva secunde." />
          <ol className="space-y-4">
            {[
              ['Creezi cererea', 'Scrii suma și motivul sau fotografiezi nota și le completăm noi. O poți împărți la numărul de persoane și primești un cod QR.'],
              ['Prietenii scanează codul', 'Pagina de plată se deschide în browser. Nu e nevoie de cont sau de aplicație, doar de nume.'],
              ['Vezi imediat cine a plătit', 'Lista de răspunsuri și totalul se actualizează pe loc, iar tu primești o notificare pe telefon.'],
            ].map(([title, text], i) => (
              <li key={title} className="flex gap-4">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-espresso font-display font-bold text-white">
                  {i + 1}
                </span>
                <div>
                  <h3 className="text-lg font-bold">{title}</h3>
                  <p className="mt-1 text-sm leading-relaxed text-stone-600">{text}</p>
                </div>
              </li>
            ))}
          </ol>
        </div>
        <PhoneMockup />
      </div>
    ),
  },

  // 3 · Cum e construit
  {
    content: (
      <div className="w-full space-y-10">
        <SlideTitle eyebrow="Tehnologie" title="Construită integral în TypeScript." />
        <div className="grid items-stretch gap-3 md:grid-cols-[1fr_auto_1fr_auto_1fr]">
          {[
            ['Frontend', 'React · TanStack Router · Tailwind', 'Ecranele: cerere nouă, detalii, plată, proiector.'],
            ['API', 'Node.js · Hono', 'Creează cererile, generează codul QR, salvează răspunsurile.'],
            ['Baza de date', 'Drizzle ORM · SQLite', 'Cereri (UUID, sumă, motiv, autor, dată) și răspunsuri.'],
          ].map(([title, tech, text], i) => (
            <div key={title} className="contents">
              {i > 0 && (
                <div className="hidden items-center justify-center text-2xl text-stone-300 md:flex">→</div>
              )}
              <div className="card p-6">
                <p className="text-sm text-stone-500">{title}</p>
                <p className="mt-2 text-lg font-bold">{tech}</p>
                <p className="mt-2 text-sm text-stone-600">{text}</p>
              </div>
            </div>
          ))}
        </div>
        <div className="flex flex-wrap gap-2">
          {[
            'Cod QR generat în API (qrcode)',
            'Actualizări în timp real (Server-Sent Events)',
            'Notificări Web Push (web-push)',
            'Citirea bonurilor cu AI (TanStack AI + Gemini)',
            'Autentificare doar cu numele',
            'Un singur răspuns de pe fiecare telefon',
          ].map((chip) => (
            <span key={chip} className="rounded-full bg-white px-3.5 py-1.5 text-sm font-medium ring-1 ring-stone-200">
              {chip}
            </span>
          ))}
        </div>
      </div>
    ),
  },

  // 4 · De ce noi
  {
    content: (
      <div className="w-full space-y-10">
        <SlideTitle
          eyebrow="De ce PlatăQR"
          title="Inspirat de Tikkie din Olanda, gândit pentru studenții din România."
        />
        <div className="grid gap-4 sm:grid-cols-2">
          {[
            ['Simplu pentru cine plătește', 'Nu instalează nimic și nu își face cont. Scanează codul și răspunde.'],
            ['Transparență', 'Vezi exact cine a acceptat, cine a refuzat și cât s-a strâns din țintă.'],
            ['Gândit pentru grupuri', 'Cu Modul Proiector, toată masa sau toată sala vede răspunsurile pe același ecran.'],
            ['Fără confuzii', 'Un răspuns nu mai poate fi schimbat, iar două persoane cu același nume sunt numărate separat.'],
          ].map(([title, text]) => (
            <div key={title} className="flex gap-4 rounded-2xl bg-white/60 p-5 ring-1 ring-stone-200">
              <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-emerald-100 text-sm text-emerald-700">
                ✓
              </span>
              <div>
                <h3 className="font-bold">{title}</h3>
                <p className="mt-1 text-sm text-stone-600">{text}</p>
              </div>
            </div>
          ))}
        </div>
      </div>
    ),
  },

  // 5 · Monetizare
  {
    content: (
      <div className="w-full space-y-10">
        <SlideTitle eyebrow="Monetizare" title="Gratuit între prieteni, cu abonament pentru firme." />
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[
            ['Gratuit', '0 RON', 'Pentru prieteni. Fiecare cod QR scanat aduce utilizatori noi.', false],
            ['PlatăQR Plus', '9 RON/lună', 'Cereri care se repetă lunar (chirie, utilități), mementouri și export.', false],
            ['Firme', '29 RON/lună', 'Pentru cafenele, freelanceri sau meditații. O alternativă ieftină la POS.', true],
            ['Parteneriate', 'Restaurante', 'Un buton „Împarte nota cu PlatăQR” direct pe nota de plată.', false],
          ].map(([title, price, text, featured]) => (
            <div
              key={title as string}
              className={`rounded-2xl p-6 ${featured ? 'bg-espresso text-white' : 'card'}`}
            >
              <p className={`text-sm font-semibold ${featured ? 'text-caramel' : 'text-stone-500'}`}>{title}</p>
              <p className="mt-2 whitespace-nowrap font-display text-2xl font-bold">{price}</p>
              <p className={`mt-3 text-sm leading-relaxed ${featured ? 'text-white/70' : 'text-stone-600'}`}>
                {text}
              </p>
            </div>
          ))}
        </div>
      </div>
    ),
  },

  // 6 · Roadmap
  {
    content: (
      <div className="w-full space-y-12">
        <SlideTitle eyebrow="Ce urmează" title="Planuri de viitor" />
        <div className="relative grid gap-8 sm:grid-cols-4">
          <div className="absolute left-0 right-0 top-[7px] hidden h-0.5 bg-stone-200 sm:block" />
          {[
            ['Q1', 'Plata direct din bancă', 'Transfer instant prin Open Banking, din aplicația băncii.'],
            ['Q2', 'Împărțire pe produse', 'Pornind de la bonul fotografiat, fiecare își bifează ce a comandat.'],
            ['Q3', 'Grupuri', 'Pentru vacanțe, chirie și ieșiri, cu soldul calculat automat.'],
            ['Q4', 'Mementouri', 'Un mesaj discret pentru cine nu a răspuns încă.'],
          ].map(([q, title, text], i) => (
            <div key={q} className="relative">
              <span
                className={`block h-4 w-4 rounded-full ring-4 ring-cream ${i === 0 ? 'bg-caramel' : 'bg-espresso'}`}
              />
              <p className="mt-4 text-sm font-bold text-caramel">{q}</p>
              <h3 className="mt-1 text-lg font-bold">{title}</h3>
              <p className="mt-1 text-sm text-stone-600">{text}</p>
            </div>
          ))}
        </div>
      </div>
    ),
  },

  // 7 · Echipa
  {
    content: (
      <div className="w-full space-y-10">
        <SlideTitle
          eyebrow="Echipa"
          title={
            <>
              Suntem <span className="text-caramel">{TEAM_NAME}</span>
            </>
          }
        />
        <div className="grid gap-4 md:grid-cols-3">
          {TEAM_MEMBERS.map((member) => (
            <div key={member.name} className="card p-6">
              <Avatar name={member.name} size="lg" />
              <h3 className="mt-4 text-xl font-bold">{member.name}</h3>
              <p className="mt-1 text-sm font-semibold text-caramel">{member.role}</p>
              <p className="mt-3 text-sm leading-relaxed text-stone-600">{member.did}</p>
            </div>
          ))}
        </div>
      </div>
    ),
  },

  // 8 · Final
  {
    dark: true,
    content: (
      <div className="w-full text-center">
        <h2 className="font-display text-6xl font-extrabold tracking-tight text-white sm:text-7xl">
          Mulțumim!
        </h2>
        <p className="mx-auto mt-5 max-w-xl text-xl text-white/70">
          Data viitoare când ieșiți la pizza, nu mai alergați după bani. Trimiteți un cod PlatăQR.
        </p>
        <p className="mt-10 text-sm text-white/50">
          Echipa {TEAM_NAME} · {TEAM_MEMBERS.map((m) => m.name).join(' · ')}
        </p>
      </div>
    ),
  },

  // 9 · Demo live
  {
    dark: true,
    content: (
      <div className="w-full space-y-10 text-center">
        <SlideTitle eyebrow="Demonstrație" title="Scoateți telefoanele, încercăm acum." light />
        <div className="mx-auto grid max-w-3xl gap-4 text-left sm:grid-cols-3">
          {[
            ['1', 'Creăm o cerere', 'Împărțim nota și deschidem Modul Proiector.'],
            ['2', 'Voi scanați codul', 'Scrieți-vă numele și apăsați Acceptă sau Refuză.'],
            ['3', 'Urmărim rezultatul', 'Răspunsurile și totalul apar pe ecran pe loc.'],
          ].map(([n, title, text]) => (
            <div key={n} className="rounded-2xl bg-white/5 p-5 ring-1 ring-white/10">
              <p className="font-display text-3xl font-bold text-caramel">{n}</p>
              <h3 className="mt-2 font-bold text-white">{title}</h3>
              <p className="mt-1 text-sm text-white/60">{text}</p>
            </div>
          ))}
        </div>
        <Link to="/" className="btn btn-accent px-8 py-4 text-base">
          Deschide aplicația
        </Link>
      </div>
    ),
  },
];

/* ---------- Pagina ---------- */

export function PitchPage() {
  const [slide, setSlide] = useState(0);
  const total = slides.length;
  const current = slides[slide];

  const goNext = () => setSlide((s) => Math.min(total - 1, s + 1));
  const goPrev = () => setSlide((s) => Math.max(0, s - 1));

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight' || e.key === ' ' || e.key === 'PageDown') {
        e.preventDefault();
        goNext();
      } else if (e.key === 'ArrowLeft' || e.key === 'PageUp') {
        e.preventDefault();
        goPrev();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const muted = current.dark ? 'text-white/50' : 'text-stone-400';

  return (
    <div
      className={`fixed inset-0 z-40 flex flex-col transition-colors duration-500 ${
        current.dark ? 'bg-espresso text-white' : 'bg-cream text-espresso'
      }`}
    >
      {/* Bara de progres */}
      <div className={`h-1 ${current.dark ? 'bg-white/10' : 'bg-stone-200'}`}>
        <div className="h-full bg-caramel transition-all duration-500" style={{ width: `${((slide + 1) / total) * 100}%` }} />
      </div>

      <header className="flex items-center justify-between px-6 py-4 sm:px-10">
        <div className="flex items-center gap-3">
          <span className="font-display text-lg font-bold">PlatăQR</span>
          <span className={`hidden text-sm sm:inline ${muted}`}>· {TEAM_NAME}</span>
        </div>
        <div className="flex items-center gap-4 text-xs">
          <span className={`tabular-nums ${muted}`}>
            {slide + 1} / {total}
          </span>
          <Link to="/" className={`btn btn-sm ${current.dark ? 'btn-accent' : 'btn-primary'}`}>
            Deschide aplicația
          </Link>
        </div>
      </header>

      <main className="flex flex-1 overflow-y-auto">
        <div key={slide} className="animate-fade-up mx-auto flex w-full max-w-5xl items-center px-6 py-10 sm:px-10">
          {current.content}
        </div>
      </main>

      <footer className="flex items-center justify-between px-6 py-4 sm:px-10">
        <button
          type="button"
          onClick={goPrev}
          disabled={slide === 0}
          className={`btn btn-sm ${current.dark ? 'text-white/70 hover:bg-white/10' : 'text-stone-600 hover:bg-stone-200/60'}`}
        >
          ← Înapoi
        </button>

        <div className="flex items-center gap-1.5">
          {slides.map((_, idx) => (
            <button
              key={idx}
              type="button"
              aria-label={`Slide ${idx + 1}`}
              onClick={() => setSlide(idx)}
              className={`h-2 cursor-pointer rounded-full transition-all ${
                idx === slide ? 'w-7 bg-caramel' : current.dark ? 'w-2 bg-white/20' : 'w-2 bg-stone-300 hover:bg-stone-400'
              }`}
            />
          ))}
        </div>

        <button
          type="button"
          onClick={goNext}
          disabled={slide === total - 1}
          className={`btn btn-sm ${current.dark ? 'bg-white text-espresso hover:bg-white/90' : 'btn-primary'}`}
        >
          Următorul →
        </button>
      </footer>
    </div>
  );
}
