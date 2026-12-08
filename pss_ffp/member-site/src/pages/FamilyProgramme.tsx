import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { Link } from "react-router-dom";
import { Users, Gift, Plane, Heart, Star, ChevronRight } from "lucide-react";
import heroFamilyImg from "@/assets/hero-family.jpg";
import benefitFamily from "@/assets/benefit-family.jpg";
import destBeach from "@/assets/dest-beach.jpg";
import destBangkok from "@/assets/dest-bangkok.jpg";
import highlightEarn from "@/assets/highlight-earn.jpg";
import highlightExperiences from "@/assets/highlight-experiences.jpg";
import highlightCard from "@/assets/highlight-card.jpg";

const steps = [
  { num: "1", title: "Create", desc: "Give your Family Programme account a name and choose the percentage of Miles you'd like to contribute.", image: destBeach },
  { num: "2", title: "Add Members", desc: "Invite up to seven additional family members to join, including children from age 2.", image: destBangkok },
  { num: "3", title: "Combine SkyStar Miles", desc: "Choose to pool all or some of the Miles you earn. Any Miles you don't contribute stay in your own account.", image: benefitFamily },
];

const benefits = [
  { icon: Gift, title: "Combine Your Miles", desc: "Pool all the SkyStar Miles you earn on flights and with our partners — reach your rewards faster, together." },
  { icon: Plane, title: "Enjoy Faster Bookings", desc: "Save your family's details and enjoy a smoother, quicker booking experience every time." },
  { icon: Heart, title: "Spend More Time Together", desc: "Use the Miles in your Family account on flights, upgrades, and experiences for the whole family." },
  { icon: Users, title: "Up to 8 Members", desc: "Add a partner, children, parents, and siblings — up to 8 members in one shared family pool." },
];

const faqs = [
  { q: "Who can create a Family Programme account?", a: "Any SkyStar Privilege Club member aged 18 or above can create and manage a Family Programme account." },
  { q: "Can I contribute all my Miles to the Family Programme?", a: "Yes. You can choose to contribute anywhere from 0% to 100% of the Miles you earn to the family pool. Any Miles you don't contribute remain in your personal account." },
  { q: "What happens to my existing Miles when I join?", a: "Your existing Miles stay in your personal account. Only Miles earned after joining the programme are eligible for pooling." },
  { q: "Who can I invite to join the Family Programme?", a: "You can invite up to 7 additional members — including your spouse, children (aged 2–17), parents, and siblings." },
  { q: "How can we spend the pooled Miles?", a: "The family head can authorise spending for any member on flights, upgrades, hotel stays, and partner rewards." },
  { q: "Can children earn Miles too?", a: "Yes. Children aged 2–17 can earn SkyStar Miles on eligible flights and partner purchases, which can be pooled into the family account." },
];

const relatedLinks = [
  { title: "Earning Miles", desc: "Discover all the ways every family member can earn.", href: "/how-to-earn", image: highlightEarn },
  { title: "Spending Miles", desc: "Flights, upgrades, hotels and more — for the whole family.", href: "/how-to-use", image: highlightExperiences },
  { title: "Membership Tiers", desc: "See the exclusive tier benefits available to every member.", href: "/tier-benefits", image: highlightCard },
];

