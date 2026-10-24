export function GuardFallback({ dark = false }: { dark?: boolean }) {
  return (
    <div
      role="status"
      aria-live="polite"
      className={
        dark
          ? "flex flex-1 items-center justify-center bg-courier"
          : "flex flex-1 items-center justify-center"
      }
    >
      <span className="size-10 animate-spin rounded-full border-4 border-mint border-t-transparent" />
    </div>
  );
}
