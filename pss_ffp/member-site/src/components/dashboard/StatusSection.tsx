import { ChevronRight, Plane, Users, TrendingUp, Clock, Calendar, Gift, ArrowRight, AlertCircle } from "lucide-react";
import { Link } from "react-router-dom";
import cardPlatinum from "@/assets/card-platinum.png";

const recentActivities = [
  { date: "28-Jan-2026", type: "Flight", detail: "DAC → CGP", miles: "+1,250", icon: Plane },
  { date: "15-Jan-2026", type: "Flight", detail: "CGP → DAC", miles: "+1,250", icon: Plane },
  { date: "02-Jan-2026", type: "Hotel Partner", detail: "Radisson Blu Dhaka", miles: "+800", icon: Gift },
  { date: "18-Dec-2025", type: "Flight", detail: "DAC → DXB", miles: "+3,100", icon: Plane },
];

const tierProgress = [
  { label: "Silver", miles: 10000 },
  { label: "Gold", miles: 25000 },
  { label: "Platinum", miles: 50000 },
  { label: "Titanium", miles: 100000 },
];

// Colour treatments for the account status card. CARD picks the one in use.
const CARD_THEMES = {
  teal: { card: "bg-[linear-gradient(135deg,#0F4C4A_0%,#14665F_55%,#1F8A7A_100%)] text-white shadow-lg", circle: "bg-white/[0.06]", chip: "bg-white/15 text-[#A8E8D6]", sub: "text-white/70", strong: "text-white", track: "bg-white/15", bar: "from-[#7FD8C0] to-[#C4F1E4]", tierOn: "text-[#A8E8D6] font-bold", tierOff: "text-white/50", stat: "bg-white/10 border border-white/10", statIcon: "text-[#A8E8D6]" },
  duo: { card: "bg-[linear-gradient(135deg,#253238_0%,#1E4A49_55%,#1F7A6D_100%)] text-white shadow-lg", circle: "bg-white/[0.05]", chip: "bg-white/15 text-[#A8E8D6]", sub: "text-white/70", strong: "text-white", track: "bg-white/15", bar: "from-[#7FD8C0] to-[#C4F1E4]", tierOn: "text-[#A8E8D6] font-bold", tierOff: "text-white/50", stat: "bg-white/10 border border-white/10", statIcon: "text-[#A8E8D6]" },
  mint: { card: "bg-[linear-gradient(135deg,#F2FAF7_0%,#DFF2EC_60%,#CBEAE0_100%)] text-foreground border border-[#C2E3D8] shadow-sm", circle: "bg-white/50", chip: "bg-white text-gold-dark", sub: "text-muted-foreground", strong: "text-foreground", track: "bg-white", bar: "from-gold-dark to-accent", tierOn: "text-gold-dark font-bold", tierOff: "text-muted-foreground/80", stat: "bg-white/85 border border-white", statIcon: "text-gold-dark" },
} as const;
const C = CARD_THEMES.teal;

