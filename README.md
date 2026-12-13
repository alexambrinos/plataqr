# PlatăQR — Aplicație de Cereri de Plată

Proiect realizat de echipa **Pauza de Cafea** ☕: Ambrinos Ana-Maria (Team Lead · Backend), Andrei Crina Stefania (Frontend · UI/UX Design), Andrei Maria Lavinia (Produs · Pitch · QA).

Aplicație web inspirată din Tikkie unde utilizatorii pot crea cereri de plată în **RON** (sumă fixă sau **Împarte nota**), pot genera un **cod QR**, pot urmări răspunsurile **în timp real (SSE + Mod Proiector)** și pot primi **notificări Web Push**.

Include și prezentarea integrată pentru **Pitch Day 2026** la ruta `/pitch`.

## Tehnologii

- **Backend**: Node.js, TypeScript, Hono, Drizzle ORM, SQLite (`@libsql/client`), SSE (`hono/streaming`), `qrcode`, `web-push`, TanStack AI + Gemini
- **Frontend**: React, TypeScript, TanStack Router, Tailwind CSS, Vite

## Pornire rapidă

```bash
npm run install:all
npm run dev
```

- Aplicația: `http://localhost:5173`
- Prezentare Pitch: `http://localhost:5173/pitch`
- API: `http://localhost:3000`

Baza de date SQLite (`server/data.db`) și cheile VAPID (`server/vapid-keys.json`) se generează automat la prima pornire.

### Scanarea bonurilor cu AI (opțional)

La „Cerere nouă” poți încărca poza unei note de restaurant, a unui bon sau a unei facturi: serverul o trimite la Gemini prin **TanStack AI** (`@tanstack/ai` + `@tanstack/ai-gemini`) și completează automat suma și motivul.

1. Ia o cheie gratuită de la https://aistudio.google.com/apikey.
2. Copiază `server/.env.example` în `server/.env` și pune cheia la `GEMINI_API_KEY=`.
3. Repornește `npm run dev`. Fără cheie, butonul de scanare nu apare.

În producție, setează `GEMINI_API_KEY` ca variabilă de mediu în Coolify.

## Cum faci demo live cu sala la Pitch Day

1. Pornește aplicația cu `npm run dev`.
2. Ca să poată scana colegii de pe telefoanele lor (fără același Wi-Fi și cu HTTPS), pornește un tunel Cloudflare într-un alt terminal. Nu ai nevoie de cont:
   ```bash
   npx cloudflared tunnel --url http://localhost:5173
   ```
   Deschide pe laptop URL-ul `https://...trycloudflare.com` afișat în terminal și creează cererile de acolo: codurile QR vor folosi automat acel URL.
   - URL-ul se schimbă la fiecare pornire. Pornește tunelul cu câteva minute înainte (unele rețele recunosc adresa nouă abia după 1–2 minute).
   - Tunelul fără cont nu transmite actualizările live (SSE). Aplicația detectează asta și reîncarcă automat pagina cererii la 3 secunde („Actualizare la 3 s” în colț).
   - Notificările trebuie activate din nou pentru fiecare URL nou.
3. Intră pe `/pitch` pentru slide-uri, apoi apasă **Deschide aplicația**.
4. Creează o cerere cu **Împarte nota** (ex. `120 RON`, `4 persoane`, motiv `Pizza Pitch Day`) și apasă **Mod Proiector** pentru ecranul fullscreen live!

## Versiunea online

Aplicația rulează la **https://plataqr.lostpixels.com** (Coolify, proiectul „Internal tools”).

- Imaginea se construiește din `Dockerfile`: frontend-ul (Vite) și serverul (TypeScript compilat în JavaScript) într-un singur container, care rulează `node dist/index.js` pe portul `3000`.
- Baza de date SQLite și cheile pentru notificări stau în volumul persistent montat la `/data` (variabila `DATA_DIR`), deci nu se pierd la un nou deploy.
- `APP_URL` setează adresa folosită în codurile QR.

