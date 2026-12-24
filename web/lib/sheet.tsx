"use client";

import { useEffectEvent, useId, useLayoutEffect, useRef } from "react";

import { ICON } from "@/lib/button";
import { Icon } from "@/lib/icons";

/** A panel that slides up over the screen for one small task. Render it to open it.
 *  The browser's own dialog keeps the focus inside, closes on Escape and on Android's
 *  back gesture, and returns the focus to the button that opened it. Mark the field
 *  to start typing in with `data-focus`. */
export function Sheet({
  title,
  onClose,
  children,
}: {
  title: React.ReactNode;
  onClose: () => void;
  children: React.ReactNode;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  const closed = useEffectEvent(onClose); // Escape, or the back gesture
  useLayoutEffect(() => {
    const element = dialog.current!;
    // The event comes late: by then React may have opened the dialog again.
    const onNativeClose = () => !element.open && closed();
    element.addEventListener("close", onNativeClose);
    element.showModal();
    (element.querySelector<HTMLElement>("[data-focus]") ?? element).focus();
    return () => {
      element.removeEventListener("close", onNativeClose);
      element.close(); // before it is removed, or the browser forgets where the focus was
    };
  }, []);

  return (
    <dialog
      ref={dialog}
      aria-labelledby={titleId}
      onClick={(e) => e.target === e.currentTarget && onClose()} // on the dark part
      className="mx-auto mt-auto mb-0 max-h-[92dvh] w-full max-w-none animate-rise overflow-y-auto rounded-t-[30px] bg-panel text-ivory outline-none backdrop:animate-fade backdrop:bg-[#0a0a0dbf] sm:mb-auto sm:max-w-md sm:rounded-[30px]"
    >
      <div className="px-5 pt-4 pb-[max(env(safe-area-inset-bottom),1.5rem)]">
        <div className="mb-3 flex min-h-11 items-center justify-between gap-3">
          <h2 id={titleId} className="min-w-0 text-lg font-semibold tracking-tight">
            {title}
          </h2>
          <button type="button" onClick={onClose} aria-label="Close" className={`${ICON} -mr-2`}>
            <Icon name="close" size={22} />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  );
}
