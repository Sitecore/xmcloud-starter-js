import { createHash } from 'node:crypto';
import { Auth0Client } from '@auth0/nextjs-auth0/server';
import type { Locale } from './content';
import { getDemoSegment } from './segments';

const rolesClaim = 'https://signal-desk.example/roles';
const segmentClaim = 'https://signal-desk.example/demo_segment';

export const auth = process.env.AUTH0_DOMAIN && process.env.AUTH0_CLIENT_ID &&
  process.env.AUTH0_CLIENT_SECRET && process.env.AUTH0_SECRET && process.env.APP_BASE_URL
  ? new Auth0Client({
    beforeSessionSaved: async (session) => ({
      ...session,
      user: { sub: session.user.sub, [rolesClaim]: session.user[rolesClaim], [segmentClaim]: session.user[segmentClaim] },
    }),
  }) : null;

export async function getVisitor() {
  const session = await auth?.getSession();
  if (!session) return { audience: 'guest' as const };

  const roles: unknown = session.user[rolesClaim];
  const audience = Array.isArray(roles) && roles.includes('business_buyer') ? 'business_buyer' : 'consumer';
  return {
    audience,
    segment: getDemoSegment(audience, session.user[segmentClaim]),
    visitorId: createHash('sha256').update(`${process.env.AUTH0_DOMAIN}:${session.user.sub}`).digest('hex'),
  };
}

export async function getAudience() {
  return (await getVisitor()).audience;
}

export function authLink(locale: Locale, signedIn: boolean) {
  const returnTo = encodeURIComponent(`/${locale}`);
  return signedIn ? `/auth/logout?returnTo=${returnTo}` : `/auth/login?ui_locales=${locale}&returnTo=${returnTo}`;
}
