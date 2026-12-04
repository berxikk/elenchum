import type { MetadataRoute } from 'next';
import { createClient } from '@/lib/supabase/server';

const BASE = 'https://elenchum.com';

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const now = new Date();
  const staticRoutes: MetadataRoute.Sitemap = [
    { url: BASE, lastModified: now, changeFrequency: 'daily', priority: 1 },
    { url: `${BASE}/archive`, lastModified: now, changeFrequency: 'hourly', priority: 0.9 },
    { url: `${BASE}/jury`, lastModified: now, changeFrequency: 'hourly', priority: 0.8 },
    { url: `${BASE}/leaderboard`, lastModified: now, changeFrequency: 'daily', priority: 0.7 },
    { url: `${BASE}/about`, lastModified: now, changeFrequency: 'monthly', priority: 0.5 },
    { url: `${BASE}/rules`, lastModified: now, changeFrequency: 'monthly', priority: 0.5 },
    { url: `${BASE}/legal/privacy`, lastModified: now, changeFrequency: 'yearly', priority: 0.3 },
    { url: `${BASE}/legal/terms`, lastModified: now, changeFrequency: 'yearly', priority: 0.3 },
    { url: `${BASE}/legal/cookies`, lastModified: now, changeFrequency: 'yearly', priority: 0.3 },
    { url: `${BASE}/legal/guidelines`, lastModified: now, changeFrequency: 'yearly', priority: 0.3 },
  ];

  try {
    const supabase = await createClient();
    if (!supabase) return staticRoutes;

    const [{ data: debates }, { data: profiles }] = await Promise.all([
      supabase
        .from('debates')
        .select('id, ended_at, created_at')
        .in('status', ['completed', 'conceded', 'jury_voting'])
        .order('ended_at', { ascending: false })
        .limit(500),
      supabase
        .from('profiles')
        .select('username, updated_at')
        .order('debates_completed', { ascending: false })
        .limit(300),
    ]);

    const debateEntries: MetadataRoute.Sitemap = (debates || []).map((d) => ({
      url: `${BASE}/archive/${d.id}`,
      lastModified: new Date((d.ended_at || d.created_at) as string),
      changeFrequency: 'weekly',
      priority: 0.75,
    }));

    const profileEntries: MetadataRoute.Sitemap = (profiles || []).map((p) => ({
      url: `${BASE}/profile/${encodeURIComponent(p.username as string)}`,
      lastModified: p.updated_at ? new Date(p.updated_at as string) : now,
      changeFrequency: 'weekly',
      priority: 0.5,
    }));

    return [...staticRoutes, ...debateEntries, ...profileEntries];
  } catch {
    return staticRoutes;
  }
}
