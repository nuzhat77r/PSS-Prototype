import { Plane, ShoppingBag, ChevronRight } from "lucide-react";
import { Link } from "react-router-dom";
import { Progress } from "@/components/ui/progress";

const ppsData = {
  current: 0,
  target: 25000,
  flight: 0,
  deadline: "28 Feb 2027",
  remaining: 25000,
};

const eliteData = {
  current: 4800,
  target: 25000,
  flight: 4800,
  nonFlight: 0,
  nonFlightCap: 2500,
  deadline: "28 Feb 2027",
  remaining: 20200,
  status: "Silver",
  nextStatus: "Gold",
};

export function StarClubTab() {
  return (
    <section className="mt-6 space-y-6">

      {/* ── Header ── */}
      <div>
        <h2 className="text-2xl font-display font-bold text-foreground mb-1">Star Club Overview</h2>
        <p className="text-sm text-muted-foreground max-w-2xl">
          Track your PPS Club qualification progress alongside your Elite Miles status below.
        </p>
      </div>

      {/* ── Two-col grid: PPS (left) + Elite snapshot (right) ── */}
      <div className="grid md:grid-cols-3 gap-5">

        {/* PPS Club Qualification — main card */}
        <div className="md:col-span-2 border border-border rounded-xl bg-card shadow-sm p-6">
          <h3 className="text-sm font-bold text-foreground mb-5">PPS Club Qualification</h3>
          <div className="flex flex-col md:flex-row gap-8 items-center">
            {/* Donut */}
            <div className="relative shrink-0 flex flex-col items-center">
              <svg className="w-36 h-36 -rotate-90" viewBox="0 0 120 120">
                <circle cx="60" cy="60" r="50" fill="none" stroke="hsl(var(--muted))" strokeWidth="12" />
                <circle
                  cx="60" cy="60" r="50" fill="none"
                  stroke="hsl(var(--accent))" strokeWidth="12"
                  strokeDasharray={`${2 * Math.PI * 50}`}
                  strokeDashoffset={`${2 * Math.PI * 50}`}
                  strokeLinecap="round"
                />
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                <p className="text-xs text-muted-foreground leading-tight">Qualify for</p>
                <p className="text-xs font-semibold text-foreground">PPS Club</p>
                <p className="text-3xl font-display font-bold text-foreground">0</p>
                <p className="text-[10px] text-muted-foreground">PPS Value</p>
              </div>
            </div>

            {/* Breakdown */}
            <div className="flex-1 space-y-4">
              <p className="text-sm font-bold text-foreground">PPS Value earned:</p>
              <div className="flex items-center gap-3">
                <div className="w-8 h-8 rounded-full bg-muted flex items-center justify-center shrink-0">
                  <Plane className="h-3.5 w-3.5 text-primary" />
                </div>
                <div className="flex-1">
                  <div className="flex items-center justify-between mb-1">
                    <p className="text-xs font-medium text-foreground">Flight</p>
                    <p className="text-xs font-bold text-foreground">0</p>
                  </div>
                  <Progress value={0} className="h-1.5" />
                </div>
              </div>
              <p className="text-xs text-muted-foreground leading-relaxed p-3 bg-muted/40 rounded-lg border border-border">
                To qualify, you need an additional{" "}
                <strong className="text-foreground">25,000 PPS Value</strong>{" "}
                by <strong className="text-foreground">{ppsData.deadline}</strong>.
              </p>
            </div>
          </div>
        </div>

        {/* Elite Qualification — right summary card */}
        <div className="border border-border rounded-xl bg-card shadow-sm p-6 flex flex-col gap-5">
          <h3 className="text-sm font-bold text-foreground">Elite Miles Progress</h3>

          {/* Mini donut */}
          <div className="flex items-center gap-4">
            <div className="relative shrink-0">
              <svg className="w-20 h-20 -rotate-90" viewBox="0 0 120 120">
                <circle cx="60" cy="60" r="50" fill="none" stroke="hsl(var(--muted))" strokeWidth="14" />
                <circle
                  cx="60" cy="60" r="50" fill="none"
                  stroke="hsl(var(--primary))" strokeWidth="14"
                  strokeDasharray={`${2 * Math.PI * 50}`}
                  strokeDashoffset={`${2 * Math.PI * 50 * (1 - eliteData.current / eliteData.target)}`}
                  strokeLinecap="round"
                  className="transition-all duration-1000"
                />
              </svg>
              <div className="absolute inset-0 flex items-center justify-center">
                <p className="text-xs font-bold text-foreground leading-none">{Math.round((eliteData.current / eliteData.target) * 100)}%</p>
              </div>
            </div>
            <div>
              <p className="text-2xl font-display font-bold text-foreground">{eliteData.current.toLocaleString()}</p>
              <p className="text-[11px] text-muted-foreground">of {eliteData.target.toLocaleString()} Elite Miles</p>
              <p className="text-[11px] text-muted-foreground mt-1">Qualifying for <span className="font-semibold text-foreground">{eliteData.nextStatus}</span></p>
            </div>
          </div>

          {/* Flight breakdown */}
          <div className="space-y-2.5">
            <div className="flex items-center gap-2">
              <Plane className="h-3.5 w-3.5 text-primary shrink-0" />
              <div className="flex-1">
                <div className="flex justify-between mb-1 text-[11px]">
                  <span className="text-muted-foreground">Flight</span>
                  <span className="font-bold text-foreground">{eliteData.flight.toLocaleString()}</span>
                </div>
                <Progress value={(eliteData.flight / eliteData.target) * 100} className="h-1.5" />
              </div>
            </div>
            <div className="flex items-center gap-2">
              <ShoppingBag className="h-3.5 w-3.5 text-accent shrink-0" />
              <div className="flex-1">
                <div className="flex justify-between mb-1 text-[11px]">
                  <span className="text-muted-foreground">Non-flight</span>
                  <span className="font-bold text-foreground">{eliteData.nonFlight} / {eliteData.nonFlightCap.toLocaleString()}</span>
                </div>
                <Progress value={(eliteData.nonFlight / eliteData.nonFlightCap) * 100} className="h-1.5" />
              </div>
            </div>
          </div>

          <p className="text-[11px] text-muted-foreground p-3 bg-muted/40 rounded-lg border border-border leading-relaxed">
            Need <strong className="text-foreground">{eliteData.remaining.toLocaleString()} more</strong> by{" "}
            <strong className="text-foreground">{eliteData.deadline}</strong>
          </p>
        </div>
      </div>

      {/* ── Milestone Rewards snapshot ── */}
      <div className="border border-border rounded-xl bg-card shadow-sm overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-border bg-muted/20">
          <h4 className="text-sm font-bold text-foreground">SkyStar Milestone Rewards</h4>
          <Link to="/rewards-vouchers" className="text-xs text-primary hover:underline flex items-center gap-0.5 font-medium">
            View all <ChevronRight className="h-3 w-3" />
          </Link>
        </div>
        <div className="grid sm:grid-cols-2 md:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-border/50">
          {[
            { emoji: "✈️", title: "1,000 Bonus Miles", desc: "Credited on next flight", tag: "Active", tagColor: "bg-primary/10 text-primary" },
            { emoji: "🏨", title: "Hotel Night Voucher", desc: "Radisson Blu — 1 free night", tag: "Active", tagColor: "bg-primary/10 text-primary" },
            { emoji: "🎫", title: "Lounge Day Pass", desc: "2× single-entry passes", tag: "Expiring", tagColor: "bg-accent/15 text-gold-dark" },
            { emoji: "⭐", title: "25% Bonus Miles", desc: "All flights until Apr 2026", tag: "Pending", tagColor: "bg-muted text-muted-foreground" },
          ].map((r) => (
            <div key={r.title} className="flex items-center gap-3 px-5 py-4 hover:bg-muted/20 transition-colors">
              <div className="w-9 h-9 rounded-full bg-accent/10 flex items-center justify-center text-lg shrink-0">{r.emoji}</div>
              <div className="flex-1 min-w-0">
                <p className="text-xs font-semibold text-foreground truncate">{r.title}</p>
                <p className="text-[10px] text-muted-foreground truncate">{r.desc}</p>
              </div>
              <span className={`text-[9px] font-bold px-2 py-0.5 rounded-full shrink-0 whitespace-nowrap ${r.tagColor}`}>{r.tag}</span>
            </div>
          ))}
        </div>
      </div>

      {/* ── Expiring miles strip ── */}
      <div className="border border-border rounded-xl bg-card shadow-sm p-5">
        <h4 className="text-sm font-bold text-foreground mb-1">Expiring Miles</h4>
        <div className="flex items-end gap-2">
          <p className="text-4xl font-display font-bold text-foreground">2,500</p>
          <p className="text-xs text-muted-foreground mb-1">SkyStar Miles expiring within the next 6 months</p>
        </div>
        <p className="text-xs text-muted-foreground mt-1">
          <strong className="text-destructive">2,500 miles</strong> expiring on <strong>30 Apr 2026</strong>.
        </p>
      </div>

    </section>
  );
}
