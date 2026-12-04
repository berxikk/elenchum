import { createServerClient } from '@supabase/ssr';
import { NextResponse, type NextRequest } from 'next/server';

const PROTECTED_PREFIXES = ['/debate', '/propose', '/admin', '/onboarding'];
const CONSENT_REQUIRED_PREFIXES = ['/lobby', '/debate', '/propose', '/admin'];

export async function updateSession(request: NextRequest) {
  const pathname = request.nextUrl.pathname;

  const isProtected = PROTECTED_PREFIXES.some((prefix) =>
    pathname.startsWith(prefix)
  );
  const needsConsentCheck = CONSENT_REQUIRED_PREFIXES.some((prefix) =>
    pathname.startsWith(prefix)
  );

  // Halka açık rotalarda (/, /jury, /archive, /leaderboard, /profile, /legal, /auth)
  // her tıklamada Supabase Auth'a ekstra ağ isteği atma — geçiş anlık olsun.
  if (!isProtected && !needsConsentCheck) {
    return NextResponse.next({ request });
  }

  let supabaseResponse = NextResponse.next({ request });

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

  if (!url || !key) {
    return supabaseResponse;
  }

  const supabase = createServerClient(url, key, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        cookiesToSet.forEach(({ name, value }) =>
          request.cookies.set(name, value)
        );
        supabaseResponse = NextResponse.next({ request });
        cookiesToSet.forEach(({ name, value, options }) =>
          supabaseResponse.cookies.set(name, value, options)
        );
      },
    },
  });

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (isProtected && !user) {
    const loginUrl = request.nextUrl.clone();
    loginUrl.pathname = '/auth/login';
    loginUrl.searchParams.set('next', pathname);
    return NextResponse.redirect(loginUrl);
  }

  if (user && needsConsentCheck) {
    const hasConsentCookie =
      request.cookies.get('elenchum_consent')?.value === user.id;

    if (!hasConsentCookie) {
      const { data: prof } = await supabase
        .from('profiles')
        .select('consents_accepted_at')
        .eq('id', user.id)
        .maybeSingle();

      if (prof && !prof.consents_accepted_at) {
        const consentUrl = request.nextUrl.clone();
        consentUrl.pathname = '/onboarding';
        return NextResponse.redirect(consentUrl);
      }

      if (prof?.consents_accepted_at) {
        supabaseResponse.cookies.set('elenchum_consent', user.id, {
          path: '/',
          maxAge: 60 * 60 * 24 * 30,
          sameSite: 'lax',
        });
      }
    }
  }

  return supabaseResponse;
}
