import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { DashboardHeader } from "@/components/DashboardHeader";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Link } from "react-router-dom";
import { ArrowLeft, Plane, Gift, TrendingUp, TrendingDown, Download } from "lucide-react";
import { useState } from "react";

type FilterType = "all" | "earned" | "spent";

const transactions = [
  { date: "28 Jan 2026", type: "Flight",        detail: "DAC → CGP · BS 201",     miles: +1250, kind: "earned" as const },
  { date: "15 Jan 2026", type: "Flight",        detail: "CGP → DAC · BS 202",     miles: +1250, kind: "earned" as const },
  { date: "02 Jan 2026", type: "Hotel Partner", detail: "Radisson Blu Dhaka",      miles: +800,  kind: "earned" as const },
  { date: "18 Dec 2025", type: "Flight",        detail: "DAC → DXB · BS 301",     miles: +3100, kind: "earned" as const },
  { date: "10 Dec 2025", type: "Redemption",    detail: "Upgrade · DAC → DXB",    miles: -5000, kind: "spent"  as const },
  { date: "01 Dec 2025", type: "Flight",        detail: "DXB → DAC · BS 302",     miles: +3100, kind: "earned" as const },
  { date: "15 Nov 2025", type: "Retail",        detail: "City Group – Shopping",   miles: +400,  kind: "earned" as const },
  { date: "05 Nov 2025", type: "Redemption",    detail: "Lounge Pass – DAC",       miles: -1200, kind: "spent"  as const },
];

const iconFor = (type: string) => {
  if (type === "Flight")     return Plane;
  if (type === "Redemption") return TrendingDown;
  return Gift;
};

