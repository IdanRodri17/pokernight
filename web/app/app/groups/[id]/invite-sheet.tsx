import { PRIMARY } from "@/lib/button";
import { CopyButton } from "@/lib/share-buttons";
import { Sheet } from "@/lib/sheet";

export function InviteSheet({ code, onClose }: { code: string; onClose: () => void }) {
  return (
    <Sheet title="Invite a friend" onClose={onClose}>
      <p className="text-[15px] text-muted">
        They sign up and choose &ldquo;Join with a code&rdquo;. Anyone with the code can sit down at
        this table.
      </p>
      <p className="my-5 rounded-3xl bg-black/30 py-5 text-center text-4xl font-bold tracking-[0.2em] select-all">
        {code}
      </p>
      <CopyButton text={code} label="Copy the code" className={`${PRIMARY} w-full`} />
    </Sheet>
  );
}
