import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { Button } from "@/components/ui/button";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { Link } from "react-router-dom";
import { ArrowRight, Star, Plane, Coffee, Luggage, Gift, Zap } from "lucide-react";
import heroBookingImg from "@/assets/booking-upgrade-premium.jpg";
import destDubai from "@/assets/dest-dubai.jpg";
import earnFlightsImg from "@/assets/earn-flights.jpg";
import earnHotelsImg from "@/assets/earn-hotels.jpg";

const packages = [
  {
    name: "Classic",
    tagline: "A good starter package to make your journey more rewarding.",
    price: "BDT 48,882",
    image: earnFlightsImg,
    accentColor: "border-t-4 border-gray-400",
    benefits: [
      { icon: Luggage, label: "Checked-in Baggage Allowance (KG)" },
      { icon: Coffee, label: "2x Airport Lounge Access" },
      { icon: Star, label: "Earn 10,000 bonus Miles with US-Bangla Holidays" },
      { icon: Zap, label: "Preferential Cash+Miles rates" },
      { icon: Gift, label: "20% Discount on Classic Rewards" },
      { icon: Plane, label: "20% Bonus SkyStar Miles" },
    ],
  },
  {
    name: "Advanced",
    tagline: "The ideal package for you to unwind when you travel.",
    price: "BDT 85,635",
    image: destDubai,
    accentColor: "border-t-4 border-accent",
    featured: true,
    benefits: [
      { icon: Luggage, label: "Checked-in Baggage Allowance (PC)" },
      { icon: Luggage, label: "Checked-in Baggage Allowance (KG)" },
      { icon: Coffee, label: "5x Airport Lounge Access" },
      { icon: Star, label: "Earn 10,000 bonus Miles with US-Bangla Holidays" },
      { icon: Gift, label: "20% Discount on Upgrade Rewards" },
      { icon: Zap, label: "Preferential Cash+Miles rates" },
      { icon: Gift, label: "20% Discount on Classic Rewards" },
      { icon: Plane, label: "20% Bonus SkyStar Miles" },
    ],
  },
  {
    name: "Premium",
    tagline: "The best package to help you achieve the next tier faster.",
    price: "BDT 122,588",
    image: earnHotelsImg,
    accentColor: "border-t-4 border-primary",
    benefits: [
      { icon: Luggage, label: "Checked-in Baggage Allowance (PC)" },
      { icon: Luggage, label: "Checked-in Baggage Allowance (KG)" },
      { icon: Zap, label: "20% Bonus Tier Miles" },
      { icon: Coffee, label: "10x Airport Lounge Access" },
      { icon: Star, label: "Earn 10,000 bonus Miles with US-Bangla Holidays" },
      { icon: Gift, label: "20% Discount on Upgrade Rewards" },
      { icon: Zap, label: "Preferential Cash+Miles rates" },
      { icon: Gift, label: "20% Discount on Classic Rewards" },
      { icon: Plane, label: "20% Bonus SkyStar Miles" },
    ],
  },
];

const faqs = [
  {
    q: "How will I know if my subscription has been activated?",
    a: "You will receive a confirmation email within 24 hours of subscribing. Your SkyStar+ benefits will be visible in your account dashboard.",
  },
  {
    q: "How long is a SkyStar+ subscription valid for?",
    a: "Your SkyStar+ subscription is valid for 12 months from the date of purchase. You can renew at any time before expiry to maintain uninterrupted benefits.",
  },
  {
    q: "Can I cancel my SkyStar+ subscription?",
    a: "Yes, you can cancel your subscription at any time. However, subscriptions are non-refundable once activated. Your benefits will remain active until the end of the current subscription period.",
  },
  {
    q: "Can I gift my SkyStar+ subscription to someone else?",
    a: "Yes! SkyStar+ subscriptions can be gifted to any SkyStar Privilege Club member. The recipient will receive a notification and can activate the gift at their convenience.",
  },
  {
    q: "Can I still use my SkyStar+ benefits if I didn't book my flight on the US-Bangla website?",
    a: "Some benefits are exclusive to bookings made on the US-Bangla Airlines website or app. Please check the terms and conditions for each benefit to understand eligibility.",
  },
];

const relatedLinks = [
  { label: "Cash+Miles", href: "/cash-miles" },
  { label: "Member Tiers & Benefits", href: "/tier-benefits" },
  { label: "SkyStar Programme Rules", href: "/about-privilege-club" },
];

