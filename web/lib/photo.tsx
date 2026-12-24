import { SMALL } from "@/lib/button";
import { Logo } from "@/lib/chip";
import { Icon } from "@/lib/icons";

/** Opens the camera, or a file picker on a computer. The input is only invisible, not
 *  hidden, so the keyboard reaches it. */
export function PhotoButton({
  onPhoto,
  className,
  children,
}: {
  onPhoto: (photo: File) => void;
  className: string;
  children: React.ReactNode;
}) {
  return (
    <label
      className={`${className} relative cursor-pointer has-focus-visible:outline-3 has-focus-visible:outline-offset-3`}
    >
      <input
        type="file"
        accept="image/*"
        capture="environment"
        className="sr-only"
        onChange={(e) => {
          const photo = e.target.files?.[0];
          e.target.value = ""; // so the same photo can be chosen again
          if (photo) onPhoto(photo);
        }}
      />
      <Icon name="camera" size={20} />
      {children}
    </label>
  );
}

export function ReadingPhoto() {
  return (
    <div role="status" className="flex flex-col items-center gap-3 py-10 text-center">
      <Logo size={48} className="animate-spin [animation-duration:1.6s]" />
      <p className="font-medium">Reading the cards…</p>
      <p className="-mt-2 text-[15px] text-muted">
        The first photo of the evening can take half a minute.
      </p>
    </div>
  );
}

/** What the card reader wasn't sure about. */
export function PhotoDoubts({
  reasons,
  onPhoto,
}: {
  reasons: string[];
  onPhoto: (photo: File) => void;
}) {
  return (
    <section className="rounded-3xl bg-panel p-5">
      <h2 className="font-semibold">This photo was hard to read</h2>
      <p className="mt-0.5 text-[15px] text-muted">Check the cards, and tap any that is wrong.</p>
      {reasons.length > 0 && (
        <ul className="mt-2 list-disc pl-5 text-[15px] text-muted">
          {reasons.map((reason) => (
            <li key={reason}>{reason}</li>
          ))}
        </ul>
      )}
      <PhotoButton onPhoto={onPhoto} className={`${SMALL} mt-4`}>
        Take another photo
      </PhotoButton>
    </section>
  );
}
