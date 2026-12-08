import { useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { Navbar } from "@/components/Navbar";
import { DashboardHeader } from "@/components/DashboardHeader";
import { Footer } from "@/components/Footer";
import { Button } from "@/components/ui/button";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { ArrowRight, Check, X, Minus } from "lucide-react";
import heroBookingImg from "@/assets/booking-passenger-hero.jpg";
import cardSilver from "@/assets/card-silver.png";
import cardGold from "@/assets/card-gold.png";
import cardPlatinum from "@/assets/card-platinum.png";
import cardTitanium from "@/assets/card-titanium.png";
import earnFlightsImg from "@/assets/earn-flights.jpg";
import earnHotelsImg from "@/assets/earn-hotels.jpg";
import destDubai from "@/assets/dest-dubai.jpg";

// ─── Tier data ──────────────────────────────────────────────────────────────
const tiers = [
  {
    id: "silver",
    name: "Silver",
    tagline: "Start your journey with exclusive Silver privileges.",
    image: cardSilver,
    themeFrom: "from-gray-400",
    themeTo: "to-gray-200",
    textColor: "text-gray-700",
    borderColor: "border-gray-400",
    badgeBg: "bg-gray-100",
    benefits: [
      "5kg extra baggage allowance on all flights",
      "25% tier bonus miles on all flights",
      "100% mileage per family member on all flights",
      "Priority stand-by",
      "Flex awards",
      "Priority check-in",
      "Shop & pay with Avios at partner service centres",
      "Save 20% on seat selection",
      "Priority boarding",
      "Lounge access (regional routes)",
    ],
    retain: {
      label: "To retain Silver",
      desc: "Earn 125 QPoints within last 12 months or 270 QPoints within last 24 months prior to renewal date.",
      points: "125 or 270 Tier Miles",
    },
    upgrade: {
      label: "To upgrade to Gold",
      desc: "Earn 300 QPoints within any 12-month period.",
      points: "300 Tier Miles",
    },
  },
  {
    id: "gold",
    name: "Gold",
    tagline: "Experience seamless travel at its best.",
    image: cardGold,
    themeFrom: "from-yellow-500",
    themeTo: "to-yellow-200",
    textColor: "text-yellow-800",
    borderColor: "border-yellow-500",
    badgeBg: "bg-yellow-50",
    benefits: [
      "50% tier bonus miles on all eligible flights",
      "100% mileage per family member on all eligible flights",
      "Priority stand-by",
      "Flex awards",
      "Priority check-in",
      "Shop & pay with Avios at partner service centres",
      "Priority boarding",
      "Preferred seats",
      "20kg extra baggage allowance (or one piece on your route)",
      "Lounge access (Business)",
      "40 Miles to redeem for upgrades, excess baggage and much more",
    ],
    retain: {
      label: "To retain Gold",
      desc: "Earn 270 QPoints within last 12 months or 540 QPoints within last 24 months prior to renewal date.",
      points: "270 or 540 Tier Miles",
    },
    upgrade: {
      label: "To upgrade to Platinum",
      desc: "Earn 600 QPoints within any 12-month period.",
      points: "600 Tier Miles",
    },
  },
  {
    id: "platinum",
    name: "Platinum",
    tagline: "Exclusively tailored benefits to make travelling even more rewarding.",
    image: cardPlatinum,
    themeFrom: "from-slate-600",
    themeTo: "to-slate-400",
    textColor: "text-slate-800",
    borderColor: "border-slate-500",
    badgeBg: "bg-slate-50",
    benefits: [
      "100% tier bonus miles on all eligible flights",
      "100% mileage per family member on all flights",
      "Priority stand-by",
      "Flex awards",
      "Priority check-in",
      "Shop & pay with Avios at partner service centres",
      "Priority boarding",
      "Preferred seats",
      "20kg extra baggage allowance (or two pieces depending on your route)",
      "Lounge access (Business + First)",
      "Free upgrade eligible on economy routes",
      "60 Miles to redeem for upgrades, excess baggage and more",
      "No Avios expiry",
    ],
    retain: {
      label: "To retain Platinum",
      desc: "Earn 540 QPoints within last 12 months or 1,080 QPoints within last 24 months prior to renewal date.",
      points: "540 or 1,080 Tier Miles",
    },
    upgrade: {
      label: "To upgrade to Titanium",
      desc: "Earn 1,200 QPoints within any 12-month period.",
      points: "1,200 Tier Miles",
    },
  },
  {
    id: "titanium",
    name: "Titanium",
    tagline: "The pinnacle of loyalty — unlimited privileges and unmatched recognition.",
    image: cardTitanium,
    themeFrom: "from-primary",
    themeTo: "to-blue-300",
    textColor: "text-primary",
    borderColor: "border-primary",
    badgeBg: "bg-primary/5",
    benefits: [
      "150% tier bonus miles on all eligible flights",
      "100% mileage per family member on all flights",
      "Priority stand-by (all routes)",
      "Flex awards",
      "First Class check-in",
      "Fast-track immigration (selected airports)",
      "Priority boarding (First Class queue)",
      "Guaranteed preferred seats — Economy & Business",
      "40kg extra baggage allowance",
      "Unlimited lounge access (First Class)",
      "Chauffeur service — First & Business",
      "Gold Tier nomination (once in a lifetime)",
      "Personal relationship manager",
      "No Avios expiry",
    ],
    retain: {
      label: "To retain Titanium",
      desc: "Earn 1,200 QPoints within last 12 months or 2,400 QPoints within last 24 months prior to renewal date.",
      points: "1,200 or 2,400 Tier Miles",
    },
    upgrade: null,
  },
];

// ─── Comparison table data ───────────────────────────────────────────────────
type CellVal = string | true | false | null;

interface CompareRow {
  benefit: string;
  silver: CellVal;
  gold: CellVal;
  platinum: CellVal;
  titanium: CellVal;
}

const compareCategories = [
  {
    id: "core",
    label: "Core Benefits",
    rows: [
      { benefit: "Tier level expiry", silver: "1 year", gold: "1 year", platinum: "1 year", titanium: "No expiry" },
      { benefit: "Miles expiry", silver: "18 months (extendable)", gold: "18 months (extendable)", platinum: "18 months (extendable)", titanium: "No expiry" },
      { benefit: "Bonus miles", silver: "25%", gold: "50%", platinum: "100%", titanium: "150%" },
      { benefit: "Priority check-in", silver: true, gold: "Business", platinum: "Business", titanium: "First" },
      { benefit: "Fast-track immigration", silver: false, gold: false, platinum: true, titanium: true },
      { benefit: "Priority baggage", silver: false, gold: false, platinum: true, titanium: true },
      { benefit: "Seat selection (Economy)", silver: "Self+1 (Standard)", gold: "Self+1 (Standard)", platinum: "Self+2 (Standard)", titanium: "Self+2 (Standard)" },
      { benefit: "Lounge access", silver: "Regional", gold: "Self+1 (Business)", platinum: "Self+1 (Business)", titanium: "Self+1 (First)" },
      { benefit: "Chauffeur — First & Business", silver: false, gold: false, platinum: false, titanium: true },
      { benefit: "Guaranteed seat — Economy", silver: false, gold: "48 hours prior", platinum: "48 hours prior", titanium: "24 hours prior" },
      { benefit: "Guaranteed seat — Business", silver: false, gold: false, platinum: false, titanium: "48 hours prior" },
      { benefit: "Dedicated contact center", silver: false, gold: false, platinum: true, titanium: true },
      { benefit: "Gold tier nomination", silver: false, gold: false, platinum: false, titanium: "Once" },
      { benefit: "Membership extension", silver: false, gold: false, platinum: false, titanium: "Once in a lifetime" },
      { benefit: "Pick own Etihad Guest number", silver: false, gold: false, platinum: false, titanium: "Once in a lifetime" },
      { benefit: "Tier buy-back (US-Bangla only)", silver: false, gold: "75,000 miles", platinum: "150,000 miles", titanium: false },
    ] as CompareRow[],
  },
  {
    id: "baggage",
    label: "Baggage Benefits",
    rows: [
      { benefit: "Extra baggage allowance", silver: "+5 kg", gold: "+20 kg or 1 piece", platinum: "+20 kg or 2 pieces", titanium: "+40 kg" },
      { benefit: "Priority baggage delivery", silver: false, gold: false, platinum: true, titanium: true },
      { benefit: "Oversized item allowance", silver: false, gold: false, platinum: true, titanium: true },
      { benefit: "Sports equipment discount", silver: "10%", gold: "20%", platinum: "30%", titanium: "Free" },
    ] as CompareRow[],
  },
  {
    id: "miles",
    label: "Miles & Rewards",
    rows: [
      { benefit: "Family member mileage", silver: "100%", gold: "100%", platinum: "100%", titanium: "100%" },
      { benefit: "Flex awards", silver: true, gold: true, platinum: true, titanium: true },
      { benefit: "Miles to redeem for upgrades", silver: false, gold: "20 Miles", platinum: "40 Miles", titanium: "60 Miles" },
      { benefit: "Reward Shop vouchers", silver: "2 Vouchers", gold: "4 Vouchers", platinum: "4 Vouchers", titanium: "6 Vouchers" },
      { benefit: "Bonus miles on hotels", silver: "5%", gold: "10%", platinum: "15%", titanium: "20%" },
      { benefit: "Miles expiry", silver: "18 months", gold: "18 months", platinum: "18 months", titanium: "No expiry" },
    ] as CompareRow[],
  },
  {
    id: "additional",
    label: "Additional Benefits",
    rows: [
      { benefit: "Avios National Insurance", silver: "10% Discount", gold: "10% Discount", platinum: "10% Discount", titanium: "10% Discount" },
      { benefit: "Designated Yes! mall parking", silver: false, gold: true, platinum: true, titanium: true },
      { benefit: "US-Bangla tier match", silver: false, gold: true, platinum: true, titanium: true },
      { benefit: "Priority boarding", silver: true, gold: true, platinum: true, titanium: "First queue" },
      { benefit: "Preferred seats (Economy)", silver: "Self+1", gold: "Self+1", platinum: "Self+2", titanium: "Self+2 (any seat)" },
    ] as CompareRow[],
  },
];

// ─── FAQs ────────────────────────────────────────────────────────────────────
const faqs = [
  { q: "How are my Tier Miles calculated?", a: "Tier Miles are calculated based on the distance flown and the fare class booked on US-Bangla Airlines and partner airline flights. Certain promotional fares may not earn Tier Miles." },
  { q: "How do I keep my Silver, Gold or Platinum status?", a: "To retain your tier, you must earn the required number of Tier Miles within a 12-month or 24-month rolling period before your renewal date. Check your account dashboard for your current balance." },
  { q: "Will I start to earn more Tier Miles when I get to Silver?", a: "Yes! As a Silver member and above, you earn bonus Tier Miles on every eligible flight. The bonus percentage increases with each tier level." },
  { q: "How do I move up to a higher tier?", a: "Earn the required number of Tier Miles within any qualifying 12-month period. Once reached, your new tier status is activated immediately and valid for 12 months from the qualification date." },
  { q: "Who is eligible for excess baggage rights?", a: "Extra baggage allowances are available to Silver, Gold, Platinum, and Titanium members on eligible US-Bangla Airlines operated flights. The allowance varies by tier level." },
];

// ─── Cell renderer ───────────────────────────────────────────────────────────
function Cell({ val }: { val: CellVal }) {
  if (val === true) return <Check className="h-4 w-4 text-primary mx-auto" />;
  if (val === false) return <Minus className="h-3 w-3 text-muted-foreground/40 mx-auto" />;
  if (val === null) return <Minus className="h-3 w-3 text-muted-foreground/40 mx-auto" />;
  return <span className="text-xs text-foreground text-center leading-tight">{val}</span>;
}

export default function TierBenefits() {
  const location = useLocation();
  const fromDashboard = (location.state as { fromDashboard?: boolean } | null)?.fromDashboard ?? false;
  const [activeTier, setActiveTier] = useState("silver");
  const [activeCompare, setActiveCompare] = useState("core");

  const currentTier = tiers.find((t) => t.id === activeTier)!;
  const currentCompare = compareCategories.find((c) => c.id === activeCompare)!;

  return (
    <div className="min-h-screen flex flex-col bg-background">
      <Navbar />
      {fromDashboard && <DashboardHeader />}

      {/* Hero */}
      <div className="relative h-72 md:h-80 overflow-hidden">
        <img src={heroBookingImg} alt="Privilege Club tiers" className="w-full h-full object-cover object-top" />
        <div className="absolute inset-0 bg-gradient-to-r from-foreground/70 to-foreground/20" />
        <div className="absolute inset-0 flex flex-col justify-center px-8 md:px-16 max-w-7xl mx-auto">
          <p className="text-xs tracking-[0.3em] text-accent font-semibold uppercase mb-3">LOYALTY</p>
          <h1 className="text-4xl md:text-5xl font-display font-bold text-primary-foreground mb-4 leading-tight max-w-xl">
            Membership Tiers and Benefits
          </h1>
          <p className="text-sm text-primary-foreground/80 max-w-md">
            Unlock a new Tier Status for 12 months and even more benefits the higher you go.
          </p>
        </div>
      </div>

      <main className="flex-1">

        {/* Intro — Benefits that matter to you */}
        <section className="max-w-7xl mx-auto px-4 py-14 grid md:grid-cols-2 gap-10 items-center">
          <div>
            <h2 className="text-3xl font-display font-bold text-foreground mb-4">Benefits that matter to you</h2>
            <p className="text-sm text-muted-foreground mb-3 leading-relaxed">
              With our tier programme, your loyalty is rewarded with benefits that really matter to you. As you earn Tier Miles, you'll unlock a new Tier Status for 12 months and even more benefits. And to help you personalise those perks, your benefits are split into three categories: Core, Custom, and Beyond Benefits.
            </p>
            <Link to="/join">
              <Button className="mt-2 rounded-full bg-accent text-accent-foreground hover:bg-accent/90 font-bold text-sm px-6">
                Check your benefits
              </Button>
            </Link>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <img src={earnFlightsImg} alt="Earn miles" className="rounded-xl object-cover h-44 w-full" />
            <img src={earnHotelsImg} alt="Hotel rewards" className="rounded-xl object-cover h-44 w-full mt-6" />
          </div>
        </section>

        {/* How do Tiers work? */}
        <section className="bg-muted/30 py-14">
          <div className="max-w-5xl mx-auto px-4">
            <p className="text-xs tracking-[0.25em] text-muted-foreground text-center mb-2 uppercase font-semibold">Membership</p>
            <h2 className="text-3xl font-display font-bold text-foreground text-center mb-8">How do Tiers work?</h2>

            {/* Tier tabs */}
            <div className="flex gap-1 border-b border-border mb-8 overflow-x-auto">
              {tiers.map((tier) => (
                <button
                  key={tier.id}
                  onClick={() => setActiveTier(tier.id)}
                  className={`px-5 py-3 text-xs font-semibold whitespace-nowrap transition-all border-b-2 -mb-px ${
                    activeTier === tier.id
                      ? `border-primary text-primary`
                      : "border-transparent text-muted-foreground hover:text-foreground"
                  }`}
                >
                  {tier.name} Tier
                </button>
              ))}
            </div>

            {/* Tier card */}
            <div className={`grid md:grid-cols-3 gap-0 rounded-xl overflow-hidden border border-border shadow-md bg-card`}>
              {/* Left: image + tier name */}
              <div className={`bg-gradient-to-br ${currentTier.themeFrom} ${currentTier.themeTo} p-6 flex flex-col gap-4 items-start justify-between`}>
                <div>
                  <span className="text-xs font-bold uppercase tracking-widest text-primary-foreground/80">{currentTier.name} Member</span>
                  <h3 className="text-2xl font-display font-bold text-primary-foreground mt-1">{currentTier.name}</h3>
                  <p className="text-xs text-primary-foreground/70 mt-2 leading-relaxed">{currentTier.tagline}</p>
                </div>
                <img src={currentTier.image} alt={currentTier.name} className="w-40 object-contain drop-shadow-lg" />
                <Link to="/join">
                  <Button size="sm" className="bg-primary-foreground/20 hover:bg-primary-foreground/30 text-primary-foreground border border-primary-foreground/30 text-xs font-bold mt-2 rounded-full">
                    Read more
                  </Button>
                </Link>
              </div>

              {/* Middle: benefits */}
              <div className="p-6 border-r border-border">
                <p className="text-xs font-bold uppercase tracking-wide text-foreground mb-3">
                  As a {currentTier.name} member, enjoy the following benefits:
                </p>
                <ul className="space-y-2">
                  {currentTier.benefits.map((b, i) => (
                    <li key={i} className="flex items-start gap-2 text-xs text-muted-foreground">
                      <ArrowRight className="h-3 w-3 text-primary shrink-0 mt-0.5" />
                      {b}
                    </li>
                  ))}
                </ul>
              </div>

              {/* Right: retain + upgrade */}
              <div className="p-6 flex flex-col gap-5">
                {/* Retain */}
                <div className={`rounded-lg p-4 ${currentTier.badgeBg} border ${currentTier.borderColor}`}>
                  <p className="text-xs font-bold text-foreground mb-1">{currentTier.retain.label}</p>
                  <p className="text-xs text-muted-foreground mb-2 leading-relaxed">{currentTier.retain.desc}</p>
                  <div className="flex items-center gap-2">
                    <div className={`w-6 h-6 rounded-full flex items-center justify-center ${currentTier.themeFrom} bg-gradient-to-br`}>
                      <X className="h-3 w-3 text-primary-foreground" />
                    </div>
                    <span className="text-xs font-bold text-foreground">{currentTier.retain.points}</span>
                  </div>
                </div>

                {/* Upgrade */}
                {currentTier.upgrade && (
                  <div className="rounded-lg p-4 bg-primary/5 border border-primary/20">
                    <p className="text-xs font-bold text-foreground mb-1">{currentTier.upgrade.label}</p>
                    <p className="text-xs text-muted-foreground mb-2 leading-relaxed">{currentTier.upgrade.desc}</p>
                    <div className="flex items-center gap-2">
                      <div className="w-6 h-6 rounded-full bg-primary flex items-center justify-center">
                        <ArrowRight className="h-3 w-3 text-primary-foreground" />
                      </div>
                      <span className="text-xs font-bold text-primary">{currentTier.upgrade.points}</span>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        </section>

        {/* Compare your tier benefits */}
        <section className="max-w-5xl mx-auto px-4 py-14">
          <p className="text-xs tracking-[0.25em] text-muted-foreground text-center mb-2 uppercase font-semibold">Side by side</p>
          <h2 className="text-3xl font-display font-bold text-foreground text-center mb-8">Compare your tier benefits</h2>

          {/* Category tabs */}
          <div className="flex gap-1 border-b border-border mb-6 overflow-x-auto">
            {compareCategories.map((cat) => (
              <button
                key={cat.id}
                onClick={() => setActiveCompare(cat.id)}
                className={`px-5 py-3 text-xs font-semibold whitespace-nowrap transition-all border-b-2 -mb-px ${
                  activeCompare === cat.id
                    ? "border-primary text-primary"
                    : "border-transparent text-muted-foreground hover:text-foreground"
                }`}
              >
                {cat.label}
              </button>
            ))}
          </div>

          {/* Table */}
          <div className="border border-border rounded-xl overflow-hidden shadow-sm">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-muted/50 border-b border-border">
                  <th className="text-left px-4 py-3 text-xs font-semibold text-foreground w-1/3">{currentCompare.label}</th>
                  {tiers.map((t) => (
                    <th key={t.id} className="text-center px-3 py-3 text-xs font-bold text-foreground">{t.name}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {currentCompare.rows.map((row, i) => (
                  <tr key={i} className={`border-b border-border/60 ${i % 2 === 0 ? "bg-card" : "bg-muted/20"}`}>
                    <td className="px-4 py-3 text-xs text-foreground">{row.benefit}</td>
                    <td className="px-3 py-3 text-center"><Cell val={row.silver} /></td>
                    <td className="px-3 py-3 text-center"><Cell val={row.gold} /></td>
                    <td className="px-3 py-3 text-center"><Cell val={row.platinum} /></td>
                    <td className="px-3 py-3 text-center"><Cell val={row.titanium} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {/* FAQ */}
        <section className="bg-muted/30 py-14">
          <div className="max-w-4xl mx-auto px-4">
            <p className="text-xs tracking-[0.25em] text-muted-foreground text-center mb-2 uppercase font-semibold">Frequently asked questions</p>
            <h2 className="text-3xl font-display font-bold text-foreground text-center mb-8">
              Learn more about Membership Tiers
            </h2>
            <Accordion type="single" collapsible className="border border-border rounded-xl overflow-hidden divide-y divide-border bg-card">
              {faqs.map((faq, i) => (
                <AccordionItem key={i} value={`faq-${i}`} className="border-0">
                  <AccordionTrigger className="px-5 py-4 text-sm font-medium text-foreground hover:no-underline hover:bg-muted/40 text-left">
                    {faq.q}
                  </AccordionTrigger>
                  <AccordionContent className="px-5 pb-4 text-sm text-muted-foreground">
                    {faq.a}
                  </AccordionContent>
                </AccordionItem>
              ))}
            </Accordion>
            <p className="text-xs text-muted-foreground mt-4 text-center">
              If you still have questions about membership tiers, visit the{" "}
              <a href="#" className="text-primary hover:underline">SkyStar FAQs page</a>
              {" "}or{" "}
              <a href="#" className="text-primary hover:underline">read all FAQs</a>.
            </p>
          </div>
        </section>

        {/* You might also want to check out */}
        <section className="max-w-4xl mx-auto px-4 py-14">
          <h2 className="text-2xl font-display font-bold text-foreground text-center mb-8">
            You might also want to check out
          </h2>
          <div className="grid md:grid-cols-3 gap-5">
            <div className="border border-border rounded-xl overflow-hidden hover:shadow-md transition-shadow group">
              <div className="h-40 overflow-hidden">
                <img src={earnFlightsImg} alt="About SkyStar" className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" />
              </div>
              <div className="p-4">
                <Link to="/about-privilege-club" className="font-semibold text-sm text-foreground hover:text-primary flex items-center gap-1">
                  About SkyStar <ArrowRight className="h-3.5 w-3.5" />
                </Link>
                <p className="text-xs text-muted-foreground mt-1">Join the award-winning loyalty programme of US-Bangla Airlines.</p>
              </div>
            </div>

            <div className="border border-border rounded-xl overflow-hidden hover:shadow-md transition-shadow group">
              <div className="h-40 overflow-hidden">
                <img src={destDubai} alt="Spend Miles" className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" />
              </div>
              <div className="p-4">
                <Link to="/how-to-use" className="font-semibold text-sm text-foreground hover:text-primary flex items-center gap-1">
                  Spend Miles <ArrowRight className="h-3.5 w-3.5" />
                </Link>
                <p className="text-xs text-muted-foreground mt-1">Use your Miles on flights, upgrades, hotel stays, experiences and more.</p>
              </div>
            </div>

            <div className="border border-border rounded-xl overflow-hidden">
              <div className="p-5 flex flex-col gap-3 h-full justify-center">
                {[
                  { label: "Spend Miles", href: "/how-to-use" },
                  { label: "Cash+Miles", href: "/cash-miles" },
                  { label: "SkyStar Programme Rules", href: "/about-privilege-club" },
                ].map((link) => (
                  <Link
                    key={link.label}
                    to={link.href}
                    className="flex items-center justify-between text-sm font-medium text-foreground hover:text-primary border-b border-border pb-3 last:border-0 last:pb-0"
                  >
                    {link.label}
                    <ArrowRight className="h-3.5 w-3.5 text-muted-foreground" />
                  </Link>
                ))}
              </div>
            </div>
          </div>
        </section>

      </main>
      <Footer />
    </div>
  );
}
