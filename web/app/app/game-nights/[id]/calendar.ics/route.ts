import { auth } from "@/auth";
import { icsFile } from "@/lib/calendar";
import type { GameNight } from "@/lib/game-nights";

const API_URL = process.env.API_INTERNAL_URL ?? "http://localhost:8000";

/** Served from an address instead of made in the browser: opening one of these is what
 *  gets an iPhone to offer "Add to Calendar". */
export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const [{ id }, session] = await Promise.all([params, auth()]);
  const res = await fetch(`${API_URL}/game-nights/${encodeURIComponent(id)}`, {
    headers: { Authorization: `Bearer ${session?.accessToken}` },
    cache: "no-store",
  });
  if (!res.ok) return new Response("This game isn't available.", { status: res.status });
  const night: GameNight = await res.json();
  const page = new URL(`/app/groups/${night.group_id}`, process.env.AUTH_URL ?? request.url);
  return new Response(icsFile(night, page.href), {
    headers: {
      "content-type": "text/calendar; charset=utf-8",
      "content-disposition": 'inline; filename="poker-night.ics"',
      "cache-control": "private, no-store",
    },
  });
}
