import { readDashboard } from "../../../features/feed/dashboard-server";

export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const profile = params.get("profile");
  if (params.size !== 1 || (profile !== "calm" && profile !== "burst"))
    return new Response(null, { status: 400 });
  const snapshot = await readDashboard(
    profile,
    true,
    AbortSignal.any([request.signal, AbortSignal.timeout(2500)]),
  );
  return Response.json(
    { source: snapshot.source, ageMs: snapshot.ageMs, text: snapshot.text },
    { headers: { "Cache-Control": "private, no-store" } },
  );
}
