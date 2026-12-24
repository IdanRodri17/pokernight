"use client";

import { getSession, useSession } from "next-auth/react";

import { apiFetch } from "@/lib/api";

/** Returns `download(path, fileName)`, which saves a file the API makes. The API wants to
 *  know who is asking, so a plain link can't do it. */
export function useDownload() {
  const { data, status } = useSession();
  return async (path: string, fileName: string) => {
    // On a slow connection a tap can come before the session has loaded.
    const session = status === "loading" ? await getSession() : data;
    const res = await apiFetch(path, session?.accessToken);
    if (!res.ok) throw new Error("Couldn't get the file. Try again.");
    const url = URL.createObjectURL(await res.blob());
    const link = document.createElement("a");
    link.href = url;
    link.download = fileName;
    link.click();
    URL.revokeObjectURL(url);
  };
}
