import { getSessionReport } from '../../../_store';

export const dynamic = 'force-dynamic';

export async function GET(_req: Request, ctx: { params: { id: string } }) {
  if (!ctx.params?.id) {
    return Response.json({ error: 'Session id is required' }, { status: 400 });
  }
  const sessionId = decodeURIComponent(ctx.params.id);
  const report = getSessionReport(sessionId);
  if (!report) {
    return Response.json({ error: 'Session not found' }, { status: 404 });
  }
  return Response.json({ session_id: sessionId, ...report });
}
