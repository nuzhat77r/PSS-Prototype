import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { Button } from "@/components/ui/button";
import { Link } from "react-router-dom";
import { Plane, Star, Gift, ArrowRight, Hotel, Car, ShoppingBag, CreditCard, Users, Award, ChevronRight } from "lucide-react";

import cardSilver from "@/assets/card-silver.png";
import cardGold from "@/assets/card-gold.png";
import cardPlatinum from "@/assets/card-platinum.png";
import cardTitanium from "@/assets/card-titanium.png";
import earnFlights from "@/assets/earn-flights.jpg";
import earnHotels from "@/assets/earn-hotels.jpg";
import benefitLounge from "@/assets/benefit-lounge.jpg";
import destDubai from "@/assets/dest-dubai.jpg";
import highlightEarn from "@/assets/highlight-earn.jpg";
import highlightExperiences from "@/assets/highlight-experiences.jpg";
import highlightCard from "@/assets/highlight-card.jpg";
import heroBuyMiles from "@/assets/hero-buy-miles.jpg";

const tiers = [
  { name: "Silver", miles: "25,000", card: cardSilver, color: "from-gray-300 to-gray-400" },
  { name: "Gold", miles: "50,000", card: cardGold, color: "from-yellow-400 to-amber-500" },
  { name: "Platinum", miles: "100,000", card: cardPlatinum, color: "from-gray-100 to-gray-300" },
  { name: "Titanium", miles: "200,000", card: cardTitanium, color: "from-gray-600 to-gray-900" },
];

const partners = [
  { icon: Hotel, label: "Hotels" },
  { icon: Plane, label: "Airlines" },
  { icon: Car, label: "Car Rental" },
  { icon: ShoppingBag, label: "Retail & Lifestyle" },
  { icon: CreditCard, label: "Banking" },
];

const relatedLinks = [
  {
    title: "Earning Miles",
    desc: "Find out all the ways you can boost your miles balance.",
    href: "/how-to-earn",
    image: highlightEarn,
  },
  {
    title: "Spending Miles",
    desc: "Use your miles on flights, upgrades, hotel stays, experiences and more.",
    href: "/how-to-use",
    image: highlightExperiences,
  },
  {
    title: "Membership Tiers",
    desc: "Explore the exclusive benefits that come with each tier.",
    href: "/tier-benefits",
    image: highlightCard,
  },
];