export default function FamilyProgramme() {
  return (
    <div className="min-h-screen flex flex-col bg-background">
      <Navbar />

      {/* Hero */}
      <section className="relative min-h-[420px] flex items-center overflow-hidden">
        <div
          className="absolute inset-0 bg-cover bg-center"
          style={{ backgroundImage: `url(${heroFamilyImg})` }}
        />
        <div className="absolute inset-0 bg-gradient-to-r from-[hsl(var(--sapphire-dark)/0.88)] via-[hsl(var(--sapphire)/0.70)] to-transparent" />
        <div className="relative max-w-7xl mx-auto px-6 py-20 text-white">
          <p className="text-accent text-sm font-semibold tracking-widest uppercase mb-3">
            SkyStar Privilege Club
          </p>
          <h1 className="font-display text-4xl md:text-5xl font-bold mb-4 leading-tight max-w-lg">
            Family Programme
          </h1>
          <p className="text-white/80 text-lg max-w-md mb-3 leading-relaxed">
            Reach rewards together, faster.
          </p>
          <p className="text-white/70 text-sm max-w-md mb-8 leading-relaxed">
            Pool SkyStar Miles with up to 8 family members and unlock flights, upgrades, and experiences you'll all enjoy.
          </p>
          <div className="flex flex-wrap gap-4">
            <Link to="/join">
              <Button className="bg-accent text-accent-foreground hover:bg-accent/90 font-bold px-8 py-3 text-sm">
                Create a Family Account
              </Button>
            </Link>
            <Link to="/login">
              <Button variant="outline" className="border-white text-white hover:bg-white/15 bg-transparent px-8 py-3 text-sm">
                Log In
              </Button>
            </Link>
          </div>
          <div className="mt-10 flex flex-wrap gap-6">
            {["Pool Miles with family", "Up to 8 members", "Kids earn Miles too"].map((b) => (
              <div key={b} className="flex items-center gap-2 text-sm text-white/90">
                <Star className="h-4 w-4 text-accent fill-accent flex-shrink-0" />
                {b}
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Benefits cards */}
      <section className="py-14 bg-white">
        <div className="max-w-5xl mx-auto px-6 text-center">
          <h2 className="font-display text-2xl md:text-3xl font-bold text-foreground mb-2">Why Join the Family Programme?</h2>
          <p className="text-muted-foreground text-sm mb-10">Sharing rewards is always more rewarding.</p>
          <div className="grid sm:grid-cols-2 md:grid-cols-4 gap-5">
            {benefits.map((b) => (
              <Card key={b.title} className="border-border/50 hover:shadow-md transition-shadow">
                <CardContent className="p-6 text-center">
                  <div className="w-12 h-12 rounded-full bg-primary/10 flex items-center justify-center mx-auto mb-3">
                    <b.icon className="h-6 w-6 text-primary" />
                  </div>
                  <h3 className="font-semibold text-sm text-foreground mb-2">{b.title}</h3>
                  <p className="text-xs text-muted-foreground leading-relaxed">{b.desc}</p>
                </CardContent>
              </Card>
            ))}
          </div>
          <div className="mt-8">
            <Link to="/join">
              <Button className="bg-accent text-accent-foreground hover:bg-accent/90 font-semibold px-8">
                Create a Family Account
              </Button>
            </Link>
          </div>
        </div>
      </section>

      {/* How to contribute miles — image panel */}
      <section className="relative">
        <img src={heroFamilyImg} alt="Family on beach" className="w-full h-72 md:h-96 object-cover" />
        <div className="absolute inset-0 bg-gradient-to-l from-background/95 to-transparent" />
        <div className="absolute right-0 top-0 bottom-0 flex items-center max-w-sm md:max-w-md w-full">
          <div className="p-6 md:p-10">
            <p className="text-xs tracking-widest text-muted-foreground mb-1 uppercase">Family Programme</p>
            <h2 className="text-xl font-display font-bold text-foreground mb-3">How Do I Contribute Miles?</h2>
            <div className="w-12 h-0.5 bg-accent mb-4" />
            <p className="text-sm text-muted-foreground leading-relaxed mb-3">
              Every time you fly with US-Bangla Airlines or earn Miles with our hotel, car rental, retail, banking, and lifestyle partners, you can automatically pool Miles into your Family account.
            </p>
            <p className="text-sm text-muted-foreground leading-relaxed">
              You can contribute anywhere from 0% to 100% of the Miles you earn. Any Miles you don't contribute remain safely in your personal account.
            </p>
          </div>
        </div>
      </section>

      {/* How to join — steps */}
      <section className="py-16 bg-background">
        <div className="max-w-4xl mx-auto px-6 text-center">
          <h2 className="font-display text-2xl font-bold text-foreground mb-2">How to Join</h2>
          <p className="text-sm text-muted-foreground mb-8 max-w-xl mx-auto">
            Getting started takes just a few minutes. Create your account, invite your family, and start pooling Miles right away.
          </p>
          <Link to="/join">
            <Button className="bg-accent text-accent-foreground hover:bg-accent/90 font-semibold mb-10">
              Create a Family Account
            </Button>
          </Link>
          <div className="grid md:grid-cols-3 gap-6">
            {steps.map((step) => (
              <div key={step.num} className="text-center">
                <div className="w-9 h-9 rounded-full bg-accent text-accent-foreground flex items-center justify-center mx-auto mb-3 text-sm font-bold shadow">
                  {step.num}
                </div>
                <div className="h-40 overflow-hidden rounded-xl mb-3 shadow-sm">
                  <img src={step.image} alt={step.title} className="w-full h-full object-cover" />
                </div>
                <h3 className="font-semibold text-primary text-sm mb-1">{step.title}</h3>
                <p className="text-xs text-muted-foreground leading-relaxed">{step.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Children section */}
      <section className="py-10 bg-white">
        <div className="max-w-4xl mx-auto px-6">
          <h2 className="font-display text-2xl font-bold text-foreground text-center mb-2">Your Children</h2>
          <p className="text-xs text-muted-foreground text-center mb-6">Register kids and let them earn Miles on every flight.</p>
          <Card className="border-border/50 shadow-sm">
            <CardContent className="p-6 flex flex-col md:flex-row items-center gap-5">
              <div className="w-14 h-14 rounded-full bg-primary/10 flex items-center justify-center shrink-0">
                <Users className="h-7 w-7 text-primary" />
              </div>
              <p className="text-sm text-muted-foreground flex-1 leading-relaxed">
                You can register your children for SkyStar Privilege Club and link them to your Family account. Children aged 2–17 can earn SkyStar Miles on eligible flights and partner purchases. They can then use their Miles for flights, upgrades, or exclusive lifestyle benefits with our partners worldwide.
              </p>
              <Button variant="outline" className="shrink-0 border-primary text-primary hover:bg-primary/5">
                Add Children
              </Button>
            </CardContent>
          </Card>
        </div>
      </section>

      {/* FAQs */}
      <section className="py-14 bg-background">
        <div className="max-w-3xl mx-auto px-6">
          <h2 className="font-display text-2xl font-bold text-foreground text-center mb-8">Frequently Asked Questions</h2>
          <Accordion type="single" collapsible className="space-y-1">
            {faqs.map((faq, i) => (
              <AccordionItem key={i} value={`faq-${i}`} className="border border-border rounded-lg px-2">
                <AccordionTrigger className="text-sm text-foreground hover:text-primary">{faq.q}</AccordionTrigger>
                <AccordionContent className="text-sm text-muted-foreground">{faq.a}</AccordionContent>
              </AccordionItem>
            ))}
          </Accordion>
          <p className="text-xs text-muted-foreground mt-6 text-center">
            Still have questions? Visit our{" "}
            <Link to="/claim-miles" className="text-primary hover:underline">Help Centre →</Link>
          </p>
        </div>
      </section>

      {/* You might also want to check out */}
      <section className="py-14 bg-white">
        <div className="max-w-5xl mx-auto px-6">
          <h2 className="font-display text-xl font-bold text-foreground mb-8 text-center">You Might Also Want to Check Out</h2>
          <div className="grid md:grid-cols-3 gap-6">
            {relatedLinks.map((item) => (
              <Link
                key={item.title}
                to={item.href}
                className="group rounded-2xl overflow-hidden bg-background shadow-sm border border-border hover:shadow-md transition-shadow"
              >
                <div className="h-40 overflow-hidden">
                  <img src={item.image} alt={item.title} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300" />
                </div>
                <div className="p-5">
                  <h3 className="font-display font-bold text-foreground mb-1 group-hover:text-primary transition-colors">{item.title}</h3>
                  <p className="text-muted-foreground text-sm leading-relaxed">{item.desc}</p>
                  <span className="inline-flex items-center gap-1 text-primary text-xs font-semibold mt-3 group-hover:gap-2 transition-all">
                    Learn more <ChevronRight className="h-3 w-3" />
                  </span>
                </div>
              </Link>
            ))}
          </div>
        </div>
      </section>

      <Footer />
    </div>
  );
}
