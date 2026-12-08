import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { DashboardHeader } from "@/components/DashboardHeader";

import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useState } from "react";
import destBeach from "@/assets/dest-beach.jpg";
import destBangkok from "@/assets/dest-bangkok.jpg";
import destSingapore from "@/assets/dest-singapore.jpg";
import destKL from "@/assets/dest-kualalumpur.jpg";
import destDubai from "@/assets/dest-dubai.jpg";
import destCoxsBazar from "@/assets/dest-coxsbazar.jpg";
import earnFlightsImg from "@/assets/earn-flights.jpg";
import earnHotelsImg from "@/assets/earn-hotels.jpg";
import benefitTravel from "@/assets/benefit-travel.jpg";
import benefitFamily from "@/assets/benefit-family.jpg";
import benefitRewards from "@/assets/benefit-rewards.jpg";
import benefitMiles from "@/assets/benefit-miles.jpg";
import benefitPartners from "@/assets/benefit-partners.jpg";
import benefitLounge from "@/assets/benefit-lounge.jpg";
import benefitFoodie from "@/assets/benefit-foodie.jpg";
import benefitCartup from "@/assets/benefit-cartup.jpg";
import benefitCard from "@/assets/benefit-card.jpg";
import benefitPriority from "@/assets/benefit-priority.jpg";

const categories = ["All", "Earn bonus deals", "Most redeemed", "Exclusive Discounts", "Airlines", "Lifestyles", "Hotels", "Banks & Finance"];

const offers = [
  // Partner brand cards — shown first
  { title: "Earn Miles with Foodie", desc: "Dine at your favourite restaurants and earn SkyStar Miles with every meal using Foodie.", category: "Lifestyles", image: benefitFoodie, expiry: "Expires on 30 Jun 2026", partner: "Foodie" },
  { title: "Shop & earn Miles on Cartup", desc: "Add to cart and earn Miles on every purchase at Cartup partner stores.", category: "Lifestyles", image: benefitCartup, expiry: "Expires on 15 Jul 2026", partner: "Cartup" },
  { title: "TripLover exclusive Miles offer", desc: "Book curated travel experiences with TripLover and collect bonus SkyStar Miles.", category: "Earn bonus deals", image: benefitRewards, expiry: "Expires on 01 Sep 2026", partner: "TripLover" },
  { title: "TravelChamp partner rewards", desc: "Earn double Miles on every hotel and activity booking through TravelChamp.", category: "Hotels", image: earnHotelsImg, expiry: "Expires on 31 Aug 2026", partner: "TravelChamp" },
  { title: "Carrybee baggage Miles deal", desc: "Book extra baggage with Carrybee and earn bonus SkyStar Miles on every booking.", category: "Exclusive Discounts", image: benefitPriority, expiry: "Expires on 20 Jul 2026", partner: "Carrybee" },
  { title: "Vibrant lifestyle rewards", desc: "Live vibrant — earn SkyStar Miles on wellness, fashion and lifestyle with Vibrant.", category: "Lifestyles", image: benefitCard, expiry: "", partner: "Vibrant" },
  // General offers
  { title: "Fly to or from Hangzhou", desc: "Fly to Flights using your SkyStar Miles and enjoy.", category: "Airlines", image: destSingapore, expiry: "Expires on 21 Aug 2026" },
  { title: "Earn bonus Miles online", desc: "Book at any of our partners for flights, hotels and more.", category: "Earn bonus deals", image: earnFlightsImg, expiry: "Expires on 14 Sep 2026" },
  { title: "Turn your Miles into points", desc: "Convert your miles to loyalty points with retail partners.", category: "Most redeemed", image: destBeach, expiry: "" },
  { title: "My SkyStar Pass", desc: "Use your SkyStar boarding pass after your flight. Valid at every US-Bangla.", category: "Lifestyles", image: benefitTravel, expiry: "" },
  { title: "Fly to or from Damascus", desc: "Book your flight and earn to fly to more destinations.", category: "Airlines", image: destDubai, expiry: "Expires on 16 Aug 2026" },
  { title: "Earn double SkyStar Miles", desc: "Fly to Kunming to and from Hong Kong.", category: "Earn bonus deals", image: earnHotelsImg, expiry: "Expires on 21 Aug 2026" },
  { title: "Special fares and extras for students", desc: "Book your travels with US-Bangla and enjoy benefits.", category: "Exclusive Discounts", image: destBangkok, expiry: "Expires on 21 Mar 2026" },
  { title: "Earn more Miles with Visa", desc: "Get bonus miles on partner purchases.", category: "Banks & Finance", image: benefitPartners, expiry: "Expires on 21 Mar 2026" },
  { title: "Earn and spend Miles on SkyStar x WoolOak", desc: "Shop the collection that's fun to shop at resorts.", category: "Lifestyles", image: benefitRewards, expiry: "Expires on 02 Sep 2026" },
  { title: "Keep the benefits coming", desc: "Enhance your experience with SkyStar+.", category: "Most redeemed", image: benefitFamily, expiry: "" },
  { title: "Fly across Europe using Miles", desc: "Make the most of your Miles with our partner airlines.", category: "Airlines", image: destKL, expiry: "" },
  { title: "A thousand ways to earn Miles", desc: "Shop across a wide network of partners worldwide.", category: "Earn bonus deals", image: benefitMiles, expiry: "" },
  { title: "Enjoy rewards faster, together", desc: "Pool your Miles in a My Family account.", category: "Lifestyles", image: benefitLounge, expiry: "" },
  { title: "Make the most of your Miles", desc: "Use your miles on SkyStar flights and upgrades and more.", category: "Most redeemed", image: destCoxsBazar, expiry: "" },
  { title: "Your Miles go further with upgrade offers", desc: "Treat yourself to an upgrade using your miles.", category: "Exclusive Discounts", image: benefitTravel, expiry: "" },
];