export default function AboutPrivilegeClub() {
  return (
    <div className="min-h-screen flex flex-col bg-background">
      <Navbar />

      {/* Hero */}
      <section className="relative min-h-[480px] flex items-center overflow-hidden">
        <div
          className="absolute inset-0 bg-cover bg-center"
          style={{ backgroundImage: `url(${heroBuyMiles})` }}
        />
        <div className="absolute inset-0 bg-gradient-to-r from-[hsl(var(--sapphire-dark)/0.90)] via-[hsl(var(--sapphire)/0.75)] to-transparent" />
        <div className="relative max-w-7xl mx-auto px-6 py-20 text-white">
          <p className="text-accent text-sm font-semibold tracking-widest uppercase mb-3">
            SkyStar Privilege Club
          </p>
          <h1 className="font-display text-4xl md:text-5xl font-bold mb-5 leading-tight max-w-xl">
            Become a Privilege Club Member
          </h1>
          <p className="text-white/80 text-lg max-w-lg mb-8 leading-relaxed">
            Join with us and earn up to 6,000 bonus miles after your first flight. Use them to shop &amp; dine at Gate Duty Free.
          </p>
          <div className="flex flex-wrap gap-4">
            <Link to="/join">
              <Button className="bg-accent text-accent-foreground hover:bg-accent/90 font-bold px-8 py-3 text-sm">
                Join Now
              </Button>
            </Link>
            <Link to="/login">
              <Button variant="outline" className="border-white text-white hover:bg-white/15 bg-transparent px-8 py-3 text-sm">
                Log In
              </Button>
            </Link>
          </div>

          {/* Quick benefits strip */}
          <div className="mt-12 flex flex-wrap gap-6">
            {[
              "Earn miles on every booking",
              "Enjoy award flights & upgrades",
              "Pay with Cash + Miles & more",
            ].map((b) => (
              <div key={b} className="flex items-center gap-2 text-sm text-white/90">
                <Star className="h-4 w-4 text-accent fill-accent flex-shrink-0" />
                {b}
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Intro */}
      <section className="bg-white py-14">
        <div className="max-w-4xl mx-auto px-6 text-center">
          <h2 className="font-display text-2xl md:text-3xl font-bold text-foreground mb-4">
            Make the Most of Every Mile
          </h2>
          <p className="text-muted-foreground text-base leading-relaxed">
            As the loyalty programme of US-Bangla Airlines, SkyStar Privilege Club will change the way you experience the skies.
            Being a member gives you benefits and experiences that will complement your lifestyle and make every trip more rewarding.
          </p>
        </div>
      </section>

      {/* Benefits — Earn Miles */}
      <section className="py-16 bg-background">
        <div className="max-w-7xl mx-auto px-6">
          <h2 className="font-display text-2xl md:text-3xl font-bold text-foreground text-center mb-12">
            Benefits of Privilege Club
          </h2>
          <div className="grid md:grid-cols-2 gap-10 items-center mb-16">
            <div className="rounded-2xl overflow-hidden shadow-lg">
              <img src={earnFlights} alt="Earn Miles" className="w-full h-72 object-cover" />
            </div>
            <div className="space-y-4">
              <h3 className="font-display text-2xl font-bold text-primary">Earn Miles</h3>
              <p className="text-muted-foreground leading-relaxed">
                SkyStar Miles are Tier Miles on US-Bangla and partner flights. You can also earn Miles with our partner worldwide, or add to your collection through Rewards.
              </p>
              <p className="text-muted-foreground leading-relaxed">
                The best part about earning SkyStar Miles is deciding how to spend them — and it won't keep you long to reach exciting rewards. You could even have enough miles for an upgrade after just one long-haul flight.
              </p>
              <Link to="/how-to-earn" className="inline-flex items-center gap-2 text-primary font-semibold text-sm hover:underline">
                Learn how to earn <ChevronRight className="h-4 w-4" />
              </Link>
            </div>
          </div>

          {/* Spend Miles */}
          <div className="grid md:grid-cols-2 gap-10 items-center">
            <div className="space-y-4 md:order-1 order-2">
              <h3 className="font-display text-2xl font-bold text-primary">Spend Miles</h3>
              <p className="text-muted-foreground leading-relaxed">
                Take a reward flight, get an upgrade, or book a hotel to your favourite team's upcoming match. With your SkyStar Miles, you choose how to reward yourself — fly, stay, or experience.
              </p>
              <p className="text-muted-foreground leading-relaxed">
                As well as reward flights and upgrades on timetable, you can spend your Miles with partner hotels and our airline partners. Explore luxury hotel stays, find the family days out, or access tickets to a wide range of sporting and cultural events.
              </p>
              <p className="text-muted-foreground text-sm">
                Your Miles are valid for three years, so you've got plenty of time to save up for something really special.
              </p>
              <Link to="/how-to-use" className="inline-flex items-center gap-2 text-primary font-semibold text-sm hover:underline">
                Explore ways to spend <ChevronRight className="h-4 w-4" />
              </Link>
            </div>
            <div className="rounded-2xl overflow-hidden shadow-lg md:order-2 order-1">
              <img src={earnHotels} alt="Spend Miles" className="w-full h-72 object-cover" />
            </div>
          </div>
        </div>
      </section>

      {/* Move up the Tiers */}
      <section className="py-16 bg-white">
        <div className="max-w-7xl mx-auto px-6">
          <div className="grid md:grid-cols-2 gap-10 items-center">
            {/* Tier cards visual */}
            <div className="flex items-end justify-center gap-4 py-6">
              {tiers.map((tier, i) => (
                <div key={tier.name} className="flex flex-col items-center gap-2" style={{ marginBottom: `${i * 16}px` }}>
                  <img
                    src={tier.card}
                    alt={tier.name}
                    className="w-16 md:w-20 rounded-lg shadow-md object-contain"
                    style={{ transform: `rotate(${-6 + i * 4}deg)` }}
                  />
                  <span className="text-xs font-semibold text-muted-foreground">{tier.name}</span>
                </div>
              ))}
            </div>
            {/* Text */}
            <div className="space-y-4">
              <h3 className="font-display text-2xl font-bold text-foreground">Move Up the Tiers</h3>
              <p className="text-muted-foreground leading-relaxed">
                If you want to access exclusive benefits, staying loyal will make your membership more rewarding. Build up your Tier Miles (earned as you travel) and you'll rise from Silver to Gold, Platinum, and finally the elite Titanium tier.
              </p>
              <p className="text-muted-foreground leading-relaxed">
                Each tier multiplies your bonus miles and unlocks lounge access, guaranteed seats, extra baggage, upgrade vouchers, and personal concierge service.
              </p>
              <Link to="/tier-benefits" className="inline-flex items-center gap-2 text-primary font-semibold text-sm hover:underline">
                See all benefits <ChevronRight className="h-4 w-4" />
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Earn Miles with Partners */}
      <section className="py-16 bg-background">
        <div className="max-w-7xl mx-auto px-6 text-center">
          <h2 className="font-display text-2xl md:text-3xl font-bold text-foreground mb-4">
            Earn Miles with Our Partners
          </h2>
          <p className="text-muted-foreground mb-12 max-w-xl mx-auto">
            You can earn SkyStar Miles every time you travel, spend, stay, dine, and enjoy — with our growing number of partners all over the world.
          </p>
          <div className="flex flex-wrap justify-center gap-8 md:gap-16">
            {partners.map(({ icon: Icon, label }) => (
              <div key={label} className="flex flex-col items-center gap-3 group cursor-pointer">
                <div className="w-16 h-16 rounded-full bg-white shadow-md flex items-center justify-center border border-border group-hover:border-primary transition-colors">
                  <Icon className="h-7 w-7 text-primary group-hover:text-accent transition-colors" />
                </div>
                <span className="text-sm font-medium text-muted-foreground group-hover:text-foreground transition-colors">{label}</span>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Lounge / Special Offers Highlight */}
      <section className="py-0">
        <div className="relative h-72 overflow-hidden">
          <img src={destDubai} alt="Exclusive Offers" className="w-full h-full object-cover" />
          <div className="absolute inset-0 bg-gradient-to-r from-[hsl(var(--sapphire-dark)/0.85)] to-transparent flex items-center">
            <div className="max-w-7xl mx-auto px-6 text-white">
              <p className="text-accent text-xs font-semibold tracking-widest uppercase mb-2">Partner Offers</p>
              <h3 className="font-display text-2xl md:text-3xl font-bold mb-3 max-w-md">
                Exclusive Partner Offers
              </h3>
              <p className="text-white/80 text-sm max-w-sm mb-5 leading-relaxed">
                From bonus miles to Cash + Miles, to special hotel and resort deals. Sign up and be the first to know exciting new privileges and benefits from SkyStar.
              </p>
              <Link to="/rewards-vouchers">
                <Button className="bg-accent text-accent-foreground hover:bg-accent/90 font-semibold text-xs px-6">
                  Explore Offers
                </Button>
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Your World Rewards CTA */}
      <section className="py-20 bg-white text-center">
        <div className="max-w-2xl mx-auto px-6">
          <p className="text-xs tracking-widest text-primary uppercase font-semibold mb-3">
            Learn what you fly and get
          </p>
          <h2 className="font-display text-3xl md:text-4xl font-bold text-foreground mb-4">
            Your World Rewards
          </h2>
          <p className="text-muted-foreground mb-8 leading-relaxed">
            Join SkyStar Privilege Club today to earn Miles on your everyday journeys and unlock Runway™ — our premium rewards experience.
          </p>
          <Link to="/join">
            <Button className="bg-primary text-primary-foreground hover:bg-primary/90 px-10 py-3 text-sm font-semibold">
              Join Free Today
            </Button>
          </Link>
        </div>
        <div className="mt-12 max-w-4xl mx-auto px-6">
          <img src={benefitLounge} alt="Lounge" className="w-full rounded-2xl object-cover h-56 shadow-lg" />
        </div>
      </section>

      {/* You Might Also Want to Check Out */}
      <section className="py-16 bg-background">
        <div className="max-w-7xl mx-auto px-6">
          <h2 className="font-display text-xl font-bold text-foreground mb-8 text-center">
            You Might Also Want to Check Out
          </h2>
          <div className="grid md:grid-cols-3 gap-6">
            {relatedLinks.map((item) => (
              <Link
                key={item.title}
                to={item.href}
                className="group rounded-2xl overflow-hidden bg-white shadow-sm border border-border hover:shadow-md transition-shadow"
              >
                <div className="h-44 overflow-hidden">
                  <img
                    src={item.image}
                    alt={item.title}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                  />
                </div>
                <div className="p-5">
                  <h3 className="font-display font-bold text-foreground mb-1 group-hover:text-primary transition-colors">
                    {item.title}
                  </h3>
                  <p className="text-muted-foreground text-sm leading-relaxed">{item.desc}</p>
                  <span className="inline-flex items-center gap-1 text-primary text-xs font-semibold mt-3 group-hover:gap-2 transition-all">
                    Learn more <ArrowRight className="h-3 w-3" />
                  </span>
                </div>
              </Link>
            ))}
          </div>

          {/* Quick links row */}
          <div className="mt-8 flex flex-wrap justify-center gap-3">
            {[
              { label: "Cash + Miles →", href: "/miles-calculator" },
              { label: "Membership Tiers →", href: "/tier-benefits" },
              { label: "Privilege Club Rules →", href: "/miles-validity" },
            ].map((link) => (
              <Link
                key={link.label}
                to={link.href}
                className="px-5 py-2.5 rounded-full border border-border bg-white text-sm font-medium text-foreground hover:border-primary hover:text-primary transition-colors"
              >
                {link.label}
              </Link>
            ))}
          </div>
        </div>
      </section>

      <Footer />
    </div>
  );
}
