import type { Metadata } from 'next';
import { createClient } from '@/lib/supabase/server';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ username: string }>;
}): Promise<Metadata> {
  const { username } = await params;
  const cleanUser = decodeURIComponent(username);

  try {
    const supabase = await createClient();
    if (!supabase) {
      return {
        title: `@${cleanUser} — elenchum`,
        description: 'Debater profile on elenchum.',
      };
    }
    const { data } = await supabase
      .from('profiles')
      .select(
        'username, display_name, bio, debates_completed, debates_won, reliability_score'
      )
      .eq('username', cleanUser)
      .maybeSingle();

    if (!data) {
      return {
        title: `@${cleanUser} — elenchum`,
        description: 'Debater profile on elenchum.',
      };
    }

    const name = data.display_name || `@${data.username}`;
    const title = `${name} (@${data.username}) — elenchum`;
    const stats = `${data.debates_completed} debates · ${data.debates_won} wins · ${data.reliability_score}% reliability`;
    const description = data.bio ? `${data.bio} — ${stats}` : stats;

    return {
      title,
      description: description.slice(0, 200),
      openGraph: {
        title,
        description: description.slice(0, 200),
        type: 'profile',
        siteName: 'elenchum',
        url: `https://elenchum.com/profile/${data.username}`,
      },
      twitter: {
        card: 'summary',
        title,
        description: description.slice(0, 200),
      },
    };
  } catch {
    return {
      title: `@${cleanUser} — elenchum`,
      description: 'Debater profile on elenchum.',
    };
  }
}

export default function ProfileLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}
