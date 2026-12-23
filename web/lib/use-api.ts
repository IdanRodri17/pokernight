"use client";

import { useSession } from "next-auth/react";
import { useCallback } from "react";
import useSWR, { type SWRConfiguration } from "swr";

import { apiFetch } from "@/lib/api";
import { apiError } from "@/lib/api-error";

/** A failed API call. `status` lets a screen tell "not found" (404) from
 *  "offline" (0) or a server error. */
export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

/** Call the API and return the parsed body, throwing an ApiError on any failure. */
export async function apiRequest<T>(
  path: string,
  token: string | undefined,
  options?: RequestInit,
): Promise<T> {
  let res: Response;
  try {
    res = await apiFetch(path, token, options);
  } catch {
    throw new ApiError("Couldn't reach the server. Try again.", 0);
  }
  const body = await res.json().catch(() => null);
  if (!res.ok) {
    throw new ApiError(apiError(body, "Something went wrong. Try again."), res.status);
  }
  return body as T;
}

/**
 * Load an authenticated GET endpoint, e.g. `useApi<Group>(`/groups/${id}`)`.
 * Pass `null` to wait until something is known. Data refreshes when the user
 * comes back to the tab, which matters at a table where several phones edit
 * the same night. A 4xx is final; only network and server errors are retried.
 */
export function useApi<T>(path: string | null, options?: SWRConfiguration<T, ApiError>) {
  const { data: session } = useSession();
  const token = session?.accessToken;
  return useSWR<T, ApiError>(
    path && token ? [path, token] : null,
    ([p, t]: [string, string]) => apiRequest<T>(p, t),
    {
      shouldRetryOnError: (err: ApiError) => err.status === 0 || err.status >= 500,
      ...options,
    },
  );
}

/** Returns `send(method, path, body?)` for writes. Throws an ApiError on failure. */
export function useApiSend() {
  const { data: session } = useSession();
  const token = session?.accessToken;
  return useCallback(
    <T>(method: "POST" | "PUT" | "PATCH" | "DELETE", path: string, body?: unknown) =>
      apiRequest<T>(path, token, {
        method,
        body: body === undefined ? undefined : JSON.stringify(body),
      }),
    [token],
  );
}

/** The message to show for anything a `send` can throw. */
export function errorMessage(err: unknown): string {
  return err instanceof Error ? err.message : "Something went wrong. Try again.";
}
