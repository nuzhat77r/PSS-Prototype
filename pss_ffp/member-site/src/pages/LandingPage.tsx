import LandingFooter from "@/components/landing/LandingFooter";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Link } from "react-router-dom";
import { Star, Award, ArrowRight } from "lucide-react";

import cardSilver from "@/assets/card-silver.png";
import cardGold from "@/assets/card-gold.png";
import cardPlatinum from "@/assets/card-platinum.png";
import cardTitanium from "@/assets/card-titanium.png";

import benefitMiles from "@/assets/benefit-miles.jpg";
import benefitRewards from "@/assets/benefit-rewards.jpg";
import benefitFamily from "@/assets/benefit-family.jpg";
import benefitPriority from "@/assets/benefit-priority.jpg";
import benefitPartners from "@/assets/benefit-partners.jpg";
import benefitCard from "@/assets/benefit-card.jpg";
import benefitCartup from "@/assets/benefit-cartup.jpg";
import benefitFoodie from "@/assets/benefit-foodie.jpg";
import benefitTravel from "@/assets/benefit-travel.jpg";

import AirlineHero from "@/components/landing/AirlineHero";
import { AppPromo, ChatWidget, Club, Newsletter, Offers, Services, StopoverPromo } from "@/components/landing/HomeSections";

export const tierData = [
  {
    name: "Silver",
    miles: "25,000",
    cardImage: cardSilver,
    gradient: "from-gray-300 via-gray-200 to-gray-400",
    borderColor: "border-gray-300",
    benefits: ["Extra 25% bonus miles", "Priority check-in", "Lounge access on long haul", "Extra baggage 10kg"],
  },
  {
    name: "Gold",
    miles: "50,000",
    cardImage: cardGold,
    gradient: "from-yellow-400 via-yellow-300 to-amber-500",
    borderColor: "border-accent",
    highlighted: true,
    benefits: ["Extra 50% bonus miles", "Lounge access worldwide", "Priority boarding", "Extra baggage 20kg", "Upgrade vouchers"],
  },
  {
    name: "Platinum",
    miles: "100,000",
    cardImage: cardPlatinum,
    gradient: "from-gray-100 via-white to-gray-300",
    borderColor: "border-gray-200",
    benefits: ["Extra 100% bonus miles", "First class lounge access", "Guaranteed seats", "Extra baggage 30kg", "Companion upgrade"],
  },
  {
    name: "Titanium",
    miles: "200,000",
    cardImage: cardTitanium,
    gradient: "from-gray-700 via-gray-600 to-gray-900",
    borderColor: "border-gray-600",
    benefits: ["Extra 150% bonus miles", "Personal concierge", "Unlimited lounge + guest", "Extra baggage 40kg", "Free companion ticket", "Meet & greet service"],
  },
];

export const benefitsData = [
  { title: "Earn Miles Every Flight", desc: "Collect SkyStar Miles every time you fly with US-Bangla Airlines or our partner airlines.", image: benefitMiles },
  { title: "Reward Flights", desc: "Redeem your miles for free flights, upgrades, and exclusive travel experiences.", image: benefitRewards },
  { title: "Family Pooling", desc: "Pool miles with up to 8 family members and reach rewards faster together.", image: benefitFamily },
  { title: "Priority Services", desc: "Enjoy priority check-in, boarding, and baggage handling at all airports.", image: benefitPriority },
  { title: "Partner Network", desc: "Earn and spend miles with our global network of airline and lifestyle partners.", image: benefitPartners },
  { title: "Co-branded Card", desc: "Apply for the SkyStar credit card and earn miles on everyday purchases.", image: benefitCard },
  { title: "Cartup", desc: "Shop from our exclusive marketplace and earn bonus miles on every purchase.", image: benefitCartup },
  { title: "Foodie", desc: "Dine at partner restaurants and earn miles while enjoying premium cuisine.", image: benefitFoodie },
  { title: "Travel Champ", desc: "Unlock exclusive travel achievements and earn bonus miles for milestones.", image: benefitTravel },
];

export default function LandingPage() {
  return (
    <div className="min-h-screen flex flex-col bg-white font-brand">
      {/* Section order follows the home page mockup. */}
      <AirlineHero />
      <Services />
      <Offers />
      <StopoverPromo />
      <Club />
      <Newsletter />
      <AppPromo />
      <LandingFooter />
      <ChatWidget />
    </div>
  );
}
