import type { Metadata } from 'next';
import { createClient } from '@/lib/supabase/server';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;

  try {
    const supabase = await createClient();
    if (!supabase) {
      return {
        title: 'Debate Archive — elenchum',
        description: 'Structured human debates without AI crutches.',
      };
    }
    const { data } = await supabase
      .from('debates')
      .select('status, winner_side, topics(title, pro_position, con_position, category)')
      .eq('id', id)
      .maybeSingle();

    const topic = Array.isArray(data?.topics) ? data.topics[0] : data?.topics;
    if (!topic?.title) {
      return {
        title: 'Debate Archive — elenchum',
        description: 'Structured human debates without AI crutches.',
      };
    }

    const title = `${topic.title} — elenchum`;
    const description = `PRO: ${topic.pro_position} · CON: ${topic.con_position}`.slice(
      0,
      200
    );

    return {
      title,
      description,
      openGraph: {
        title,
        description,
        type: 'article',
        siteName: 'elenchum',
        url: `https://elenchum.com/archive/${id}`,
      },
      twitter: {
        card: 'summary',
        title,
        description,
      },
    };
  } catch {
    return {
      title: 'Debate Archive — elenchum',
      description: 'Structured human debates without AI crutches.',
    };
  }
}

export default function ArchiveDetailLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}
