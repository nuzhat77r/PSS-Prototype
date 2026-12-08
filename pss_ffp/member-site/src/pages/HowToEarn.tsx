import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { DashboardHeader } from "@/components/DashboardHeader";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Plane, Building2, CreditCard, ShoppingBag, Car, Handshake, Calculator, ArrowRight } from "lucide-react";
import { Link } from "react-router-dom";
import heroEarnImg from "@/assets/hero-earn-miles.jpg";
import earnFlightsImg from "@/assets/earn-flights.jpg";
import earnHotelsImg from "@/assets/earn-hotels.jpg";
import milesCalcImg from "@/assets/miles-calculator.jpg";
import destBeach from "@/assets/dest-beach.jpg";
import destDubai from "@/assets/dest-dubai.jpg";
import cardGold from "@/assets/card-gold.png";
import cardPlatinum from "@/assets/card-platinum.png";
import destBangkok from "@/assets/dest-bangkok.jpg";
import destSingapore from "@/assets/dest-singapore.jpg";

const partnerCategories = [
  { label: "Partner Airlines", active: true },
  { label: "Banks & Finance", active: false },
  { label: "Hotels", active: false },
  { label: "Car Rental", active: false },
  { label: "Retail & Lifestyle", active: false },
  { label: "Payment Cards", active: false },
];

const moreWays = [
  { title: "Get the reward you really want", cta: "Buy more Miles", image: destBeach },
  { title: "Earn more with these offers", cta: "Explore our offers", image: destBangkok },
  { title: "Don't miss out on your Miles", cta: "Claim missing Miles", image: destDubai },
  { title: "Shop at SkyStar Duty Free", cta: "Learn more", image: destSingapore },
];

