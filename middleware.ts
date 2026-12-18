// Login gate for the whole desk (security audit 2026-12-16, EXT-03).
//
// The desk shows the live bot's positions, P&L and closed trades, so every page
// and every GET API needs HTTP Basic auth (DESK_USER / DESK_PASSWORD, Vercel env).
// The bot's ingest POSTs skip this gate: those routes check x-bot-ingest-secret
// themselves, and the bot does not send Basic auth.
//
// Fails closed: if DESK_USER or DESK_PASSWORD is unset, nothing is served.

import { NextRequest, NextResponse } from 'next/server';

const INGEST_POST_PATHS = new Set(['/api/snapshot', '/api/invent-scoreboard']);

function safeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

function authorized(header: string | null, user: string, pass: string): boolean {
  if (!header || !header.startsWith('Basic ')) return false;
  let decoded: string;
  try {
    decoded = atob(header.slice(6).trim());
  } catch {
    return false;
  }
  const i = decoded.indexOf(':');
  if (i < 0) return false;
  const okUser = safeEqual(decoded.slice(0, i), user);
  const okPass = safeEqual(decoded.slice(i + 1), pass);
  return okUser && okPass;
}

export function middleware(req: NextRequest) {
  if (req.method === 'POST' && INGEST_POST_PATHS.has(req.nextUrl.pathname)) {
    return NextResponse.next();
  }

  const user = process.env.DESK_USER;
  const pass = process.env.DESK_PASSWORD;
  if (!user || !pass) {
    return new NextResponse('Desk login is not configured.', {
      status: 503,
      headers: { 'cache-control': 'no-store' },
    });
  }

  if (authorized(req.headers.get('authorization'), user, pass)) {
    return NextResponse.next();
  }

  return new NextResponse('Authentication required.', {
    status: 401,
    headers: {
      'WWW-Authenticate': 'Basic realm="Trading Bot Desk", charset="UTF-8"',
      'cache-control': 'no-store',
    },
  });
}

// Everything except Next's hashed static chunks (code only, no data).
export const config = {
  matcher: ['/((?!_next/static|_next/image).*)'],
};
