/** Page container from the Figma design: 1200px content width with 24px gutters on small screens. */
export const wrap = "w-full max-w-[1248px] mx-auto px-6";

/** Section heading: overline, title and optional supporting line. */
export function SectionHead({ over, title, sub, center, light }: { over: string; title: string; sub?: string; center?: boolean; light?: boolean }) {
  return (
    <div className={center ? "text-center flex flex-col items-center" : ""}>
      <p className={`text-[12px] font-medium tracking-[0.16em] ${light ? "text-white/70" : "text-ss-navy"}`}>{over}</p>
      <h2 className={`font-brand mt-3 text-[30px] md:text-[36px] leading-[1.22] font-light tracking-[-0.01em] ${light ? "text-white" : "text-ss-navy"}`}>{title}</h2>
      {sub && <p className={`mt-3 max-w-[560px] text-[16px] leading-6 ${light ? "text-white/80" : "text-ss-muted"}`}>{sub}</p>}
    </div>
  );
}
