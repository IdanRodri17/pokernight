"use client";

import { useState } from "react";

/** Something to send: a text, one of our own pages, or both. */
type Content = { text?: string; path?: string };
type Look = { label: string; className: string };

const fullUrl = (path?: string) => path && new URL(path, window.location.origin).href;

/** Returns whether it is on the clipboard. Browsers only offer that on https, so on a
 *  home network address the text is shown to copy by hand. */
async function copy({ text, path }: Content): Promise<boolean> {
  const all = [text, fullUrl(path)].filter(Boolean).join("\n");
  try {
    await navigator.clipboard.writeText(all);
    return true;
  } catch {
    window.prompt("Copy this:", all);
    return false;
  }
}

/** Opens the phone's share sheet. Most computers have none, so there it copies. */
async function share(content: Content): Promise<boolean> {
  if (!navigator.share) return copy(content);
  // Closing the share sheet without sending counts as an error; it isn't one.
  await navigator.share({ text: content.text, url: fullUrl(content.path) }).catch(() => {});
  return false;
}

function SendButton({ send, label, className }: Look & { send: () => Promise<boolean> }) {
  const [copied, setCopied] = useState(false);

  async function onClick() {
    if (!(await send())) return;
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  }

  return (
    <button type="button" onClick={onClick} className={className}>
      {copied ? "Copied!" : label}
    </button>
  );
}

export function CopyButton({ text, path, ...look }: Content & Look) {
  return <SendButton send={() => copy({ text, path })} {...look} />;
}

export function ShareButton({ text, path, ...look }: Content & Look) {
  return <SendButton send={() => share({ text, path })} {...look} />;
}
