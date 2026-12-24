"use client";

import { useSession } from "next-auth/react";
import { useEffect, useState } from "react";

import { apiFetch } from "@/lib/api";

/**
 * A picture the API draws, once `load` is called. The endpoint needs the login token,
 * which an <img src> can't send, so the picture is fetched and shown from memory.
 */
export function useApiImage(path: string) {
  const { data: session } = useSession();
  const [blob, setBlob] = useState<Blob | null>(null);
  const [url, setUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(
    () => () => {
      if (url) URL.revokeObjectURL(url);
    },
    [url],
  );

  async function load() {
    setLoading(true);
    setError("");
    try {
      const res = await apiFetch(path, session?.accessToken);
      if (!res.ok) throw new Error(`The picture answered ${res.status}`);
      const picture = await res.blob();
      setBlob(picture);
      setUrl(URL.createObjectURL(picture));
    } catch {
      setError("The picture didn't work out. Try again.");
    } finally {
      setLoading(false);
    }
  }

  return { url, blob, loading, error, load };
}

export type ApiImage = ReturnType<typeof useApiImage>;
