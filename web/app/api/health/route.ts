/** Is the web server up? It keeps answering when the API is down. */
export function GET() {
  return Response.json({ status: "ok" });
}
