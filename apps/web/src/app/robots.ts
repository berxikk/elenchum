import type { MetadataRoute } from 'next';

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: '*',
      allow: ['/', '/archive', '/jury', '/leaderboard', '/about', '/rules', '/legal/'],
      disallow: ['/admin/', '/api/', '/auth/', '/debate/', '/invite/', '/onboarding'],
    },
    sitemap: 'https://elenchum.com/sitemap.xml',
  };
}
