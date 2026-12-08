import { useState } from "react";
import { Gift, Plane, Tag, Star, ChevronRight } from "lucide-react";
import { Link } from "react-router-dom";

const milestones = [
  { miles: 1000, label: "1,000 Bonus SkyStar Miles\n(next flight)", icon: Plane, unlocked: false },
  { miles: 2500, label: "20% Scoot Discount Voucher", icon: Tag, unlocked: false },
  { miles: 5000, label: "1,000 KrisPay Miles", icon: Star, unlocked: false },
  { miles: 10000, label: "$20 Shop Promo Code", icon: Gift, unlocked: false },
  { miles: 20000, label: "25% Bonus SkyStar Miles", icon: Plane, unlocked: false },
  { miles: 30000, label: "50% Bonus SkyStar Miles", icon: Star, unlocked: false },
];

const eliteMilesEarned = 4800;
const calendarYear = "1 Jan 2026 – 31 Dec 2026";

const activeRewards = [
  {
    title: "Tier Renewal Reward",
    desc: "500 bonus miles credited on successful tier renewal.",
    expiry: "31 Dec 2026",
    icon: Star,
    tag: "Credited",
  },
  {
    title: "Welcome Back Miles",
    desc: "1,000 welcome miles for returning member in 2026.",
    expiry: "30 Jun 2026",
    icon: Gift,
    tag: "Pending",
  },
];

const pastRewards = [
  {
    title: "First Flight Bonus",
    desc: "1,000 bonus miles for first flight of the year.",
    expiry: "31 Jan 2025",
    icon: Plane,
    tag: "Expired",
  },
];

export function MilestoneTab() {
  const [activeTab, setActiveTab] = useState<"active" | "past">("active");

  const progressPercent = Math.min((eliteMilesEarned / 30000) * 100, 100);

  return (
    <section className="mt-6 space-y-6">
      <div>
        <h2 className="text-2xl font-display font-bold text-foreground mb-1">SkyStar Milestone Rewards</h2>
        <p className="text-sm text-muted-foreground leading-relaxed max-w-2xl">
          Start your rewards journey with just <strong>1,000 Elite miles</strong>. Accumulate Elite miles by flying with US-Bangla Airlines. Plus, earn even more with our hotel and lifestyle partners.{" "}
          <a href="#" className="text-primary hover:underline">Learn more</a>
        </p>
      </div>

      {/* Calendar year */}
      <div>
        <p className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground mb-2">Calendar Year: {calendarYear}</p>

        {/* Milestone progress track */}
        <div className="relative">
          <div className="h-2 bg-muted rounded-full overflow-hidden mb-1">
            <div
              className="h-full bg-gradient-to-r from-primary to-accent rounded-full transition-all duration-1000"
              style={{ width: `${progressPercent}%` }}
            />
          </div>

          {/* Milestone markers */}
          <div className="flex justify-between">
            {milestones.map((m, i) => {
              const reached = eliteMilesEarned >= m.miles;
              return (
                <div key={i} className="flex flex-col items-center text-center" style={{ width: `${100 / milestones.length}%` }}>
                  <div className={`w-7 h-7 rounded-full border-2 flex items-center justify-center mb-1.5 -mt-4 bg-card ${reached ? "border-primary" : "border-border"}`}>
                    <m.icon className={`h-3 w-3 ${reached ? "text-primary" : "text-muted-foreground"}`} />
                  </div>
                  <p className={`text-[10px] font-bold ${reached ? "text-primary" : "text-muted-foreground"}`}>
                    {m.miles >= 1000 ? `${m.miles / 1000}K` : m.miles}
                  </p>
                  <p className="text-[9px] text-muted-foreground leading-tight hidden md:block mt-0.5 whitespace-pre-line">{m.label}</p>
                </div>
              );
            })}
          </div>
        </div>

        <p className="text-xs text-muted-foreground mt-6">
          You have earned <strong className="text-foreground">{eliteMilesEarned.toLocaleString()} Elite miles</strong> this calendar year.
          Earn <strong className="text-foreground">{(1000 - Math.min(eliteMilesEarned, 999)).toLocaleString()} more</strong> to unlock your first reward.
        </p>
      </div>

      {/* Manage Milestone Rewards */}
      <div>
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-lg font-display font-bold text-foreground">Manage Milestone Rewards</h3>
          <Link to="/rewards-vouchers" className="text-xs text-primary font-medium hover:underline flex items-center gap-0.5">
            Manage all rewards and vouchers <ChevronRight className="h-3 w-3" />
          </Link>
        </div>

        {/* Active / Past tabs */}
        <div className="flex gap-4 border-b border-border mb-4">
          {(["active", "past"] as const).map((t) => (
            <button
              key={t}
              onClick={() => setActiveTab(t)}
              className={`pb-2 text-sm font-semibold capitalize transition-all border-b-2 -mb-px ${
                activeTab === t ? "border-accent text-foreground" : "border-transparent text-muted-foreground hover:text-foreground"
              }`}
            >
              {t}
            </button>
          ))}
        </div>

        <p className="text-xs text-muted-foreground mb-4">
          {activeTab === "active" ? "Here are all the rewards available to you." : "Rewards that have expired or been used."}
        </p>

        {/* Reward cards */}
        <div className="space-y-3">
          {(activeTab === "active" ? activeRewards : pastRewards).map((r, i) => (
            <div key={i} className="flex items-center gap-4 border border-border rounded-xl bg-card p-4 shadow-sm">
              <div className="w-10 h-10 rounded-full bg-accent/10 flex items-center justify-center shrink-0">
                <r.icon className="h-4.5 w-4.5 text-accent" />
              </div>
              <div className="flex-1">
                <p className="text-sm font-semibold text-foreground">{r.title}</p>
                <p className="text-xs text-muted-foreground">{r.desc}</p>
                <p className="text-[10px] text-muted-foreground mt-0.5">Expiry: {r.expiry}</p>
              </div>
              <span className={`text-[10px] font-bold px-2.5 py-1 rounded-full ${
                r.tag === "Credited" ? "bg-primary/10 text-primary" :
                r.tag === "Pending" ? "bg-accent/15 text-gold-dark" :
                "bg-muted text-muted-foreground"
              }`}>
                {r.tag}
              </span>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
