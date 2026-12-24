/** Longer text to read, such as the privacy page. */
export function Article({ children }: { children: React.ReactNode }) {
  return (
    <article className="flex flex-col gap-7 px-2 pb-6 text-[17px] leading-relaxed text-ivory/90">
      {children}
    </article>
  );
}

export function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section>
      <h2 className="mb-2 text-xl font-bold tracking-tight text-ivory">{title}</h2>
      <div className="flex flex-col gap-3 [&_b]:font-semibold [&_b]:text-ivory">{children}</div>
    </section>
  );
}
