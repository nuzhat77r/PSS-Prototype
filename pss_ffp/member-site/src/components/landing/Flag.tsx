import { useId, type ReactNode } from "react";

/**
 * Round country flags for the airport lists, drawn here so the site needs no flag images or outside service.
 * Simplified for a 40 px circle: the shapes and colours of each flag, without fine emblems.
 */
const star = (cx: number, cy: number, r: number) =>
  Array.from({ length: 10 }, (_, i) => {
    const a = -Math.PI / 2 + (i * Math.PI) / 5, rr = i % 2 ? r * 0.4 : r;
    return `${(cx + rr * Math.cos(a)).toFixed(2)},${(cy + rr * Math.sin(a)).toFixed(2)}`;
  }).join(" ");

const FLAGS: Record<string, ReactNode> = {
  BD: <><rect width="60" height="60" fill="#006A4E" /><circle cx="27" cy="30" r="13" fill="#F42A41" /></>,
  IN: <><rect width="60" height="20" fill="#FF9933" /><rect y="20" width="60" height="20" fill="#fff" /><rect y="40" width="60" height="20" fill="#138808" />
    <circle cx="30" cy="30" r="7" fill="none" stroke="#000080" strokeWidth="1.6" /><circle cx="30" cy="30" r="1.6" fill="#000080" /></>,
  NP: <><rect width="60" height="60" fill="#fff" /><polygon points="17,6 46,28 26,28 46,52 17,52" fill="#DC143C" stroke="#003893" strokeWidth="2.5" strokeLinejoin="round" />
    <circle cx="25" cy="22" r="3" fill="#fff" /><circle cx="25" cy="42" r="4" fill="#fff" /></>,
  MV: <><rect width="60" height="60" fill="#D21034" /><rect x="12" y="15" width="36" height="30" fill="#007E3A" />
    <circle cx="31" cy="30" r="8" fill="#fff" /><circle cx="34" cy="30" r="7" fill="#007E3A" /></>,
  AE: <><rect width="60" height="20" fill="#00732F" /><rect y="20" width="60" height="20" fill="#fff" /><rect y="40" width="60" height="20" fill="#000" /><rect width="17" height="60" fill="#FF0000" /></>,
  OM: <><rect width="60" height="60" fill="#DB161B" /><rect x="20" width="40" height="20" fill="#fff" /><rect x="20" y="40" width="40" height="20" fill="#008000" /></>,
  QA: <><rect width="60" height="60" fill="#8A1538" />
    <polygon points="0,0 22,0 30,3.3 22,6.7 30,10 22,13.3 30,16.7 22,20 30,23.3 22,26.7 30,30 22,33.3 30,36.7 22,40 30,43.3 22,46.7 30,50 22,53.3 30,56.7 22,60 0,60" fill="#fff" /></>,
  SA: <><rect width="60" height="60" fill="#006C35" /><path d="M14 24 q4 -5 8 0 q4 -5 8 0 q4 -5 8 0 q4 -5 8 0" fill="none" stroke="#fff" strokeWidth="2" />
    <rect x="14" y="36" width="30" height="2.4" rx="1.2" fill="#fff" /><rect x="42" y="34" width="2.4" height="6" fill="#fff" /></>,
  SG: <><rect width="60" height="30" fill="#EF3340" /><rect y="30" width="60" height="30" fill="#fff" />
    <circle cx="19" cy="15" r="8" fill="#fff" /><circle cx="22.5" cy="15" r="7.5" fill="#EF3340" />
    {[[27, 9], [31, 12], [30, 17], [25, 17], [24, 12]].map(([x, y]) => <polygon key={`${x}${y}`} points={star(x, y, 1.8)} fill="#fff" />)}</>,
  MY: <>{Array.from({ length: 14 }, (_, i) => <rect key={i} y={(i * 60) / 14} width="60" height={60 / 14 + 0.2} fill={i % 2 ? "#fff" : "#CC0001"} />)}
    <rect width="32" height="34.3" fill="#010066" /><circle cx="14" cy="17" r="8" fill="#FFCC00" /><circle cx="17" cy="17" r="7" fill="#010066" /><polygon points={star(24, 17, 4.5)} fill="#FFCC00" /></>,
  TH: <><rect width="60" height="60" fill="#A51931" /><rect y="10" width="60" height="40" fill="#F4F5F8" /><rect y="20" width="60" height="20" fill="#2D2A4A" /></>,
  CN: <><rect width="60" height="60" fill="#EE1C25" /><polygon points={star(17, 18, 8)} fill="#FFFF00" />
    {[[29, 9], [33, 14], [33, 21], [29, 26]].map(([x, y]) => <polygon key={`${x}${y}`} points={star(x, y, 2.3)} fill="#FFFF00" />)}</>,
};

const BY_COUNTRY: Record<string, string> = {
  Bangladesh: "BD", India: "IN", Nepal: "NP", Maldives: "MV", "United Arab Emirates": "AE", UAE: "AE", Oman: "OM", Qatar: "QA",
  "Saudi Arabia": "SA", Singapore: "SG", Malaysia: "MY", Thailand: "TH", China: "CN",
};

/** A country's flag in a circle; a plain tinted circle with the country's initials if we don't draw that flag. */
export function Flag({ country, size = 40 }: { country?: string; size?: number }) {
  const id = useId().replace(/:/g, "");
  const code = country ? BY_COUNTRY[country] ?? (country.length === 2 ? country.toUpperCase() : "") : "";
  const art = FLAGS[code];
  if (!art) {
    return <span style={{ width: size, height: size }} className="shrink-0 rounded-full bg-ss-tint text-ss-navy grid place-items-center text-[12px] font-semibold">{(country ?? "").slice(0, 2).toUpperCase()}</span>;
  }
  return (
    <svg width={size} height={size} viewBox="0 0 60 60" className="shrink-0 rounded-full shadow-[0_0_0_1px_rgba(14,59,58,0.14)]" role="img" aria-label={`${country} flag`}>
      <defs><clipPath id={`f${id}`}><circle cx="30" cy="30" r="30" /></clipPath></defs>
      <g clipPath={`url(#f${id})`}>{art}</g>
    </svg>
  );
}
