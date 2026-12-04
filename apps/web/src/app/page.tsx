import { createClient } from '@/lib/supabase/server';
import { HomeContent } from '@/components/HomeContent';

export const dynamic = 'force-dynamic';

export default async function HomePage() {
  let signedIn = false;
  const supabase = await createClient();
  if (supabase) {
    const {
      data: { session },
    } = await supabase.auth.getSession();
    signedIn = Boolean(session?.user);
  }

  return <HomeContent signedIn={signedIn} />;
}
