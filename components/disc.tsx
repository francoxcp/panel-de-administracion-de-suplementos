import { useId } from "react";

type Props = { color: { bg: string; fg: string }; label: string; children?: React.ReactNode };

/** Disco olímpico visto de frente. El aro gira (ver .disc-ring); lo que va en el centro se queda derecho. */
export function Disc({ color, label, children }: Props) {
  const id = useId();
  const text = label.slice(0, 16);
  return (
    <div className="relative aspect-square w-full">
      <svg viewBox="0 0 400 400" className="disc-ring absolute inset-0 h-full w-full" aria-hidden>
        <defs>
          <path id={`${id}a`} d="M 41 200 A 159 159 0 0 1 359 200" />
          <path id={`${id}b`} d="M 359 200 A 159 159 0 0 1 41 200" />
        </defs>
        <circle cx="200" cy="200" r="198" fill={color.bg} />
        <circle cx="200" cy="200" r="195" fill="none" stroke="#000" strokeOpacity="0.16" strokeWidth="6" />
        <circle cx="200" cy="200" r="186" fill="none" stroke="#fff" strokeOpacity="0.3" strokeWidth="1.5" />
        <circle cx="200" cy="200" r="134" fill="none" stroke="#000" strokeOpacity="0.14" strokeWidth="10" />
        <g fill={color.fg} fontSize="34" textAnchor="middle" dominantBaseline="central" style={{ fontStretch: "125%", fontWeight: 800 }}>
          <text><textPath href={`#${id}a`} startOffset="50%">{text}</textPath></text>
          <text><textPath href={`#${id}b`} startOffset="50%">{text}</textPath></text>
        </g>
      </svg>
      <div aria-hidden className="absolute inset-0 rounded-full bg-[linear-gradient(140deg,rgb(255_255_255/0.32),transparent_38%,rgb(0_0_0/0.2))]" />
      <div className="absolute inset-[17%] overflow-hidden rounded-full bg-white shadow-[0_0_0_4px_rgb(255_255_255/0.85),0_3px_16px_4px_rgb(0_0_0/0.28)]">
        {children ?? (
          <div aria-hidden className="grid h-full place-items-center" style={{ background: color.bg }}>
            <div className="grid aspect-square w-[42%] place-items-center rounded-full bg-[linear-gradient(140deg,#fbfcfd,#aab4c0)] shadow-[0_3px_12px_rgb(0_0_0/0.3)]">
              <div className="aspect-square w-[52%] rounded-full bg-iron shadow-[inset_0_4px_10px_#000]" />
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

/** Versión pequeña para los botones de categoría. */
export function MiniDisc({ color }: { color: string }) {
  return (
    <span aria-hidden className="grid h-6 w-6 shrink-0 place-items-center rounded-full shadow-[inset_0_0_0_1px_rgb(0_0_0/0.18)]" style={{ background: color }}>
      <span className="grid h-2.5 w-2.5 place-items-center rounded-full bg-[#dfe4ea]"><span className="h-1 w-1 rounded-full bg-iron" /></span>
    </span>
  );
}
