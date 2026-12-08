import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { ArrowRight, Plane, Gift, CreditCard, MapPin, Star, ShoppingBag, Heart } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router-dom";
import heroSpend from "@/assets/hero-spend-miles.jpg";
import destBeach from "@/assets/dest-beach.jpg";
import destBangkok from "@/assets/dest-bangkok.jpg";
import destSingapore from "@/assets/dest-singapore.jpg";
import destKL from "@/assets/dest-kualalumpur.jpg";
import destDubai from "@/assets/dest-dubai.jpg";
import destCoxsBazar from "@/assets/dest-coxsbazar.jpg";
import earnFlightsImg from "@/assets/earn-flights.jpg";
import earnHotelsImg from "@/assets/earn-hotels.jpg";
import benefitTravel from "@/assets/benefit-travel.jpg";
import benefitLounge from "@/assets/benefit-lounge.jpg";

const destinations = [
  { name: "Cox's Bazar", miles: "10,000", image: destCoxsBazar },
  { name: "Bangkok", miles: "25,000", image: destBangkok },
  { name: "Singapore", miles: "40,000", image: destSingapore },
  { name: "Kuala Lumpur", miles: "40,000", image: destKL },
  { name: "Dubai", miles: "50,000", image: destDubai },
  { name: "Maldives", miles: "30,000", image: destBeach },
];

const enjoyCards = [
  { title: "Award flights around the world", desc: "Book award flights with us or our partner carriers to 150+ destinations and enjoy more.", image: earnFlightsImg, cta: "Book an award flight" },
  { title: "Award flight finder", desc: "Fire your search engine? Take our award flight finder for destinations.", image: earnHotelsImg, cta: "Check availability" },
];

const accessCards = [
  { title: "Transfer Miles", desc: "Transfer Miles to precious loved ones. It's easy to share so they can enjoy unforgettable experiences around the world.", image: destBangkok, cta: "Transfer now" },
  { title: "Spend your Miles at Duty Free", desc: "Visit us next at the airport lounge to collect on our duty free offers. Using up to 50% on orders over a minimum qualifying amount.", image: destDubai, cta: "Discover more" },
];

const exploreCards = [
  { title: "Upgrade your journey", image: benefitTravel },
  { title: "Choose your favourite seat", image: destSingapore },
  { title: "Purchase extra baggage", image: benefitLounge },
];