export default function SkyStarBenefits() {
  return (
    <div className="min-h-screen flex flex-col bg-background">
      <Navbar />

      {/* Hero */}
      <div className="relative h-72 md:h-96 overflow-hidden">
        <img src={heroBookingImg} alt="Sky Star Club Benefits" className="w-full h-full object-cover object-center" />
        <div className="absolute inset-0 bg-white/60" />
        <div className="absolute inset-0 flex flex-col items-center justify-center text-center px-4">
          <p className="text-xs tracking-[0.3em] text-accent font-semibold uppercase mb-3">SKY STAR CLUB</p>
          <h1 className="text-4xl md:text-5xl font-display font-bold text-foreground mb-4 leading-tight">
            Elevate your experience with<br />SkyStar Club Benefits
          </h1>
          <p className="text-sm text-muted-foreground max-w-lg">
            Subscribe to SkyStar+ and unlock exclusive perks — from bonus Miles and lounge access to flight rewards and upgrade discounts, all tailored to your travel lifestyle.
          </p>
        </div>
      </div>

      <main className="flex-1">

        {/* Package cards */}
        <section className="max-w-5xl mx-auto px-4 py-12">
          <p className="text-xs tracking-[0.25em] text-muted-foreground text-center mb-2 uppercase font-semibold">Choose your package</p>
          <h2 className="text-3xl font-display font-bold text-foreground text-center mb-8">
            SkyStar+ Subscription Packages
          </h2>
          <div className="grid md:grid-cols-3 gap-6">
            {packages.map((pkg) => (
              <div
                key={pkg.name}
                className={`bg-card border border-border rounded-xl overflow-hidden shadow-sm flex flex-col ${pkg.featured ? "ring-2 ring-accent shadow-lg" : ""}`}
              >
                {pkg.featured && (
                  <div className="bg-accent text-accent-foreground text-center text-xs font-bold py-1.5 tracking-widest uppercase">
                    Most Popular
                  </div>
                )}
                {/* Header */}
                <div className={`px-5 pt-5 pb-3 ${pkg.accentColor}`}>
                  <h3 className="text-lg font-display font-bold text-foreground text-center">{pkg.name}</h3>
                  <p className="text-xs text-muted-foreground text-center mt-1">{pkg.tagline}</p>
                </div>

                {/* Price */}
                <div className="px-5 py-4 text-center border-b border-border">
                  <p className="text-2xl font-display font-bold text-foreground">{pkg.price}</p>
                  <p className="text-xs text-muted-foreground">per year</p>
                </div>

                {/* Image */}
                <div className="h-36 overflow-hidden">
                  <img src={pkg.image} alt={pkg.name} className="w-full h-full object-cover" />
                </div>

                {/* CTA */}
                <div className="px-5 py-4 border-b border-border">
                  <Link to="/join">
                    <Button className="w-full font-bold text-sm rounded-full bg-primary hover:bg-primary/90 text-primary-foreground">
                      Select package
                    </Button>
                  </Link>
                </div>

                {/* Benefits */}
                <div className="flex-1 px-2">
                  <Accordion type="multiple" className="w-full">
                    {pkg.benefits.map((benefit, i) => (
                      <AccordionItem key={i} value={`${pkg.name}-${i}`} className="border-b border-border/60">
                        <AccordionTrigger className="text-xs font-medium text-foreground py-3 px-3 hover:no-underline text-left">
                          <span className="flex items-center gap-2">
                            <benefit.icon className="h-3.5 w-3.5 text-accent shrink-0" />
                            {benefit.label}
                          </span>
                        </AccordionTrigger>
                        <AccordionContent className="text-xs text-muted-foreground px-3 pb-3">
                          Enjoy {benefit.label.toLowerCase()} as part of your {pkg.name} SkyStar+ subscription. This benefit applies to all eligible bookings made via US-Bangla Airlines.
                        </AccordionContent>
                      </AccordionItem>
                    ))}
                  </Accordion>
                </div>

                {/* Footer link */}
                <div className="px-5 py-3">
                  <a href="#" className="text-xs text-primary hover:underline">Terms and conditions apply</a>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* FAQ */}
        <section className="max-w-4xl mx-auto px-4 pb-14">
          <p className="text-xs tracking-[0.25em] text-muted-foreground text-center mb-2 uppercase font-semibold">Frequently asked questions</p>
          <h2 className="text-3xl font-display font-bold text-foreground text-center mb-8">
            Learn more about SkyStar Club Benefits
          </h2>
          <Accordion type="single" collapsible className="border border-border rounded-xl overflow-hidden divide-y divide-border">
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
            If you still have questions about SkyStar+, visit the{" "}
            <a href="#" className="text-primary hover:underline">SkyStar FAQs page</a>
            {" "}or{" "}
            <a href="#" className="text-primary hover:underline">read all FAQs</a>.
          </p>
        </section>

        {/* You might also want to check out */}
        <section className="max-w-4xl mx-auto px-4 pb-14">
          <h2 className="text-2xl font-display font-bold text-foreground text-center mb-8">
            You might also want to check out
          </h2>
          <div className="grid md:grid-cols-3 gap-5">
            <div className="border border-border rounded-xl overflow-hidden hover:shadow-md transition-shadow group">
              <div className="h-40 overflow-hidden">
                <img src={earnFlightsImg} alt="Member Tiers" className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" />
              </div>
              <div className="p-4">
                <Link to="/tier-benefits" className="font-semibold text-sm text-foreground hover:text-primary flex items-center gap-1">
                  Member Tiers & Benefits <ArrowRight className="h-3.5 w-3.5" />
                </Link>
                <p className="text-xs text-muted-foreground mt-1">
                  Explore Silver, Gold, Platinum and Titanium tier privileges.
                </p>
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
                <p className="text-xs text-muted-foreground mt-1">
                  Use your Miles on flights, upgrades, hotel stays, experiences and more.
                </p>
              </div>
            </div>

            <div className="border border-border rounded-xl overflow-hidden">
              <div className="p-5 flex flex-col gap-3 h-full justify-center">
                {relatedLinks.map((link) => (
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
