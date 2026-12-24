"use client";

import { getSession, useSession } from "next-auth/react";
import { useCallback, useState } from "react";
import useSWR, { type SWRConfiguration } from "swr";
import useSWRInfinite, { type SWRInfiniteConfiguration } from "swr/infinite";

import { apiFetch } from "@/lib/api";
import { apiError } from "@/lib/api-error";

/** A failed API call. `status` lets a screen tell "not found" (404) from
 *  "offline" (0) or a server error; `body` is the answer, if there was one. */
export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly body?: unknown,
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
    throw new ApiError(apiError(body, "Something went wrong. Try again."), res.status, body);
  }
  return body as T;
}

/** Network and server errors may pass; what a 4xx says is final. */
export const worthRetrying = (err: ApiError) => err.status === 0 || err.status >= 500;

const DEFAULTS = {
  // Opening a screen always asks again. By default SWR skips that for two seconds,
  // so closing a night and going straight back showed the old leaderboard.
  dedupingInterval: 0,
  shouldRetryOnError: worthRetrying,
};

/**
 * Load an authenticated GET endpoint, e.g. `useApi<Group>(`/groups/${id}`)`.
 * Pass `null` to wait until something is known. Data refreshes when the user
 * comes back to the tab, which matters at a table where several phones edit
 * the same night.
 */
export function useApi<T>(path: string | null, options?: SWRConfiguration<T, ApiError>) {
  const { data: session } = useSession();
  const token = session?.accessToken;
  return useSWR<T, ApiError>(
    path && token ? [path, token] : null,
    ([p, t]: [string, string]) => apiRequest<T>(p, t),
    { ...DEFAULTS, ...options },
  );
}

/** Load a long list page by page. The API takes `limit`, and as `cursor` the id of the
 *  last row the screen already has. */
export function useApiPages<T extends { id: string }>(
  path: string,
  pageSize: number,
  options?: SWRInfiniteConfiguration<T[], ApiError>,
) {
  const { data: session } = useSession();
  const token = session?.accessToken;
  const {
    data: pages,
    error,
    size,
    setSize,
    mutate,
  } = useSWRInfinite<T[], ApiError>(
    (_: number, previous: T[] | null) => {
      if (!token || (previous && previous.length < pageSize)) return null;
      const query = new URLSearchParams({ limit: String(pageSize) });
      if (previous) query.set("cursor", previous[previous.length - 1].id);
      return [`${path}?${query}`, token];
    },
    ([p, t]: [string, string]) => apiRequest<T[]>(p, t),
    { ...DEFAULTS, ...options },
  );
  return {
    rows: pages?.flat(),
    error,
    mutate,
    hasMore: pages?.at(-1)?.length === pageSize,
    loadingMore: pages !== undefined && pages.length < size,
    loadMore: () => setSize(size + 1),
  };
}

/** Returns `send(method, path, body?)` for writes. Throws an ApiError on failure. */
export function useApiSend() {
  const { data, status } = useSession();
  return useCallback(
    async <T>(method: "POST" | "PUT" | "PATCH" | "DELETE", path: string, body?: unknown) => {
      // On a slow connection a tap can come before the session has loaded.
      const session = status === "loading" ? await getSession() : data;
      return apiRequest<T>(path, session?.accessToken, {
        method,
        body: body === undefined ? undefined : JSON.stringify(body),
      });
    },
    [data, status],
  );
}

/** Runs writes, showing when one is under way and why the last one failed, so a tap
 *  that didn't work is never silent: `run(() => send("POST", ...))`. */
export function useAction() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const run = useCallback(async (action: () => Promise<unknown>) => {
    setBusy(true);
    setError(null);
    try {
      await action();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }, []);
  return { run, busy, error };
}

/** The message to show for anything a `send` can throw. */
export function errorMessage(err: unknown): string {
  return err instanceof Error ? err.message : "Something went wrong. Try again.";
}
