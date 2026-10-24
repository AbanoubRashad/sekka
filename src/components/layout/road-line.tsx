/** The signature dashed road line, drawn along the bottom of hero sections (below the content). */
export function RoadLine({ className }: { className?: string }) {
  const d = "M-40 500 C 240 520, 460 400, 760 430 S 1200 520, 1500 360";
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 1440 520"
      preserveAspectRatio="xMidYMax slice"
      className={className}
      fill="none"
    >
      <path d={d} stroke="var(--courier-surface)" strokeWidth="70" />
      <path d={d} stroke="var(--mint)" strokeWidth="4" strokeDasharray="22 22" />
    </svg>
  );
}
