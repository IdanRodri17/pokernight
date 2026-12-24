import { SECONDARY } from "@/lib/button";
import { Logo } from "@/lib/chip";
import { type Back, Screen } from "@/lib/screen";
import type { Tab } from "@/lib/tab-bar";
import type { ApiError } from "@/lib/use-api";

export function ErrorNote({ children }: { children: React.ReactNode }) {
  return (
    <p role="alert" className="rounded-2xl bg-down/25 px-4 py-3 text-[15px]">
      {children}
    </p>
  );
}

export function Loading() {
  return (
    <div className="flex animate-appear flex-col items-center gap-3 py-12 text-sm text-muted">
      <Logo size={44} className="animate-spin [animation-duration:1.6s]" />
      Loading…
    </div>
  );
}

/** Says why there is nothing here yet, and what to do about it. */
export function Empty({ title, children }: { title: string; children?: React.ReactNode }) {
  return (
    <div className="rounded-3xl bg-panel px-6 py-8 text-center">
      <p className="font-semibold">{title}</p>
      {children && <div className="mx-auto mt-1 max-w-xs text-[15px] text-muted">{children}</div>}
    </div>
  );
}

/** What a whole screen shows until its data is there: loading, not theirs, or an error. */
export function ScreenState({
  error,
  missing,
  back,
  tab,
  title = "",
  onRetry,
}: {
  error: ApiError | undefined;
  missing: string; // shown for a 404, e.g. "This table doesn't exist."
  back?: Back;
  tab?: Tab;
  title?: string;
  onRetry: () => void;
}) {
  // A 401 is already on its way to the login page (see lib/api.ts).
  const loading = !error || error.status === 401;
  return (
    <Screen title={title} back={back} tab={tab}>
      {loading ? (
        <Loading />
      ) : (
        <Empty title={error.status === 404 ? missing : error.message}>
          {error.status !== 404 && (
            <button type="button" onClick={onRetry} className={`${SECONDARY} mt-4`}>
              Try again
            </button>
          )}
        </Empty>
      )}
    </Screen>
  );
}
