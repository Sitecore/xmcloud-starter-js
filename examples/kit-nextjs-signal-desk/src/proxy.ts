import { NextResponse, type NextRequest } from 'next/server';
import { auth } from './lib/auth';

export function proxy(request: NextRequest) {
  return auth?.middleware(request) ?? NextResponse.next();
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|images/|favicon.ico|sitemap.xml|robots.txt).*)'],
};