export function StatusSection() {
  const currentMiles = 52000;
  const nextTierMiles = 100000;
  const progressPercent = (currentMiles / nextTierMiles) * 100;

  return (
    <section className="space-y-6">

      {/* ── Notification banners ── */}
      <div className="space-y-2">
        <div className="flex items-start gap-3 bg-secondary/60 border border-border rounded-lg px-4 py-3">
          <AlertCircle className="h-4 w-4 text-primary shrink-0 mt-0.5" />
          <p className="text-xs text-foreground leading-relaxed">
            From <strong>1 September 2026</strong>, you can earn non-flight Elite Miles from hotel partners and lifestyle brands.{" "}
            <a href="#" className="text-primary hover:underline font-medium">Learn more</a>
          </p>
        </div>
      </div>

      {/* ── Page title ── */}
      <div className="flex items-center justify-between">
        <h2 className="text-2xl font-display font-bold text-foreground">Account summary</h2>
        <Link to="/tier-benefits" state={{ fromDashboard: true }} className="text-xs text-primary font-medium flex items-center gap-1 hover:underline">
          View tier benefits <ChevronRight className="h-3.5 w-3.5" />
        </Link>
      </div>

      {/* ── Main grid: Status card (left) + Milestone snapshot (right) ── */}
      <div className="grid md:grid-cols-3 gap-5">

        {/* Left 2/3: Hero Status Card */}
        <div className={`md:col-span-2 relative overflow-hidden rounded-xl ${C.card}`}>
          <div className={`absolute top-0 right-0 w-72 h-72 ${C.circle} rounded-full -translate-y-1/3 translate-x-1/4 pointer-events-none`} />

          <div className="relative flex flex-col md:flex-row gap-6 p-6">
            {/* Card visual */}
            <div className="shrink-0 flex items-center justify-center">
              <div className="relative group">
                <div className="absolute inset-0 bg-accent/20 rounded-xl blur-lg" />
                <img
                  src={cardPlatinum}
                  alt="Platinum Card"
                  className="relative w-44 rounded-xl shadow-2xl group-hover:scale-105 transition-transform duration-300"
                />
              </div>
            </div>

            {/* Status details */}
            <div className="flex-1 space-y-5">
              <div>
                <span className={`inline-block px-3 py-0.5 ${C.chip} rounded-full text-xs font-bold tracking-widest uppercase mb-2`}>
                  Platinum Tier
                </span>
                <p className={`text-[11px] ${C.sub}`}>Member since January 2025</p>
                <p className="text-4xl font-display font-bold mt-2 leading-none">52,000</p>
                <p className={`text-xs ${C.sub} mt-1`}>Available SkyStar Miles</p>
              </div>

              {/* Progress to Titanium */}
              <div className="space-y-1.5">
                <div className={`flex justify-between text-[11px] ${C.sub}`}>
                  <span>Progress to Titanium</span>
                  <span className={`font-semibold ${C.strong}`}>{currentMiles.toLocaleString()} / {nextTierMiles.toLocaleString()} miles</span>
                </div>
                <div className={`h-2.5 ${C.track} rounded-full overflow-hidden`}>
                  <div
                    className={`h-full bg-gradient-to-r ${C.bar} rounded-full transition-all duration-1000`}
                    style={{ width: `${progressPercent}%` }}
                  />
                </div>
                <div className={`flex justify-between text-[10px] ${C.tierOff}`}>
                  {tierProgress.map((t) => (
                    <span key={t.label} className={currentMiles >= t.miles ? C.tierOn : ""}>{t.label}</span>
                  ))}
                </div>
              </div>

              {/* Stats row */}
              <div className="grid grid-cols-3 gap-3">
                {[
                  { icon: TrendingUp, label: "Earned this month", value: "3,300" },
                  { icon: Clock, label: "Expiring soon", value: "2,500" },
                  { icon: Calendar, label: "Tier renewal", value: "Jan 2027" },
                ].map((s) => (
                  <div key={s.label} className={`${C.stat} rounded-lg p-2.5 text-center`}>
                    <s.icon className={`h-3.5 w-3.5 mx-auto mb-1 ${C.statIcon}`} />
                    <p className="text-sm font-display font-bold">{s.value}</p>
                    <p className={`text-[9px] ${C.sub} leading-tight`}>{s.label}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Right 1/3: Milestone Rewards snapshot */}
        <div className="border border-border rounded-xl bg-card shadow-sm flex flex-col overflow-hidden">
          <div className="flex items-center justify-between px-5 pt-5 pb-3 border-b border-border">
            <h4 className="text-sm font-bold text-foreground">SkyStar Milestone Rewards</h4>
            <Link to="/dashboard" className="text-xs text-primary font-medium hover:underline flex items-center gap-0.5">
              Track progress <ChevronRight className="h-3 w-3" />
            </Link>
          </div>
          <div className="flex-1 p-4 space-y-2.5">
            {[
              { emoji: "✈️", title: "1,000 Bonus Miles", desc: "Next flight reward", tag: "Active", tagColor: "bg-primary/10 text-primary" },
              { emoji: "🏨", title: "Hotel Night Voucher", desc: "Radisson Blu — 1 free night", tag: "Active", tagColor: "bg-primary/10 text-primary" },
              { emoji: "🎫", title: "Lounge Day Pass", desc: "2× single-entry passes", tag: "Expiring", tagColor: "bg-accent/15 text-gold-dark" },
              { emoji: "⭐", title: "25% Bonus Miles", desc: "On all flights until Apr 2026", tag: "Pending", tagColor: "bg-muted text-muted-foreground" },
            ].map((r) => (
              <div key={r.title} className="flex items-center gap-3 p-2.5 rounded-lg hover:bg-muted/40 transition-colors group">
                <div className="w-9 h-9 rounded-full bg-accent/10 flex items-center justify-center text-lg shrink-0">
                  {r.emoji}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-xs font-semibold text-foreground truncate">{r.title}</p>
                  <p className="text-[10px] text-muted-foreground truncate">{r.desc}</p>
                </div>
                <span className={`text-[9px] font-bold px-2 py-0.5 rounded-full shrink-0 ${r.tagColor}`}>{r.tag}</span>
              </div>
            ))}
          </div>
          <div className="px-4 py-3 border-t border-border bg-muted/20">
            <Link to="/rewards-vouchers" className="text-xs text-primary font-medium hover:underline">
              View all rewards &amp; vouchers →
            </Link>
          </div>
        </div>
      </div>


      {/* ── Asymmetric 3-col grid: left (2/3) + right (1/3) ── */}
      <div className="grid md:grid-cols-3 gap-5 items-start">

        {/* LEFT COLUMN — spans 2 cols */}
        <div className="md:col-span-2 flex flex-col gap-5">

          {/* Recent Activities */}
          <div className="border border-border rounded-xl bg-card shadow-sm overflow-hidden">
            <div className="flex items-center justify-between px-5 py-4 border-b border-border bg-muted/20">
              <h4 className="text-sm font-bold text-foreground flex items-center gap-2">
                <TrendingUp className="h-4 w-4 text-accent" />
                Recent Activities
              </h4>
              <Link to="/statements" className="text-xs text-primary hover:underline font-medium flex items-center gap-1">
                Full statement <ArrowRight className="h-3 w-3" />
              </Link>
            </div>
            <div className="divide-y divide-border/50">
              {recentActivities.map((a, i) => (
                <div key={i} className="flex items-center justify-between px-5 py-3.5 hover:bg-muted/20 transition-colors group">
                  <div className="flex items-center gap-3.5">
                    <div className="w-9 h-9 rounded-full bg-accent/10 flex items-center justify-center shrink-0 group-hover:bg-accent/20 transition-colors">
                      <a.icon className="h-4 w-4 text-accent" />
                    </div>
                    <div>
                      <p className="text-xs font-semibold text-foreground">{a.type}
                        <span className="text-muted-foreground font-normal"> — {a.detail}</span>
                      </p>
                      <p className="text-[11px] text-muted-foreground mt-0.5">{a.date}</p>
                    </div>
                  </div>
                  <span className="text-sm font-bold text-primary tabular-nums">{a.miles}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Your Bookings */}
          <div className="border border-border rounded-xl bg-card shadow-sm overflow-hidden">
            <div className="flex items-center justify-between px-5 py-4 border-b border-border bg-muted/20">
              <h4 className="text-sm font-bold text-foreground flex items-center gap-2">
                <Plane className="h-4 w-4 text-accent" />
                Your Bookings
              </h4>
              <Link to="/bookings" className="text-xs text-primary hover:underline font-medium flex items-center gap-1">
                View all <ArrowRight className="h-3 w-3" />
              </Link>
            </div>
            <div className="divide-y divide-border/50">
              {[
                { from: "DAC", to: "SIN", date: "15 Mar 2026", cls: "Economy", flight: "BS 501", status: "Confirmed" },
                { from: "SIN", to: "DAC", date: "22 Mar 2026", cls: "Economy", flight: "BS 502", status: "Confirmed" },
              ].map((b, i) => (
                <div key={i} className="flex items-center gap-4 px-5 py-4 hover:bg-muted/20 transition-colors">
                  {/* Route visual */}
                  <div className="flex items-center gap-2 flex-1">
                    <div className="text-center">
                      <p className="text-base font-display font-bold text-foreground leading-none">{b.from}</p>
                    </div>
                    <div className="flex-1 flex items-center gap-1 px-2">
                      <div className="h-px flex-1 bg-border" />
                      <Plane className="h-3.5 w-3.5 text-accent rotate-90 md:rotate-0" />
                      <div className="h-px flex-1 bg-border" />
                    </div>
                    <div className="text-center">
                      <p className="text-base font-display font-bold text-foreground leading-none">{b.to}</p>
                    </div>
                  </div>
                  {/* Info */}
                  <div className="hidden md:block text-right shrink-0">
                    <p className="text-xs font-semibold text-foreground">{b.date}</p>
                    <p className="text-[11px] text-muted-foreground">{b.cls} · {b.flight}</p>
                  </div>
                  <span className="shrink-0 text-[10px] font-bold px-2.5 py-1 rounded-full bg-accent/10 text-accent border border-accent/20">
                    {b.status}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* RIGHT COLUMN — spans 1 col, stacked */}
        <div className="flex flex-col gap-5">

          {/* Expiring Miles */}
          <div className="border border-border rounded-xl bg-card shadow-sm overflow-hidden">
            <div className="px-5 py-4 border-b border-border bg-muted/20">
              <h4 className="text-sm font-bold text-foreground flex items-center gap-2">
                <Clock className="h-4 w-4 text-accent" />
                Expiring Miles
              </h4>
            </div>
            <div className="px-5 py-5">
              <div className="flex items-end gap-1 mb-1">
                <p className="text-4xl font-display font-bold text-foreground leading-none">2,500</p>
                <p className="text-xs text-muted-foreground mb-1">miles</p>
              </div>
              <p className="text-[11px] text-muted-foreground mb-5">expiring within 6 months</p>
              <div className="space-y-3">
                {[
                  { miles: "2,500", date: "30 Apr 2026", color: "bg-destructive", textColor: "text-destructive", pulse: true, label: "Urgent" },
                  { miles: "1,200", date: "31 Jul 2026", color: "bg-accent", textColor: "text-accent", pulse: false, label: "Soon" },
                ].map((e, i) => (
                  <div key={i} className="rounded-lg border border-border bg-muted/30 px-3.5 py-3">
                    <div className="flex items-center justify-between mb-1">
                      <span className="text-xs font-bold text-foreground tabular-nums">{e.miles} miles</span>
                      <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${i === 0 ? "bg-destructive/10 text-destructive" : "bg-accent/10 text-accent"}`}>
                        {e.label}
                      </span>
                    </div>
                    <p className="text-[11px] text-muted-foreground">Expires {e.date}</p>
                    <div className="mt-2 h-1 bg-muted rounded-full overflow-hidden">
                      <div className={`h-full ${e.color} rounded-full ${e.pulse ? "animate-pulse" : ""}`} style={{ width: i === 0 ? "68%" : "32%" }} />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* My Family */}
          <div className="border border-border rounded-xl bg-card shadow-sm overflow-hidden">
            <div className="flex items-center justify-between px-5 py-4 border-b border-border bg-muted/20">
              <h4 className="text-sm font-bold text-foreground flex items-center gap-2">
                <Users className="h-4 w-4 text-accent" />
                My Family
              </h4>
              <Link to="/my-family" className="text-xs text-primary hover:underline font-medium">Manage →</Link>
            </div>
            <div className="divide-y divide-border/50">
              {[
                { initials: "RK", name: "Rafiqul Karim", rel: "Spouse", tier: "Gold", miles: "18,400", bg: "bg-accent/20", text: "text-accent" },
                { initials: "AR", name: "Ayesha Raisa", rel: "Child", tier: "Silver", miles: "5,200", bg: "bg-primary/20", text: "text-primary" },
              ].map((m) => (
                <div key={m.name} className="flex items-center gap-3 px-5 py-3.5 hover:bg-muted/20 transition-colors">
                  <span className={`w-9 h-9 rounded-full ${m.bg} flex items-center justify-center text-[11px] font-bold ${m.text} shrink-0`}>
                    {m.initials}
                  </span>
                  <div className="flex-1 min-w-0">
                    <p className="text-xs font-semibold text-foreground truncate">{m.name}</p>
                    <p className="text-[11px] text-muted-foreground">{m.rel} · {m.tier}</p>
                  </div>
                  <div className="text-right shrink-0">
                    <p className="text-xs font-bold text-foreground tabular-nums">{m.miles}</p>
                    <p className="text-[10px] text-muted-foreground">miles</p>
                  </div>
                </div>
              ))}
            </div>
          </div>

        </div>
      </div>
    </section>
  );
}