export default function HowToUse() {
  return (
    <div className="min-h-screen flex flex-col bg-background">
      <Navbar />

      {/* Hero */}
      <div className="relative h-64 md:h-80 overflow-hidden">
        <img src={heroSpend} alt="Spend your Miles" className="w-full h-full object-cover" />
        <div className="absolute inset-0 bg-gradient-to-r from-primary/70 to-transparent" />
        <div className="absolute inset-0 flex items-center">
          <div className="max-w-5xl mx-auto px-4 w-full">
            <p className="text-xs tracking-widest text-primary-foreground/70 mb-1">SKYSTAR PRIVILEGE CLUB</p>
            <h1 className="text-3xl md:text-4xl font-display font-bold text-primary-foreground">Spend your Miles</h1>
          </div>
        </div>
      </div>

      <main className="flex-1 max-w-5xl mx-auto px-4 py-10 w-full">
        {/* Intro */}
        <div className="mb-12">
          <h2 className="text-2xl font-display font-bold text-foreground mb-3">Rewards you never imagined, memories you won't forget</h2>
          <p className="text-sm text-muted-foreground leading-relaxed mb-2">
            Yes, that's the power of your miles. So find out how you enjoy the rewards of your hard-earned SkyStar Privilege Club miles.
          </p>
          <p className="text-sm text-muted-foreground leading-relaxed">
            Use Miles on award flights on US-Bangla Airlines and our partner airlines, and upgrade or shop and dine at duty free. You can pay for your journeys or upgrade with Cash + Miles to stretch your rewards further.
          </p>
        </div>

        {/* Enjoy award flights */}
        <section className="mb-12">
          <h2 className="text-2xl font-display font-bold text-foreground mb-6">Enjoy award flights</h2>
          <p className="text-sm text-muted-foreground mb-6">Spend Miles to travel yourself on the world's most desirable routes on unforgettable journeys.</p>
          <div className="grid md:grid-cols-2 gap-6">
            {enjoyCards.map((card) => (
              <Card key={card.title} className="border-border/50 overflow-hidden hover:shadow-xl transition-shadow group">
                <div className="h-48 overflow-hidden">
                  <img src={card.image} alt={card.title} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" />
                </div>
                <CardContent className="p-5">
                  <h3 className="font-display font-bold text-foreground mb-1">{card.title}</h3>
                  <p className="text-xs text-muted-foreground mb-3">{card.desc}</p>
                  <a href="#" className="text-xs text-sapphire-light font-medium hover:underline flex items-center gap-1">
                    {card.cta} <ArrowRight className="h-3 w-3" />
                  </a>
                </CardContent>
              </Card>
            ))}
          </div>
        </section>

        {/* Access more rewards */}
        <section className="mb-12">
          <h2 className="text-2xl font-display font-bold text-foreground mb-6">Access more rewards</h2>
          <div className="grid md:grid-cols-2 gap-6">
            {accessCards.map((card) => (
              <Card key={card.title} className="border-border/50 overflow-hidden hover:shadow-xl transition-shadow group">
                <div className="h-48 overflow-hidden">
                  <img src={card.image} alt={card.title} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" />
                </div>
                <CardContent className="p-5">
                  <h3 className="font-display font-bold text-foreground mb-1">{card.title}</h3>
                  <p className="text-xs text-muted-foreground mb-3">{card.desc}</p>
                  <a href="#" className="text-xs text-sapphire-light font-medium hover:underline flex items-center gap-1">
                    {card.cta} <ArrowRight className="h-3 w-3" />
                  </a>
                </CardContent>
              </Card>
            ))}
          </div>
        </section>

        {/* Explore the world CTA */}
        <div className="relative rounded-xl overflow-hidden mb-12 h-52">
          <img src={destBeach} alt="Explore" className="w-full h-full object-cover" />
          <div className="absolute inset-0 bg-gradient-to-r from-primary/80 to-transparent" />
          <div className="absolute inset-0 flex items-center">
            <div className="px-8 max-w-md">
              <h3 className="text-2xl font-display font-bold text-primary-foreground mb-2">Explore the world with SkyStar Vacations</h3>
              <p className="text-xs text-primary-foreground/80 mb-4">Seamless travel packages with flights, hotels, activities & exclusive partner offers tailored for you.</p>
              <Button className="bg-accent text-accent-foreground hover:bg-gold-light font-semibold text-xs">Plan my trip</Button>
            </div>
          </div>
        </div>

        {/* Make the most of Cash + Miles */}
        <section className="mb-12">
          <h2 className="text-2xl font-display font-bold text-foreground mb-3">Make the most of Cash + Miles</h2>
          <p className="text-sm text-muted-foreground mb-6">Stretch it to incredible savings and more flexibility while collecting your miles.</p>
        </section>

        {/* Explore endless possibilities */}
        <section className="mb-12">
          <h2 className="text-2xl font-display font-bold text-foreground mb-6">Explore endless possibilities</h2>
          <div className="grid md:grid-cols-3 gap-6">
            {exploreCards.map((card) => (
              <div key={card.title} className="relative rounded-lg overflow-hidden group cursor-pointer h-52">
                <img src={card.image} alt={card.title} className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-500" />
                <div className="absolute inset-0 bg-gradient-to-t from-black/70 to-transparent" />
                <div className="absolute bottom-0 left-0 right-0 p-4">
                  <p className="text-sm font-semibold text-primary-foreground">{card.title}</p>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Plan your next vacation */}
        <div className="flex flex-col md:flex-row gap-6 items-center mb-12 bg-muted/50 rounded-xl overflow-hidden">
          <div className="flex-1 h-56">
            <img src={destKL} alt="Plan your vacation" className="w-full h-full object-cover" />
          </div>
          <div className="flex-1 p-6">
            <h3 className="text-xl font-display font-bold text-foreground mb-2">Plan your next vacation</h3>
            <p className="text-sm text-muted-foreground mb-4">
              Pay for a variety of packages by SkyStar Holidays. Choose from Flight + Hotel packages, touring holidays and more.
            </p>
            <Button className="bg-accent text-accent-foreground hover:bg-gold-light font-semibold text-xs">Discover more</Button>
          </div>
        </div>

        {/* Need more Miles */}
        <div className="relative rounded-xl overflow-hidden mb-12 h-48 bg-primary">
          <div className="absolute inset-0 opacity-20">
            <img src={earnFlightsImg} alt="" className="w-full h-full object-cover" />
          </div>
          <div className="relative z-10 flex items-center h-full px-8">
            <div>
              <h3 className="text-xl font-display font-bold text-primary-foreground mb-1">Need more Miles?</h3>
              <h3 className="text-xl font-display font-bold text-primary-foreground mb-3">Link your accounts</h3>
              <p className="text-xs text-primary-foreground/80 mb-4">Spend Miles from your combined balance across your Privilege Club accounts.</p>
              <div className="flex gap-3">
                <Button className="bg-accent text-accent-foreground hover:bg-gold-light font-semibold text-xs">Link my accounts</Button>
                <Button variant="outline" className="bg-transparent border-primary-foreground/30 text-primary-foreground hover:bg-primary-foreground/10 text-xs">More about Miles</Button>
              </div>
            </div>
          </div>
        </div>

        {/* Not a member CTA */}
        <section className="mb-12">
          <h2 className="text-2xl font-display font-bold text-foreground mb-6">Not a SkyStar Privilege Club member yet?</h2>
          <div className="grid md:grid-cols-2 gap-6">
            <Card className="border-border/50 overflow-hidden hover:shadow-xl transition-shadow group">
              <div className="h-48 overflow-hidden">
                <img src={destCoxsBazar} alt="Join" className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" />
              </div>
              <CardContent className="p-5">
                <h3 className="font-display font-bold text-foreground mb-1">Unlock a world of possibilities</h3>
                <p className="text-xs text-muted-foreground mb-3">Privilege Club is bringing you more ways to collect and spend Miles than ever before. Become a member to discover rewards today.</p>
                <Link to="/join" className="text-xs text-sapphire-light font-medium hover:underline flex items-center gap-1">
                  Join Privilege Club <ArrowRight className="h-3 w-3" />
                </Link>
              </CardContent>
            </Card>
            <Card className="border-border/50 overflow-hidden hover:shadow-xl transition-shadow group">
              <div className="h-48 overflow-hidden">
                <img src={destSingapore} alt="Elevate" className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" />
              </div>
              <CardContent className="p-5">
                <h3 className="font-display font-bold text-foreground mb-1">Elevate your experiences with us</h3>
                <p className="text-xs text-muted-foreground mb-3">Earn Miles and use them towards shopping and dining at duty free. Enjoy award flights, upgrades, extra baggage, and more.</p>
                <a href="#" className="text-xs text-sapphire-light font-medium hover:underline flex items-center gap-1">
                  More about Privilege Club <ArrowRight className="h-3 w-3" />
                </a>
              </CardContent>
            </Card>
          </div>
        </section>

        {/* Terms */}
        <Accordion type="single" collapsible>
          <AccordionItem value="terms">
            <AccordionTrigger className="text-sm">Terms and conditions</AccordionTrigger>
            <AccordionContent className="text-sm text-muted-foreground">
              All redemptions are subject to availability and SkyStar Privilege Club terms and conditions. Miles required may vary based on route, cabin, and season. Additional taxes and fees may apply to award flights.
            </AccordionContent>
          </AccordionItem>
        </Accordion>
      </main>

      <Footer />
    </div>
  );
}
