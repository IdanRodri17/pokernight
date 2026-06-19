"use client";

import { useEffect, useRef, useState } from "react";

import { apiFetch } from "@/lib/api";

/**
 * Fetches a hand's auth-gated card-image PNG as a blob and exposes it as an
 * object URL. The endpoint needs a Bearer token, so it can't be used directly
 * as an <img src> — callers trigger load() (on click, or when a tile scrolls
 * into view) and render `url`. The object URL is revoked on unmount/change.
 */
export function useCardImage(handId: string, token: string | undefined) {
  const [url, setUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const blobRef = useRef<Blob | null>(null);
  const startedRef = useRef(false);

  useEffect(
    () => () => {
      if (url) URL.revokeObjectURL(url);
    },
    [url],
  );

  async function load() {
    if (!token || startedRef.current) return;
    startedRef.current = true;
    setLoading(true);
    setError("");
    try {
      const res = await apiFetch(`/hands/${handId}/card-image`, token);
      if (res.ok) {
        const blob = await res.blob();
        blobRef.current = blob;
        setUrl(URL.createObjectURL(blob));
      } else {
        setError("Couldn't generate the card image.");
        startedRef.current = false; // allow a retry
      }
    } catch {
      setError("Couldn't reach the server. Try again.");
      startedRef.current = false;
    } finally {
      setLoading(false);
    }
  }

  return { url, loading, error, load, blob: () => blobRef.current };
}
