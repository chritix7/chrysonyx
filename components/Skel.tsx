/** Golden shimmering placeholders while something loads. */
export default function Skel({ rows = 4, card = false }: { rows?: number; card?: boolean }) {
  return (
    <div className="space-y-1.5" aria-busy="true" aria-label="Loading">
      {card && <div className="skel h-36 rounded-[18px]" />}
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="skel-row">
          <span className="skel h-7 w-7 shrink-0 rounded-full" />
          <span className="flex min-w-0 flex-1 flex-col gap-1.5">
            <span className="skel h-2.5 rounded-full" style={{ width: `${70 - ((i * 17) % 35)}%` }} />
            <span className="skel h-2 w-1/3 rounded-full opacity-70" />
          </span>
          <span className="skel h-3 w-14 rounded-full" />
        </div>
      ))}
    </div>
  );
}
