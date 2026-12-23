/**
 * Auth.js rewrites the login cookie on every request, to keep extending it. We only
 * want it written at login: the API token inside runs out after 30 days whatever the
 * cookie says, and a response still on its way while someone signs out would sign
 * them back in.
 */
export function withoutRenewal(response: Response): Response {
  const kept = new Response(response.body, response);
  kept.headers.delete("set-cookie");
  return kept;
}