export default function HowToEarn() {
  return (
    <div className="min-h-screen flex flex-col bg-background">
      <Navbar />
      <DashboardHeader />

      {/* Hero */}
      <div className="relative h-64 md:h-80 overflow-hidden">
        <img src={heroEarnImg} alt="Earn Miles" className="w-full h-full object-cover" />
        <div className="absolute inset-0 bg-gradient-to-t from-primary/70 to-transparent" />
        <div className="absolute inset-0 flex items-center justify-center text-center">
          <div className="text-primary-foreground">
            <p className="text-xs tracking-widest opacity-70 mb-1">SKYSTAR PRIVILEGE CLUB</p>
            <h1 className="text-3xl md:text-4xl font-display font-bold mb-2">Earn Miles</h1>
            <p className="text-sm opacity-80 max-w-lg mx-auto">
              We've made earning SkyStar Miles easier and more enjoyable. Collect them on flights with US-Bangla Airlines, our airline partners, as well as our growing number of partners across hotels, car rentals, retail and more worldwide.
            </p>
          </div>
        </div>
      </div>

      <main className="flex-1 max-w-5xl mx-auto px-4 py-10 w-full">
        {/* How to earn section */}
        <div className="flex flex-col md:flex-row gap-8 mb-16 items-center">
          <div className="flex-1">
            <h2 className="text-xl font-display font-bold text-foreground mb-3">How to earn SkyStar Miles</h2>
            <div className="w-12 h-0.5 bg-accent mb-4" />
            <p className="text-sm text-muted-foreground leading-relaxed mb-3">
              You earn SkyStar Miles every time you fly with US-Bangla Airlines and our airline partners. The number of miles you earn per flight depends on your route, fare type and class of travel.
            </p>
            <p className="text-sm text-muted-foreground leading-relaxed">
              If you're planning to travel soon, use the <Link to="/miles-calculator" className="text-sapphire-light font-medium hover:underline">Miles Calculator</Link> to check how many Miles you could possibly earn on your flight.
            </p>
          </div>
          <div className="flex-1">
            <img src={earnFlightsImg} alt="Earn miles on flights" className="w-full h-56 object-cover rounded-xl shadow-lg" />
          </div>
        </div>

        {/* Earn more miles the higher your tier */}
        <div className="flex flex-col md:flex-row-reverse gap-8 mb-16 items-center">
          <div className="flex-1">
            <h2 className="text-xl font-display font-bold text-foreground mb-3">Earn more Miles the higher your tier</h2>
            <div className="w-12 h-0.5 bg-accent mb-4" />
            <p className="text-sm text-muted-foreground leading-relaxed mb-3">
              You can also earn bonus Miles simply by being a higher tier member:
            </p>
            <ul className="space-y-2 text-sm text-muted-foreground">
              <li className="flex items-center gap-2">• <strong className="text-foreground">25%</strong> Bonus Miles for Silver members</li>
              <li className="flex items-center gap-2">• <strong className="text-foreground">75%</strong> Bonus Miles for Gold members</li>
              <li className="flex items-center gap-2">• <strong className="text-foreground">100%</strong> Bonus Miles for Platinum members</li>
            </ul>
          </div>
          <div className="flex-1">
            <img src={earnHotelsImg} alt="Tier bonuses" className="w-full h-56 object-cover rounded-xl shadow-lg" />
          </div>
        </div>

        {/* Tier Miles */}
        <div className="flex flex-col md:flex-row gap-8 mb-16 items-center">
          <div className="flex-1">
            <h2 className="text-xl font-display font-bold text-foreground mb-3">What are Tier Miles and how do you earn them?</h2>
            <div className="w-12 h-0.5 bg-accent mb-4" />
            <p className="text-sm text-muted-foreground leading-relaxed mb-3">
              Tier Miles are your key to unlocking more exciting rewards. Tier Miles help you retain your current membership status or reach the next level. On every flight you take with US-Bangla Airlines, the number of Tier Miles you'll earn is calculated by route, fare and class.
            </p>
            <p className="text-xs text-muted-foreground italic">
              *The Tier Miles offer is currently available for select SkyStar co-branded cards in the region.
            </p>
          </div>
          <div className="flex-1">
            <img src={milesCalcImg} alt="Tier miles" className="w-full h-56 object-cover rounded-xl shadow-lg" />
          </div>
        </div>

        {/* Link payment card CTA */}
        <div className="relative rounded-xl overflow-hidden mb-16 min-h-52 bg-gradient-to-r from-primary via-sapphire-dark to-navy">
          <img src={destBeach} alt="Link card" className="absolute inset-0 w-full h-full object-cover opacity-20" />
          <div className="relative flex flex-col md:flex-row items-center justify-between px-8 py-8 gap-6">
            {/* Text */}
            <div className="flex-1">
              <p className="text-xs tracking-widest text-accent/80 mb-1 font-semibold uppercase">SkyStar Privilege Club</p>
              <h3 className="text-2xl md:text-3xl font-display font-bold text-white mb-3">Link your payment card</h3>
              <p className="text-sm text-white/75 mb-5 max-w-md">Link your Visa or Mastercard to your SkyStar Privilege Club account to collect or spend Miles when shopping with our partners.</p>
              <div className="flex gap-3">
                <Button className="bg-accent text-accent-foreground hover:bg-gold-light font-semibold text-xs px-5">Start now</Button>
                <Button variant="outline" className="bg-transparent border-white/50 text-white hover:bg-white/15 text-xs px-5">Learn more</Button>
              </div>
            </div>
            {/* Card images */}
            <div className="relative flex-shrink-0 w-72 h-44 hidden md:block">
              <img
                src={cardPlatinum}
                alt="Platinum Card"
                className="absolute top-0 right-0 w-56 rounded-xl shadow-2xl rotate-6 opacity-95"
              />
              <img
                src={cardGold}
                alt="Gold Card"
                className="absolute bottom-0 left-0 w-56 rounded-xl shadow-2xl -rotate-3 opacity-90"
              />
            </div>
          </div>
        </div>

        {/* Partners */}
        <section className="mb-16">
          <div className="flex items-center justify-between mb-2">
            <h2 className="text-2xl font-display font-bold text-foreground">Limitless earning opportunities with our partners</h2>
            <a href="#" className="text-xs text-sapphire-light font-medium hover:underline flex items-center gap-1">View all partners <ArrowRight className="h-3 w-3" /></a>
          </div>
          <p className="text-sm text-muted-foreground mb-6">Earn more Miles and spend them however you like with us or with our partners around the world.</p>

          <div className="flex gap-4 mb-6 overflow-x-auto">
            {partnerCategories.map((cat) => (
              <button
                key={cat.label}
                className={`whitespace-nowrap text-xs font-medium pb-2 border-b-2 ${
                  cat.active ? "border-accent text-accent" : "border-transparent text-muted-foreground hover:text-foreground"
                }`}
              >
                {cat.label}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-3 md:grid-cols-6 gap-4">
            {["US-Bangla Airlines", "Partner Air 1", "Partner Air 2", "Hotel Group", "Car Rental Co", "Retail Partner"].map((p) => (
              <Card key={p} className="border-border/50 hover:shadow-md transition-shadow cursor-pointer">
                <CardContent className="p-4 text-center">
                  <div className="h-12 flex items-center justify-center mb-2">
                    <Plane className="h-6 w-6 text-primary" />
                  </div>
                  <p className="text-[10px] text-muted-foreground">{p}</p>
                </CardContent>
              </Card>
            ))}
          </div>
        </section>

        {/* More ways */}
        <section className="mb-10">
          <h2 className="text-2xl font-display font-bold text-foreground mb-6">More ways to earn Miles</h2>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            {moreWays.map((w) => (
              <Card key={w.title} className="border-border/50 overflow-hidden hover:shadow-lg transition-shadow group">
                <div className="h-32 overflow-hidden">
                  <img src={w.image} alt={w.title} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" />
                </div>
                <CardContent className="p-3">
                  <p className="text-xs font-semibold text-foreground mb-1">{w.title}</p>
                  <a href="#" className="text-[10px] text-sapphire-light font-medium hover:underline flex items-center gap-1">
                    {w.cta} <ArrowRight className="h-3 w-3" />
                  </a>
                </CardContent>
              </Card>
            ))}
          </div>
        </section>
      </main>

      <Footer />
    </div>
  );
}