export default function RewardsVouchers() {
  const [activeCategory, setActiveCategory] = useState("All");

  const filtered = activeCategory === "All" ? offers : offers.filter(o => o.category === activeCategory);

  return (
    <div className="min-h-screen flex flex-col bg-background">
      <Navbar />
      <DashboardHeader />

      {/* Hero banner */}
      <div className="relative h-48 md:h-64 overflow-hidden">
        <img src={destBeach} alt="Special offers" className="w-full h-full object-cover" />
        <div className="absolute inset-0 bg-gradient-to-t from-black/60 to-transparent" />
        <div className="absolute inset-0 flex items-center justify-center text-center">
          <div>
            <h1 className="text-3xl md:text-4xl font-display font-bold text-white mb-2">SkyStar special offers</h1>
            <p className="text-sm text-white/80 max-w-lg mx-auto">
              More destinations, more SkyStar Miles. From exclusive rewards, exciting offers await. Log into your SkyStar account to claim offers tailored just for you.
            </p>
          </div>
        </div>
      </div>

      {/* Category filters */}
      <div className="border-b border-border bg-background">
        <div className="max-w-6xl mx-auto px-4 py-4 overflow-x-auto">
          <div className="flex gap-2 min-w-max">
            {categories.map((cat) => (
              <Badge
                key={cat}
                variant={activeCategory === cat ? "default" : "outline"}
                className={`cursor-pointer whitespace-nowrap ${activeCategory === cat ? "bg-accent text-accent-foreground" : ""}`}
                onClick={() => setActiveCategory(cat)}
              >
                {cat}
              </Badge>
            ))}
          </div>
        </div>
      </div>

      <main className="flex-1 max-w-6xl mx-auto px-4 py-10 w-full">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {filtered.map((offer, i) => (
            <Card key={i} className="border-border/50 overflow-hidden hover:shadow-xl transition-shadow group">
              <div className="h-44 overflow-hidden relative">
                <img src={offer.image} alt={offer.title} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" />
                <div className="absolute top-2 left-2 flex gap-1.5">
                  <Badge variant="secondary" className="text-[10px] bg-background/80 backdrop-blur-sm">{offer.category}</Badge>
                  {offer.partner && (
                    <Badge className="text-[10px] bg-accent text-accent-foreground font-bold backdrop-blur-sm">{offer.partner}</Badge>
                  )}
                </div>
              </div>
              <CardContent className="p-4">
                <h3 className="font-display font-bold text-sm text-foreground mb-1 line-clamp-2">{offer.title}</h3>
                <p className="text-xs text-muted-foreground mb-3 line-clamp-2">{offer.desc}</p>
                <div className="flex items-center justify-between">
                  <a href="#" className="text-xs text-sapphire-light font-medium hover:underline">Learn more about this offer</a>
                </div>
                {offer.expiry && (
                  <p className="text-[10px] text-muted-foreground mt-2">{offer.expiry}</p>
                )}
              </CardContent>
            </Card>
          ))}
        </div>
      </main>

      <Footer />
    </div>
  );
}
