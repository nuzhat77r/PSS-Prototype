import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  Coins, Star, Gift, ArrowRight, CheckCircle, CreditCard, Users,
  Plane, ShoppingBag, Luggage
} from "lucide-react";
import { Link } from "react-router-dom";
import heroBookingImg from "@/assets/booking-passenger-hero.jpg";
import destBeach from "@/assets/dest-beach.jpg";
import destBangkok from "@/assets/dest-bangkok.jpg";
import destSingapore from "@/assets/dest-singapore.jpg";
import destDubai from "@/assets/dest-dubai.jpg";
import benefitTravel from "@/assets/benefit-travel.jpg";
import benefitLounge from "@/assets/benefit-lounge.jpg";
import earnFlightsImg from "@/assets/earn-flights.jpg";
import benefitFamily from "@/assets/benefit-family.jpg";
import cardGold from "@/assets/card-gold.png";
import highlightEarn from "@/assets/highlight-earn.jpg";
import highlightCard from "@/assets/highlight-card.jpg";

const benefits = [
  {
    icon: Coins,
    title: "Save on your trips",
    desc: "Benefit from incredible savings when paying for your bookings with a combination of cash and miles.",
  },
  {
    icon: Star,
    title: "Double rewards",
    desc: "Use Cash + Miles to travel the world for less, while collecting SkyStar Miles on every journey that you take.",
  },
  {
    icon: Gift,
    title: "Spend Miles your way",
    desc: "To use Cash + Miles, all you need is your Miles. Spend them as you go or collect more for greater rewards.",
  },
];

const steps = [
  "Log in to your Privilege Club account and search for your flight.",
  "When you pay, select 'Cash + Miles' as your payment method.",
  "Choose how many Miles you would like to use.",
];

const exploreCards = [
  { title: "Upgrade your journey", image: benefitTravel, icon: Plane },
  { title: "Choose your favourite seat", image: destSingapore, icon: Star },
  { title: "Purchase extra baggage", image: benefitLounge, icon: Luggage },
];

