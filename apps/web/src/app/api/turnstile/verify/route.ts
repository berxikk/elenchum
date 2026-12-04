import { NextResponse } from 'next/server';

export async function POST(request: Request) {
  const secret = process.env.TURNSTILE_SECRET_KEY?.trim();

  // If Turnstile is not configured in the environment (e.g. local dev), pass cleanly
  if (!secret) {
    return NextResponse.json({ ok: true, skipped: true });
  }

  let token = '';
  try {
    const body = (await request.json()) as { token?: string };
    token = typeof body?.token === 'string' ? body.token.trim() : '';
  } catch {
    return NextResponse.json({ ok: false, error: 'invalid_body' }, { status: 400 });
  }

  if (!token) {
    return NextResponse.json({ ok: false, error: 'missing_token' }, { status: 400 });
  }

  const form = new URLSearchParams();
  form.set('secret', secret);
  form.set('response', token);

  const ip =
    request.headers.get('cf-connecting-ip') ||
    request.headers.get('x-forwarded-for')?.split(',')[0]?.trim();
  if (ip) form.set('remoteip', ip);

  try {
    const res = await fetch(
      'https://challenges.cloudflare.com/turnstile/v0/siteverify',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: form.toString(),
      }
    );
    const data = (await res.json()) as { success?: boolean };
    return NextResponse.json({ ok: Boolean(data.success) });
  } catch {
    return NextResponse.json({ ok: false, error: 'verify_failed' }, { status: 502 });
  }
}
