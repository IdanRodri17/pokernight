import { Logo } from "@/lib/chip";

/** A page with only something to say, and what to do next. */
export function MessageScreen({
  title,
  text,
  children,
}: {
  title: string;
  text: string;
  children?: React.ReactNode;
}) {
  return (
    <main className="mx-auto flex min-h-dvh max-w-sm flex-col items-center justify-center px-6 py-10 text-center">
      <Logo size={72} />
      <h1 className="mt-6 text-2xl font-bold tracking-tight text-balance">{title}</h1>
      <p className="mt-1.5 text-pretty text-muted">{text}</p>
      {children && <div className="mt-7 flex w-full flex-col gap-3">{children}</div>}
    </main>
  );
}
