import createMiddleware from 'next-intl/middleware';
import { defineRouting } from 'next-intl/routing';
import { NextResponse, type NextRequest } from 'next/server';
import { webEnv } from './config/env';
import { isDevelopment } from './config/phase';
import { contentSecurityPolicy } from './lib/csp';
import { siteLocales } from './lib/locales';
import { pickLocale } from './lib/preferred-locale';

const SECONDS_PER_DAY = 86_400;
const handlers = new Map<string, ReturnType<typeof createMiddleware>>();

/** Le routage suit la table des langues : un gestionnaire par liste de langues, créé à la demande. */
function handlerFor(locales: readonly string[], source: string) {
  const key = `${source}|${locales.join(',')}`;
  let handler = handlers.get(key);
  if (!handler) {
    handler = createMiddleware(defineRouting({ locales, defaultLocale: source, localePrefix: 'always', localeDetection: false, localeCookie: false }));
    handlers.set(key, handler);
  }
  return handler;
}

export default async function proxy(request: NextRequest): Promise<NextResponse> {
  const env = webEnv();
  const { languages, source } = await siteLocales();
  const codes = languages.map((language) => language.code);
  const { pathname, search } = request.nextUrl;
  const first = pathname.split('/')[1] ?? '';

  // Un nonce par requête. La politique passe aussi dans la requête : Next y lit le nonce pour ses propres scripts.
  const nonce = Buffer.from(crypto.randomUUID()).toString('base64');
  const policy = contentSecurityPolicy({ nonce, mediaHost: env.mediaHost, development: isDevelopment(), measurementId: env.analytics.measurementId, gtmId: env.analytics.gtmId, sentryDsn: env.sentry.publicDsn });
  const guarded = (response: NextResponse) => {
    response.headers.set('Content-Security-Policy', policy);
    return response;
  };
  const withNonce = () => {
    request.headers.set('x-nonce', nonce);
    request.headers.set('Content-Security-Policy', policy);
  };

  if (!codes.includes(first)) {
    // `/xx` : un segment qui ressemble à une langue mais n'en est pas une tombe en 404 dans la page, sans redirection.
    if (/^[a-z]{2,3}(-[A-Za-z0-9]{2,8})*$/.test(first)) {
      withNonce();
      return guarded(NextResponse.next({ request: { headers: request.headers } }));
    }
    const chosen = env.localeDetection
      ? pickLocale({ cookie: request.cookies.get(env.localeCookie.name)?.value, acceptLanguage: request.headers.get('accept-language') ?? undefined, locales: codes, source })
      : source;
    const target = request.nextUrl.clone();
    target.pathname = `/${chosen}${pathname === '/' ? '' : pathname}`;
    target.search = search;
    const redirect = NextResponse.redirect(target, 307);
    redirect.headers.set('Vary', 'Accept-Language, Cookie');
    return redirect;
  }

  withNonce();
  const response = guarded((await handlerFor(codes, source)(request)) as NextResponse);
  if (request.cookies.get(env.localeCookie.name)?.value !== first) {
    // Préférence de langue : aucune donnée personnelle, lue seulement par ce proxy.
    response.cookies.set(env.localeCookie.name, first, {
      path: '/',
      sameSite: 'lax',
      httpOnly: true,
      secure: env.siteUrl.startsWith('https:'),
      maxAge: env.localeCookie.days * SECONDS_PER_DAY,
    });
  }
  return response;
}

export const config = { matcher: ['/((?!api|_next|.*[.].*).*)'] };
