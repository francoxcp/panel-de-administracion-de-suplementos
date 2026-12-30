const base = { width: 22, height: 22, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 1.8, strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": true } as const;

export const BagIcon = () => <svg {...base}><path d="M5 8h14l1 12H4L5 8Z" /><path d="M9 10V7a3 3 0 0 1 6 0v3" /></svg>;
export const ChevronIcon = ({ left }: { left?: boolean }) => <svg {...base}><path d={left ? "m15 5-7 7 7 7" : "m9 5 7 7-7 7"} /></svg>;
export const PlusIcon = () => <svg {...base}><path d="M12 5v14M5 12h14" /></svg>;
export const CheckIcon = () => <svg {...base}><path d="m5 12.5 4.5 4.5L19 7.5" /></svg>;
export const CloseIcon = () => <svg {...base}><path d="m6 6 12 12M18 6 6 18" /></svg>;
export const PauseIcon = () => <svg {...base}><path d="M9 6v12M15 6v12" /></svg>;
export const PlayIcon = () => <svg {...base}><path d="M8 5.5v13l10.5-6.5L8 5.5Z" /></svg>;
export const SearchIcon = () => <svg {...base}><circle cx="11" cy="11" r="6.5" /><path d="m16 16 4 4" /></svg>;
