import { getOverview, getTopRules, listSessionSummaries } from '../_store';

export const dynamic = 'force-dynamic';

export async function GET(req: Request) {
  const url = new URL(req.url);
  const to = Number(url.searchParams.get('to') || Date.now());
  const from = Number(url.searchParams.get('from') || (to - 24 * 60 * 60 * 1000));

  return Response.json({
    sessions: listSessionSummaries(from, to),
    overview: getOverview(from, to),
    top_rules: getTopRules(from, to),
    from,
    to
  });
}
