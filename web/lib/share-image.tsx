"use client";

import { PRIMARY, SECONDARY } from "@/lib/button";
import { Icon } from "@/lib/icons";
import { ErrorNote } from "@/lib/states";
import type { ApiImage } from "@/lib/use-api-image";

/** A picture the API draws: make it, look at it, then send or keep it. */
export function ShareImage({
  image: { url, blob, loading, error, load },
  fileName,
  alt,
  label,
}: {
  image: ApiImage;
  fileName: string;
  alt: string;
  label: string;
}) {
  const file = blob && new File([blob], fileName, { type: "image/png" });
  // Phones can hand a file to WhatsApp; most computers can only save it.
  const canShare = file !== null && navigator.canShare?.({ files: [file] });

  if (!url) {
    return (
      <div className="flex flex-col gap-3">
        <button type="button" onClick={load} disabled={loading} className={PRIMARY}>
          <Icon name="share" size={20} /> {loading ? "Drawing the picture…" : label}
        </button>
        {error && <ErrorNote>{error}</ErrorNote>}
      </div>
    );
  }
  return (
    <div className="flex animate-fade flex-col gap-3">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={url} alt={alt} className="w-full rounded-3xl" />
      <div className="flex gap-3 *:flex-1">
        <a href={url} download={fileName} className={canShare ? SECONDARY : PRIMARY}>
          <Icon name="download" size={20} /> Save
        </a>
        {canShare && (
          <button
            type="button"
            // Closing the share sheet without sending counts as an error; it isn't one.
            onClick={() => navigator.share({ files: [file] }).catch(() => {})}
            className={PRIMARY}
          >
            <Icon name="share" size={20} /> Send
          </button>
        )}
      </div>
    </div>
  );
}
