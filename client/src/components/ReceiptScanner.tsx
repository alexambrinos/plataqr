import { useEffect, useRef, useState, type ChangeEvent } from 'react';
import { formatRon, scanReceipt, type ReceiptScanResult } from '../api';

const MAX_SIDE = 1600;

// Micșorăm poza în browser înainte de upload: mai rapid pe date mobile și mai puțini tokeni
async function shrinkImage(file: File): Promise<Blob> {
  try {
    const bitmap = await createImageBitmap(file);
    const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    canvas.getContext('2d')?.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    bitmap.close();
    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, 'image/jpeg', 0.85),
    );
    return blob ?? file;
  } catch {
    // Format pe care browserul nu-l poate decoda (ex. HEIC pe desktop): îl trimitem așa cum e
    return file;
  }
}

export function ReceiptScanner({
  username,
  onScanned,
}: {
  username: string;
  onScanned: (result: ReceiptScanResult) => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [scanning, setScanning] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<ReceiptScanResult | null>(null);

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  const handleFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setError(null);
    setResult(null);
    setPreviewUrl(URL.createObjectURL(file));
    setScanning(true);

    try {
      const image = await shrinkImage(file);
      const scanned = await scanReceipt(username, image);
      setResult(scanned);
      onScanned(scanned);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Nu am putut citi bonul.');
    } finally {
      setScanning(false);
    }
  };

  return (
    <div className="rounded-xl border border-dashed border-stone-300 bg-stone-50/60 p-3">
      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        onChange={handleFile}
        className="hidden"
      />

      <div className="flex items-center gap-3">
        {previewUrl ? (
          <img
            src={previewUrl}
            alt="Poza bonului"
            className={`h-14 w-14 shrink-0 rounded-lg object-cover ring-1 ring-stone-200 ${
              scanning ? 'animate-pulse' : ''
            }`}
          />
        ) : (
          <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-lg bg-latte text-caramel-dark">
            <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
              <path d="M6 3h12v18l-3-2-3 2-3-2-3 2V3Z" strokeLinejoin="round" />
              <path d="M9 8h6M9 12h6M9 16h3" strokeLinecap="round" />
            </svg>
          </span>
        )}

        <div className="min-w-0 flex-1 text-sm">
          {scanning ? (
            <p className="font-medium text-stone-600">Citesc bonul...</p>
          ) : result ? (
            <>
              <p className="truncate font-medium">
                {result.description} · {result.currency === 'RON' ? formatRon(result.total) : `${result.total} ${result.currency}`}
              </p>
              <p className="text-xs text-stone-500">Am completat formularul. Verifică suma înainte să trimiți.</p>
            </>
          ) : (
            <>
              <p className="font-medium">Ai o notă sau o factură?</p>
              <p className="text-xs text-stone-500">Fă-i o poză și completăm noi suma și motivul.</p>
            </>
          )}
        </div>

        <button
          type="button"
          disabled={scanning}
          onClick={() => inputRef.current?.click()}
          className="btn btn-sm btn-secondary shrink-0"
        >
          {previewUrl ? 'Altă poză' : 'Încarcă poza'}
        </button>
      </div>

      {result && result.currency !== 'RON' && (
        <p className="mt-2 rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-800">
          Bonul pare să fie în {result.currency}. Cererile sunt în RON, așa că verifică suma.
        </p>
      )}
      {error && <p className="mt-2 rounded-lg bg-rose-50 px-3 py-2 text-xs text-rose-700">{error}</p>}
    </div>
  );
}
