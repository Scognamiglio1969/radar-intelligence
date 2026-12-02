'use client';

import { useState } from 'react';
import { FileUp, Loader2, CheckCircle2, AlertTriangle } from 'lucide-react';

type Upload = {
  fileName: string; outlet: string; date: string; pages: number; scanned: number[];
  articles: number; matched: number; inserted: number; at: string;
};

type Row = { name: string; state: 'waiting' | 'working' | 'done' | 'error'; result?: Upload; error?: string };

const inputCls = 'w-full rounded-lg border border-[var(--border)] bg-[var(--panel-2)] px-3 py-2 text-sm outline-none placeholder:text-slate-600';

/**
 * E-lap feltöltése: lap neve, megjelenés napja, egy vagy több PDF. A fájlok
 * egymás után mennek fel (egy nagy lap is percekig tarthat), és mindegyikről
 * kiderül, hány cikket talált benne a Radar és ebből hány illik a projekthez.
 */
export function PrintUpload({ projectId, projectName, outlets, initial }: {
  projectId: number; projectName: string; outlets: string[]; initial: Upload[];
}) {
  const today = new Date().toISOString().slice(0, 10);
  const [outlet, setOutlet] = useState('');
  const [date, setDate] = useState(today);
  const [matchAll, setMatchAll] = useState(false);
  const [files, setFiles] = useState<File[]>([]);
  const [rows, setRows] = useState<Row[]>([]);
  const [history, setHistory] = useState<Upload[]>(initial);
  const [busy, setBusy] = useState(false);

  async function upload() {
    if (!outlet.trim() || files.length === 0 || busy) return;
    setBusy(true);
    const queue: Row[] = files.map((f) => ({ name: f.name, state: 'waiting' }));
    setRows(queue);
    for (let i = 0; i < files.length; i++) {
      setRows((r) => r.map((x, j) => (j === i ? { ...x, state: 'working' } : x)));
      const fd = new FormData();
      fd.set('projectId', String(projectId));
      fd.set('outlet', outlet.trim());
      fd.set('date', date);
      fd.set('matchAll', matchAll ? '1' : '0');
      fd.set('file', files[i]);
      try {
        const res = await fetch('/api/print', { method: 'POST', body: fd });
        const body = await res.json().catch(() => ({ error: `HTTP ${res.status}` }));
        if (!res.ok) throw new Error(body.error ?? `HTTP ${res.status}`);
        setRows((r) => r.map((x, j) => (j === i ? { ...x, state: 'done', result: body } : x)));
        setHistory((h) => [body as Upload, ...h].slice(0, 50));
      } catch (e) {
        const msg = (e as Error).message;
        setRows((r) => r.map((x, j) => (j === i ? { ...x, state: 'error', error: /fetch|network/i.test(msg) ? 'Hálózati hiba vagy túl nagy fájl' : msg } : x)));
      }
    }
    setFiles([]);
    setBusy(false);
  }

  return (
    <div className="space-y-6">
      <section className="rounded-xl border border-[var(--border)] bg-white/[0.02] p-5">
        <p className="mb-4 text-xs text-slate-400">Projekt: <span className="text-slate-200">{projectName}</span></p>
        <div className="grid gap-4 md:grid-cols-2">
          <label className="text-xs text-slate-400">
            A lap neve
            <input list="print-outlets" value={outlet} onChange={(e) => setOutlet(e.target.value)}
              className={`${inputCls} mt-1`} placeholder="pl. Népszava" />
            <datalist id="print-outlets">{outlets.map((o) => <option key={o} value={o} />)}</datalist>
          </label>
          <label className="text-xs text-slate-400">
            Megjelenés napja
            <input type="date" value={date} max={today} onChange={(e) => setDate(e.target.value)} className={`${inputCls} mt-1`} />
          </label>
        </div>

        <label className="mt-4 flex cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-[var(--border)] px-4 py-8 text-center hover:border-sky-500/60">
          <FileUp className="size-6 text-sky-400" />
          <span className="text-sm text-slate-300">
            {files.length ? files.map((f) => f.name).join(', ') : 'Válaszd ki vagy húzd ide az e-lap PDF-jét (több is lehet)'}
          </span>
          <span className="text-[11px] text-slate-500">Egy feltöltésben egy lap egy napi száma, vagy ugyanazon lap több része</span>
          <input type="file" accept="application/pdf,.pdf" multiple className="hidden" disabled={busy}
            onChange={(e) => setFiles(Array.from(e.target.files ?? []))} />
        </label>

        <label className="mt-4 flex items-center gap-2 text-xs text-slate-400">
          <input type="checkbox" checked={matchAll} onChange={(e) => setMatchAll(e.target.checked)} />
          A lap minden cikkét vegye fel, ne csak a projekt kulcsszavaira illeszkedőket
        </label>

        <div className="mt-4 flex items-center gap-3">
          <button onClick={upload} disabled={busy || !outlet.trim() || files.length === 0}
            className="rounded-lg bg-sky-500/90 px-5 py-2 text-sm font-medium text-slate-950 transition hover:bg-sky-400 disabled:opacity-40">
            {busy ? 'Feldolgozás…' : 'Feltöltés és feldolgozás'}
          </button>
          {!outlet.trim() && files.length > 0 && <span className="text-xs text-amber-400">Add meg a lap nevét</span>}
        </div>

        {rows.length > 0 && (
          <ul className="mt-4 space-y-2 text-sm">
            {rows.map((r) => (
              <li key={r.name} className="flex items-start gap-2">
                {r.state === 'working' || r.state === 'waiting'
                  ? <Loader2 className={`mt-0.5 size-4 shrink-0 ${r.state === 'working' ? 'animate-spin text-sky-400' : 'text-slate-600'}`} />
                  : r.state === 'done'
                    ? <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-emerald-400" />
                    : <AlertTriangle className="mt-0.5 size-4 shrink-0 text-red-400" />}
                <span>
                  <span className="text-slate-200">{r.name}</span>
                  {r.result && <span className="text-slate-400"> — {summary(r.result)}</span>}
                  {r.error && <span className="text-red-400"> — {r.error}</span>}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section>
        <h2 className="mb-2 text-sm font-semibold text-slate-300">Eddigi feltöltések</h2>
        {history.length === 0
          ? <p className="text-xs text-slate-500">Még nem töltöttél fel e-lapot ebbe a projektbe.</p>
          : (
            <div className="overflow-x-auto rounded-xl border border-[var(--border)]">
              <table className="w-full text-left text-xs">
                <thead className="text-slate-500">
                  <tr>
                    <th className="px-3 py-2">Lap</th><th className="px-3 py-2">Szám</th><th className="px-3 py-2">Fájl</th>
                    <th className="px-3 py-2 text-right">Oldal</th><th className="px-3 py-2 text-right">Cikk</th>
                    <th className="px-3 py-2 text-right">Releváns</th><th className="px-3 py-2 text-right">Új</th>
                  </tr>
                </thead>
                <tbody>
                  {history.map((h) => (
                    <tr key={`${h.at}-${h.fileName}`} className="border-t border-[var(--border)] text-slate-300">
                      <td className="px-3 py-2">{h.outlet}</td>
                      <td className="px-3 py-2">{h.date}</td>
                      <td className="px-3 py-2 text-slate-400">{h.fileName}</td>
                      <td className="px-3 py-2 text-right">{h.pages}{h.scanned.length ? <span className="text-amber-400"> ({h.scanned.length} szkennelt)</span> : null}</td>
                      <td className="px-3 py-2 text-right">{h.articles}</td>
                      <td className="px-3 py-2 text-right">{h.matched}</td>
                      <td className="px-3 py-2 text-right">{h.inserted}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
      </section>
    </div>
  );
}

function summary(r: Upload): string {
  const parts = [`${r.pages} oldal, ${r.articles} cikk, ebből ${r.matched} releváns, ${r.inserted} új említés`];
  if (r.matched > r.inserted) parts.push(`${r.matched - r.inserted} már korábban bekerült`);
  if (r.scanned.length) {
    const list = r.scanned.slice(0, 10).join(', ') + (r.scanned.length > 10 ? '…' : '');
    parts.push(`szövegréteg nélküli (szkennelt) oldalak: ${list} — ezeket nem tudta kiolvasni`);
  }
  if (r.articles === 0 && !r.scanned.length) parts.push('nem talált olvasható szöveget');
  return parts.join('; ');
}
