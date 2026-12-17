export function SectionNote({
  id,
  title,
  children,
}: {
  id: string;
  title: string;
  children: string;
}) {
  return (
    <section aria-labelledby={id} className="flex flex-col gap-2">
      <h2 id={id} className="font-display text-2xl">
        {title}
      </h2>
      <p role="note" className="rounded-md border border-dashed border-border px-4 py-3 text-muted">
        {children}
      </p>
    </section>
  );
}
