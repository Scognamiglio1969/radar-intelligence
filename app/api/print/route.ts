import { NextResponse } from 'next/server';
import { eq } from 'drizzle-orm';
import { getDb } from '@/lib/db';
import { projects } from '@/lib/db/schema';
import { getCurrentUser, isAdmin } from '@/lib/auth';
import { ingestPrintPdf, listPrintUploads } from '@/lib/print-upload';

export const runtime = 'nodejs';
// Egy 100 oldalas lap kiolvasása eltarthat egy ideig.
export const maxDuration = 300;

const MAX_MB = Math.max(1, Number(process.env.PRINT_MAX_UPLOAD_MB) || 150);

/** Feltölthet-e a felhasználó ebbe a projektbe: admin vagy a projekt tulajdonosa. */
async function loadEditable(projectId: number) {
  const user = await getCurrentUser();
  if (!user) return { error: 'Be kell jelentkezni', status: 401 } as const;
  const db = await getDb();
  const [p] = await db.select().from(projects).where(eq(projects.id, projectId));
  if (!p) return { error: 'Nincs ilyen projekt', status: 404 } as const;
  if (!isAdmin(user) && p.ownerId !== user.id) return { error: 'Ehhez a projekthez nincs jogosultságod', status: 403 } as const;
  return { project: p } as const;
}

/** Az eddigi feltöltések listája. */
export async function GET(req: Request) {
  const projectId = Number(new URL(req.url).searchParams.get('project'));
  const r = await loadEditable(projectId);
  if ('error' in r) return NextResponse.json({ error: r.error }, { status: r.status });
  return NextResponse.json({ uploads: await listPrintUploads(projectId) });
}

/** Egy e-lap PDF feltöltése és feldolgozása. */
export async function POST(req: Request) {
  const form = await req.formData();
  const r = await loadEditable(Number(form.get('projectId')));
  if ('error' in r) return NextResponse.json({ error: r.error }, { status: r.status });

  const file = form.get('file');
  if (!(file instanceof File)) return NextResponse.json({ error: 'Nincs fájl' }, { status: 400 });
  if (!/\.pdf$/i.test(file.name)) return NextResponse.json({ error: 'PDF fájlt tölts fel' }, { status: 400 });
  if (file.size > MAX_MB * 1024 * 1024) {
    return NextResponse.json({ error: `A fájl nagyobb ${MAX_MB} MB-nál (PRINT_MAX_UPLOAD_MB)` }, { status: 413 });
  }
  const outlet = String(form.get('outlet') ?? '').trim().slice(0, 120);
  if (!outlet) return NextResponse.json({ error: 'Add meg a lap nevét' }, { status: 400 });

  try {
    const data = new Uint8Array(await file.arrayBuffer());
    if (String.fromCharCode(...data.slice(0, 5)) !== '%PDF-') {
      return NextResponse.json({ error: 'Ez nem PDF fájl' }, { status: 400 });
    }
    const result = await ingestPrintPdf({
      project: r.project,
      data,
      fileName: file.name,
      outlet,
      date: String(form.get('date') ?? ''),
      matchAll: form.get('matchAll') === '1',
    });
    return NextResponse.json(result);
  } catch (e) {
    console.error('[print] PDF feldolgozása sikertelen:', e);
    const msg = (e as Error).message ?? String(e);
    const hint = /password|encrypt/i.test(msg) ? 'A PDF jelszóval védett vagy titkosított.' : 'A PDF-et nem sikerült feldolgozni.';
    return NextResponse.json({ error: `${hint} (${msg.slice(0, 200)})` }, { status: 422 });
  }
}
