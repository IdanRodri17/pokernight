import type { NextRequest } from "next/server";

import { handlers } from "@/auth";
import { withoutRenewal } from "@/lib/fixed-session";

export const { POST } = handlers;

export async function GET(request: NextRequest) {
  const response = await handlers.GET(request);
  return request.nextUrl.pathname.endsWith("/session") ? withoutRenewal(response) : response;
}