export default function CashMiles() {
  return (
    <div className="min-h-screen flex flex-col bg-background">
      <Navbar />

      {/* Hero */}
      <div className="relative h-72 md:h-96 overflow-hidden">
        <img src={heroBookingImg} alt="Cash + Miles" className="w-full h-full object-cover object-top" />
        <div className="absolute inset-0 bg-gradient-to-r from-primary/80 via-primary/50 to-transparent" />
        <div className="absolute inset-0 flex items-center">
          <div className="max-w-5xl mx-auto px-6 w-full">
            <p className="text-xs tracking-widest text-accent font-semibold mb-2 uppercase">SkyStar Privilege Club</p>
            <h1 className="text-4xl md:text-5xl font-display font-bold text-white mb-3 leading-tight">
              Explore the world with<br />Cash + Miles
            </h1>
            <p className="text-sm text-white/80 max-w-md mb-6">
              Use your SkyStar Miles alongside cash to book flights, upgrades, and more — making every journey more rewarding.
            </p>
            <Link to="/book-flights">
              <Button className="bg-accent text-accent-foreground hover:bg-gold-light font-bold px-8 py-2.5 text-sm rounded-full">
                Book a flight with Cash + Miles
              </Button>
            </Link>
          </div>
        </div>
      </div>

      {/* Breadcrumb */}
      <div className="bg-muted/40 border-b border-border">
        <div className="max-w-5xl mx-auto px-6 py-2.5 flex items-center gap-2 text-xs text-muted-foreground">
          <Link to="/" className="hover:text-primary">Home</Link>
          <span>/</span>
          <Link to="/how-to-use" className="hover:text-primary">Privilege Club</Link>
          <span>/</span>
          <span className="text-foreground font-medium">Cash + Miles</span>
        </div>
      </div>

      <main className="flex-1 w-full">

        {/* Why book with Cash + Miles */}
        <section className="max-w-5xl mx-auto px-6 py-12">
          <div className="border border-border rounded-xl p-8 bg-card shadow-sm">
            <h2 className="text-2xl font-display font-bold text-foreground mb-2">Why book with Cash + Miles?</h2>
            <p className="text-sm text-muted-foreground mb-8">
              Enjoy great savings and more flexibility when booking or upgrading a flight and earn more with your Miles.
            </p>
            <div className="grid md:grid-cols-3 gap-8">
              {benefits.map((b) => (
                <div key={b.title} className="flex flex-col items-start gap-3">
                  <div className="w-12 h-12 rounded-full bg-primary/10 flex items-center justify-center">
                    <b.icon className="h-6 w-6 text-primary" />
                  </div>
                  <h3 className="font-display font-bold text-foreground">{b.title}</h3>
                  <p className="text-sm text-muted-foreground">{b.desc}</p>
                </div>
              ))}
            </div>

            {/* How to use */}
            <div className="mt-8 pt-8 border-t border-border">
              <h3 className="font-bold text-foreground mb-4">Here's how you can use Cash + Miles</h3>
              <ol className="space-y-2">
                {steps.map((step, i) => (
                  <li key={i} className="flex items-start gap-3 text-sm text-muted-foreground">
                    <span className="flex-shrink-0 w-5 h-5 rounded-full bg-primary text-primary-foreground text-xs font-bold flex items-center justify-center mt-0.5">
                      {i + 1}
                    </span>
                    {step}
                  </li>
                ))}
              </ol>
              <a href="#" className="inline-flex items-center gap-1 text-xs text-primary hover:underline mt-4 font-medium">
                View terms & conditions <ArrowRight className="h-3 w-3" />
              </a>
            </div>
          </div>
        </section>

        {/* Unlock exclusive rewards panel */}
        <section className="max-w-5xl mx-auto px-6 pb-12">
          <div className="relative rounded-xl overflow-hidden bg-gradient-to-r from-navy to-primary">
            <img src={highlightEarn} alt="Unlock rewards" className="absolute inset-0 w-full h-full object-cover opacity-20" />
            <div className="relative flex flex-col md:flex-row items-center gap-8 p-8">
              <div className="flex-1">
                <p className="text-xs text-accent font-semibold tracking-widest uppercase mb-2">Member Exclusive</p>
                <h3 className="text-2xl font-display font-bold text-white mb-3">Unlock exclusive rewards</h3>
                <ul className="space-y-2 mb-6">
                  {[
                    "Earn SkyStar Miles on every booking",
                    "Enjoy award flights & upgrades",
                    "Pay with Cash + Miles & save",
                  ].map((item) => (
                    <li key={item} className="flex items-center gap-2 text-sm text-white/80">
                      <CheckCircle className="h-4 w-4 text-accent flex-shrink-0" />
                      {item}
                    </li>
                  ))}
                </ul>
                <Link to="/login">
                  <Button className="bg-accent text-accent-foreground hover:bg-gold-light font-bold text-sm px-6">
                    Log In
                  </Button>
                </Link>
              </div>
              <div className="hidden md:block flex-shrink-0">
                <img src={cardGold} alt="SkyStar Gold Card" className="w-60 rounded-xl shadow-2xl rotate-3" />
              </div>
            </div>
          </div>
        </section>

        {/* Explore endless possibilities */}
        <section className="max-w-5xl mx-auto px-6 pb-12">
          <h2 className="text-2xl font-display font-bold text-foreground mb-6">Explore endless possibilities</h2>
          <div className="grid md:grid-cols-3 gap-4 mb-6">
            {exploreCards.map((card) => (
              <div key={card.title} className="relative rounded-xl overflow-hidden h-48 group cursor-pointer">
                <img src={card.image} alt={card.title} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" />
                <div className="absolute inset-0 bg-gradient-to-t from-black/70 to-transparent" />
                <div className="absolute bottom-0 left-0 p-4 flex items-center gap-2">
                  <card.icon className="h-4 w-4 text-accent" />
                  <p className="text-sm font-semibold text-white">{card.title}</p>
                </div>
              </div>
            ))}
          </div>

          {/* Plan your next vacation */}
          <div className="flex flex-col md:flex-row gap-6 items-center bg-muted/30 rounded-xl overflow-hidden border border-border">
            <div className="md:w-1/2 h-56">
              <img src={destBeach} alt="Plan your vacation" className="w-full h-full object-cover" />
            </div>
            <div className="flex-1 p-6">
              <h3 className="text-xl font-display font-bold text-foreground mb-2">Plan your next vacation</h3>
              <p className="text-sm text-muted-foreground mb-4">
                Pay less for a variety of packages by Qatar Airways Holidays. Choose from Flight + Hotel packages, including holidays and more.
              </p>
              <Button className="bg-primary text-primary-foreground hover:bg-primary/90 font-bold text-xs px-6">
                Discover now
              </Button>
            </div>
          </div>
        </section>

        {/* Need more Miles — Link your accounts */}
        <section className="relative overflow-hidden mb-0">
          <img src={highlightCard} alt="Link accounts" className="absolute inset-0 w-full h-full object-cover" />
          <div className="absolute inset-0 bg-gradient-to-r from-navy/90 to-navy/60" />
          <div className="relative max-w-5xl mx-auto px-6 py-14 flex flex-col md:flex-row items-center justify-between gap-6">
            <div>
              <h2 className="text-3xl font-display font-bold text-white mb-2">Need more Miles?<br />Link your accounts</h2>
              <p className="text-sm text-white/70 max-w-md">
                Spend Miles from your combined balance across your Privilege Club and US-Bangla Executive Club accounts.
              </p>
            </div>
            <div className="flex gap-3 flex-shrink-0">
              <Button className="bg-accent text-accent-foreground hover:bg-gold-light font-bold text-xs px-6">
                <CreditCard className="h-4 w-4 mr-2" /> Link my accounts
              </Button>
              <Button variant="outline" className="bg-transparent border-white/50 text-white hover:bg-white/10 font-bold text-xs px-6">
                More about Miles
              </Button>
            </div>
          </div>
        </section>

        {/* Not a member yet */}
        <section className="bg-muted/30 border-t border-border">
          <div className="max-w-5xl mx-auto px-6 py-12">
            <h2 className="text-2xl font-display font-bold text-foreground mb-6">Not a Privilege Club member yet?</h2>
            <div className="grid md:grid-cols-2 gap-6">
              <div className="rounded-xl overflow-hidden border border-border group">
                <div className="h-48">
                  <img src={benefitFamily} alt="Join Privilege Club" className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" />
                </div>
                <div className="p-5 bg-card">
                  <h3 className="font-display font-bold text-foreground mb-2">Unlock a world of possibilities</h3>
                  <p className="text-sm text-muted-foreground mb-4">
                    Privilege Club is bringing you more ways to collect and spend Miles than ever before. Become a member to access rewards today.
                  </p>
                  <Link to="/join" className="flex items-center gap-1 text-sm text-primary font-medium hover:underline">
                    Join Privilege Club <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </div>
              </div>

              <div className="rounded-xl overflow-hidden border border-border group">
                <div className="h-48">
                  <img src={earnFlightsImg} alt="About Privilege Club" className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" />
                </div>
                <div className="p-5 bg-card">
                  <h3 className="font-display font-bold text-foreground mb-2">Elevate your experiences with us</h3>
                  <p className="text-sm text-muted-foreground mb-4">
                    Earn Miles and use them towards shopping and dining. Enjoy award flights, upgrades, extra baggage and more.
                  </p>
                  <Link to="/about-privilege-club" className="flex items-center gap-1 text-sm text-primary font-medium hover:underline">
                    More about Privilege Club <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Terms */}
        <div className="max-w-5xl mx-auto px-6 py-4 border-t border-border">
          <a href="#" className="text-xs text-muted-foreground hover:text-primary flex items-center gap-1">
            <ArrowRight className="h-3 w-3" /> Terms and conditions
          </a>
        </div>
      </main>

      <Footer />
    </div>
  );
}
