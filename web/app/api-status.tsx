"use client";

import { useEffect, useState } from "react";

type State = "checking" | "ok" | "down";

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000";

export function ApiStatus() {
  const [state, setState] = useState<State>("checking");

  useEffect(() => {
    let active = true;
    fetch(`${API_URL}/health`)
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error("bad status"))))
      .then((d) => active && setState(d?.database === "connected" ? "ok" : "down"))
      .catch(() => active && setState("down"));
    return () => {
      active = false;
    };
  }, []);

  const label =
    state === "checking"
      ? "Checking API…"
      : state === "ok"
        ? "API + database connected"
        : "API unreachable";
  const dot =
    state === "checking"
      ? "bg-amber-400"
      : state === "ok"
        ? "bg-emerald-400"
        : "bg-red-400";

  return (
    <div className="flex items-center gap-2 rounded-lg border border-neutral-800 bg-neutral-900/60 px-4 py-2 text-sm">
      <span className={`h-2.5 w-2.5 rounded-full ${dot}`} />
      <span className="text-neutral-300">{label}</span>
    </div>
  );
}
