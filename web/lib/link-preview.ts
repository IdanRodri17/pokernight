import type { Metadata } from "next";

/** What WhatsApp and other apps show for a link to one of our pages. */
export function linkPreview(title: string, description: string): Metadata {
  return {
    // They fetch the picture themselves, so they need its full address.
    metadataBase: new URL(process.env.AUTH_URL ?? "http://localhost:3000"),
    title: { absolute: title },
    description,
    openGraph: {
      type: "website",
      siteName: "PokerNight",
      title,
      description,
      images: [{ url: "/link-preview.jpg", width: 1200, height: 630 }],
    },
    twitter: { card: "summary_large_image", title, description },
  };
}