export default function Statements() {
  const [filter, setFilter] = useState<FilterType>("all");
  const [period, setPeriod]  = useState("6m");

  const filtered   = transactions.filter((t) => filter === "all" || t.kind === filter);
  const totalEarned = transactions.filter((t) => t.miles > 0).reduce((s, t) => s + t.miles, 0);
  const totalSpent  = transactions.filter((t) => t.miles < 0).reduce((s, t) => s + Math.abs(t.miles), 0);

  return (
    <div className="min-h-screen flex flex-col bg-background">
      <Navbar />
      <DashboardHeader />

      <main className="flex-1 w-full">

        {/* ── Hero banner ── */}
        <div className="bg-gradient-to-br from-sapphire-dark via-sapphire to-primary text-primary-foreground">
          <div className="max-w-4xl mx-auto px-4 py-10">
            <Link
              to="/dashboard"
              className="inline-flex items-center gap-1.5 text-xs text-primary-foreground/60 hover:text-primary-foreground mb-6 transition-colors"
            >
              <ArrowLeft className="h-3.5 w-3.5" /> Account Summary
            </Link>

            <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
              <div>
                <p className="text-xs tracking-widest uppercase text-primary-foreground/50 mb-1">SkyStar Privilege Club</p>
                <h1 className="text-3xl font-display font-bold mb-1">My Statement</h1>
                <p className="text-sm text-primary-foreground/60">Miss Nuzhat Raisa · #100 400 5000</p>
              </div>

              {/* Stat pills */}
              <div className="flex gap-6">
                <div className="text-center">
                  <p className="text-[11px] text-primary-foreground/50 uppercase tracking-wide mb-0.5">Available</p>
                  <p className="text-3xl font-display font-bold">52,000</p>
                  <p className="text-[10px] text-primary-foreground/40">SkyStar Miles</p>
                </div>
                <div className="w-px bg-primary-foreground/10" />
                <div className="text-center">
                  <p className="text-[11px] text-primary-foreground/50 uppercase tracking-wide mb-0.5">Earned</p>
                  <p className="text-3xl font-display font-bold text-accent">+{totalEarned.toLocaleString()}</p>
                  <p className="text-[10px] text-primary-foreground/40">This period</p>
                </div>
                <div className="w-px bg-primary-foreground/10" />
                <div className="text-center">
                  <p className="text-[11px] text-primary-foreground/50 uppercase tracking-wide mb-0.5">Spent</p>
                  <p className="text-3xl font-display font-bold text-destructive/80">-{totalSpent.toLocaleString()}</p>
                  <p className="text-[10px] text-primary-foreground/40">This period</p>
                </div>
              </div>
            </div>
          </div>
        </div>

        <div className="max-w-4xl mx-auto px-4 py-8">

          {/* ── Filter bar ── */}
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 mb-6">
            {/* Type filter */}
            <div className="flex rounded-xl border border-border overflow-hidden text-xs shadow-sm">
              {([
                { key: "all",    label: "All Transactions" },
                { key: "earned", label: "Miles Earned" },
                { key: "spent",  label: "Miles Spent" },
              ] as { key: FilterType; label: string }[]).map(({ key, label }) => (
                <button
                  key={key}
                  onClick={() => setFilter(key)}
                  className={`px-5 py-2.5 font-semibold transition-colors whitespace-nowrap ${
                    filter === key
                      ? "bg-primary text-primary-foreground"
                      : "bg-card text-muted-foreground hover:bg-muted"
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-2">
              <Select value={period} onValueChange={setPeriod}>
                <SelectTrigger className="h-9 text-xs w-36 border-border">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="1m">Last 1 month</SelectItem>
                  <SelectItem value="3m">Last 3 months</SelectItem>
                  <SelectItem value="6m">Last 6 months</SelectItem>
                  <SelectItem value="1y">Last 1 year</SelectItem>
                  <SelectItem value="all">All time</SelectItem>
                </SelectContent>
              </Select>
              <Button variant="outline" size="sm" className="h-9 text-xs gap-1.5 border-border">
                <Download className="h-3.5 w-3.5" /> Export
              </Button>
            </div>
          </div>

          {/* ── Transaction list ── */}
          <div className="rounded-2xl border border-border bg-card shadow-sm overflow-hidden mb-8">
            {/* Table header */}
            <div className="grid grid-cols-[auto_1fr_auto] gap-4 px-5 py-3 bg-muted/40 border-b border-border text-[11px] font-bold text-muted-foreground uppercase tracking-wide">
              <span>Date</span>
              <span>Activity</span>
              <span className="text-right">Miles</span>
            </div>

            {filtered.length === 0 ? (
              <div className="py-20 text-center text-muted-foreground text-sm">
                No transactions found for this filter.
              </div>
            ) : (
              <div className="divide-y divide-border/50">
                {filtered.map((t, i) => {
                  const Icon    = iconFor(t.type);
                  const isEarned = t.miles > 0;
                  return (
                    <div
                      key={i}
                      className="grid grid-cols-[auto_1fr_auto] gap-4 items-center px-5 py-4 hover:bg-muted/20 transition-colors group"
                    >
                      {/* Date + icon */}
                      <div className="flex items-center gap-3 min-w-[160px]">
                        <div className={`w-9 h-9 rounded-full flex items-center justify-center shrink-0 transition-colors ${
                          isEarned
                            ? "bg-primary/10 group-hover:bg-primary/20"
                            : "bg-destructive/10 group-hover:bg-destructive/15"
                        }`}>
                          <Icon className={`h-4 w-4 ${isEarned ? "text-primary" : "text-destructive"}`} />
                        </div>
                        <p className="text-[11px] text-muted-foreground whitespace-nowrap">{t.date}</p>
                      </div>

                      {/* Activity */}
                      <div>
                        <p className="text-xs font-semibold text-foreground">{t.type}</p>
                        <p className="text-[11px] text-muted-foreground mt-0.5">{t.detail}</p>
                      </div>

                      {/* Miles */}
                      <div className="text-right">
                        <span className={`text-sm font-bold tabular-nums ${isEarned ? "text-primary" : "text-destructive"}`}>
                          {isEarned ? "+" : ""}{t.miles.toLocaleString()}
                        </span>
                        <p className="text-[10px] text-muted-foreground mt-0.5">miles</p>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {/* Footer count */}
            <div className="px-5 py-3 bg-muted/20 border-t border-border text-[11px] text-muted-foreground">
              Showing {filtered.length} of {transactions.length} transactions
            </div>
          </div>

          {/* ── Claim missing miles ── */}
          <div className="rounded-2xl border border-border bg-card shadow-sm px-6 py-5 flex flex-col sm:flex-row items-center gap-4">
            <div className="w-11 h-11 rounded-full bg-accent/10 flex items-center justify-center shrink-0">
              <Plane className="h-5 w-5 text-accent" />
            </div>
            <div className="flex-1 text-center sm:text-left">
              <p className="text-sm font-bold text-foreground">Missing Miles?</p>
              <p className="text-xs text-muted-foreground mt-0.5">
                If your statement doesn't reflect Miles earned on US-Bangla flights or partner activity, submit a claim.
              </p>
            </div>
            <Link to="/claim-miles" className="shrink-0">
              <Button size="sm" className="bg-primary text-primary-foreground hover:bg-primary/90 font-semibold rounded-full px-6 text-xs">
                Claim Miles
              </Button>
            </Link>
          </div>

        </div>
      </main>

      <Footer />
    </div>
  );
}
