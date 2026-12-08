import type { MetadataRoute } from 'next';
import { webEnv } from '../config/env';

export const dynamic = 'force-dynamic';

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [{ userAgent: '*', allow: '/', disallow: ['/api/'] }],
    sitemap: `${webEnv().siteUrl.replace(/[/]+$/, '')}/sitemap.xml`,
  };
}
