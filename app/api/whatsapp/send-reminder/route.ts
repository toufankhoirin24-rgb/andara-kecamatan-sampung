import { NextResponse } from 'next/server';

export async function POST(req: Request) {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  const cronSecret = process.env.CRON_SECRET;

  if (!supabaseUrl || !cronSecret) {
    return NextResponse.json(
      { error: 'Konfigurasi server belum lengkap (SUPABASE_URL / CRON_SECRET).' },
      { status: 500 }
    );
  }

  let payload: { agenda_id?: string; force?: boolean } = {};
  try {
    payload = await req.json();
  } catch {
    return NextResponse.json({ error: 'Format body JSON tidak valid.' }, { status: 400 });
  }

  const agendaId = typeof payload.agenda_id === 'string' ? payload.agenda_id.trim() : '';
  if (!agendaId) {
    return NextResponse.json({ error: 'agenda_id wajib diisi.' }, { status: 400 });
  }

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    'x-cron-secret': cronSecret,
  };
  if (anonKey) {
    headers.apikey = anonKey;
    headers.Authorization = `Bearer ${anonKey}`;
  }

  try {
    const res = await fetch(`${supabaseUrl.replace(/\/$/, '')}/functions/v1/kirim-pengingat-agenda`, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        agenda_id: agendaId,
        force: payload.force ?? true,
      }),
      cache: 'no-store',
    });

    const rawText = await res.text();
    let parsed: Record<string, unknown> | null = null;
    try {
      parsed = rawText ? (JSON.parse(rawText) as Record<string, unknown>) : null;
    } catch {
      parsed = null;
    }

    if (!res.ok) {
      const message =
        (parsed && (parsed.error || parsed.message)) ||
        rawText ||
        `Edge Function gagal (HTTP ${res.status}).`;
      return NextResponse.json({ error: String(message) }, { status: res.status });
    }

    return NextResponse.json(
      parsed ?? {
        success: true,
        message: 'Pengingat agenda berhasil diproses.',
      }
    );
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Gagal menghubungi Edge Function.' },
      { status: 502 }
    );
  }
}
