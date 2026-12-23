import { ApiError, apiRequest } from "@/lib/use-api";

const TIMEOUT_MS = 100_000; // the card reader can take over a minute to wake up

/** Send a photo of the table to be read. Throws an ApiError worth showing as it is. */
export async function readPhoto<T>(
  path: string,
  token: string | undefined,
  photo: File,
): Promise<T> {
  const body = new FormData();
  body.append("file", photo);
  const signal = AbortSignal.timeout(TIMEOUT_MS);
  try {
    return await apiRequest<T>(path, token, { method: "POST", body, signal });
  } catch (err) {
    if (!signal.aborted) throw err;
    throw new ApiError(
      "That took too long — the card reader may be waking up. Try again.",
      0,
    );
  }
}
