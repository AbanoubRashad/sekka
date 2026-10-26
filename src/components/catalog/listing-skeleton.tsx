/** Placeholder while a landing page streams in on client navigation. */
export function ListingSkeleton() {
  const block = "animate-pulse rounded-card bg-line/70 motion-reduce:animate-none";
  return (
    <div aria-hidden="true" className="flex flex-1 flex-col">
      <div className="h-20 bg-violet" />
      <div className="h-56 bg-violet/95" />
      <div className="mx-auto grid w-full max-w-[1240px] gap-5 px-6 py-10 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {Array.from({ length: 4 }, (_, i) => (
          <div key={i} className={`${block} h-64`} />
        ))}
      </div>
    </div>
  );
}
