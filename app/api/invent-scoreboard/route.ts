// Invent / paper-tests scoreboard ingest + serve.
//
// GET  /api/invent-scoreboard — public scoreboard (from Vercel Blob).
// POST /api/invent-scoreboard — bot pushes JSON; auth via x-bot-ingest-secret.

import { INVENT_SCOREBOARD_PATH, readJsonBlob, writeJsonBlob } from '@/lib/blob';
import { EMPTY_INVENT_SCOREBOARD, normalizeInventScoreboard } from '@/lib/defaults';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const data = await readJsonBlob(INVENT_SCOREBOARD_PATH, EMPTY_INVENT_SCOREBOARD);
    return Response.json(normalizeInventScoreboard(data), {
      headers: {
        'cache-control': 's-maxage=4, stale-while-revalidate=12',
      },
    });
  } catch {
    return Response.json(EMPTY_INVENT_SCOREBOARD);
  }
}

export async function POST(req: Request) {
  const secret = process.env.BOT_INGEST_SECRET;
  if (!secret || req.headers.get('x-bot-ingest-secret') !== secret) {
    return Response.json({ error: 'unauthorized' }, { status: 401 });
  }
  if (!process.env.BLOB_READ_WRITE_TOKEN) {
    return Response.json({ error: 'BLOB_READ_WRITE_TOKEN not configured' }, { status: 500 });
  }

  let raw: unknown;
  try {
    raw = await req.json();
  } catch {
    return Response.json({ error: 'invalid JSON body' }, { status: 400 });
  }

  const board = normalizeInventScoreboard(raw);
  if (!board.updated_at) {
    board.updated_at = new Date().toISOString();
  }
  delete board.error;

  try {
    const written = await writeJsonBlob(INVENT_SCOREBOARD_PATH, board);
    return Response.json({
      ok: true,
      url: written.url,
      bytes: written.bytes,
      sections: board.sections.length,
      rows: board.sections.reduce((n, s) => n + s.rows.length, 0),
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'write failed';
    return Response.json({ error: message }, { status: 500 });
  }
}
