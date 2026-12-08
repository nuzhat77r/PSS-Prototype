import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { ArrowRight } from "lucide-react";
import heroImg from "@/assets/hero-transfer-miles.jpg";
import destBeach from "@/assets/dest-beach.jpg";
import destBangkok from "@/assets/dest-bangkok.jpg";
import destDubai from "@/assets/dest-dubai.jpg";

const buyOptions = [
  { title: "Buy", desc: "Access savings when you purchase all the Miles you need in one go and pay less.", cta: "Buy Miles", image: destBeach },
  { title: "Gift", desc: "Buy Miles to spoil those close to your heart and make their dream trips a reality.", cta: "Gift Miles", image: destBangkok },
  { title: "Transfer", desc: "Share Miles with precious relatives so they can enjoy unforgettable experiences.", cta: "Transfer Miles", image: destDubai },
];

const moreWays = [
  { title: "Shop at SkyStar Duty Free", image: destBeach },
  { title: "Earn Miles with our partners", image: destBangkok },
  { title: "Don't miss out on your Miles", image: destDubai, cta: "Claim missing Miles" },
];

export default function TransferMiles() {
  return (
    <div className="min-h-screen flex flex-col bg-background">
      <Navbar />

      {/* Hero */}
      <div className="relative h-56 md:h-72 overflow-hidden">
        <img src={heroImg} alt="Amplify your balance" className="w-full h-full object-cover" />
        <div className="absolute inset-0 bg-gradient-to-r from-black/50 to-transparent" />
        <div className="absolute inset-0 flex items-center">
          <div className="max-w-5xl mx-auto px-4 w-full">
            <h1 className="text-3xl md:text-4xl font-display font-bold text-white">Amplify your Miles balance</h1>
          </div>
        </div>
      </div>

      <main className="flex-1 max-w-5xl mx-auto px-4 py-10 w-full">
        <p className="text-sm text-muted-foreground mb-2">
          Explore different ways to enjoy more Miles with SkyStar Privilege Club and prepare to elevate your rewards.
        </p>
        <p className="text-sm text-muted-foreground mb-8">
          Buy, gift or transfer Miles to spoil yourself and loved ones, or boost your Miles and go even further than you imagined.
        </p>

        <Tabs defaultValue="buy">
          <TabsList className="bg-muted w-full justify-start mb-6">
            <TabsTrigger value="buy">Buy, gift or transfer Miles</TabsTrigger>
            <TabsTrigger value="boost">Boost your Miles</TabsTrigger>
          </TabsList>

          <TabsContent value="buy">
            <p className="text-sm text-muted-foreground mb-6">
              Top up your balance to get the reward of your dreams – whether it's an award flight, upgrade or shopping and dining. You can also gift or transfer Miles to treat your family and friends.
            </p>
            <div className="grid md:grid-cols-3 gap-6 mb-10">
              {buyOptions.map((opt) => (
                <Card key={opt.title} className="border-border/50 overflow-hidden hover:shadow-xl transition-shadow group">
                  <div className="h-44 overflow-hidden">
                    <img src={opt.image} alt={opt.title} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" />
                  </div>
                  <CardContent className="p-4">
                    <h3 className="font-display font-bold text-foreground mb-1">{opt.title}</h3>
                    <p className="text-xs text-muted-foreground mb-3">{opt.desc}</p>
                    <a href="#" className="text-xs text-sapphire-light font-medium hover:underline flex items-center gap-1">
                      {opt.cta} <ArrowRight className="h-3 w-3" />
                    </a>
                  </CardContent>
                </Card>
              ))}
            </div>
          </TabsContent>

          <TabsContent value="boost">
            <div className="py-8 text-center">
              <h3 className="text-xl font-display font-bold text-foreground mb-2">Boost your Miles</h3>
              <p className="text-sm text-muted-foreground mb-4">
                Accelerate your Miles earning with special promotions and partner offers. Keep an eye on our latest campaigns to maximize your Miles balance.
              </p>
              <Button className="bg-accent text-accent-foreground hover:bg-gold-light">View Promotions</Button>
            </div>
          </TabsContent>
        </Tabs>

        {/* More ways */}
        <section className="mb-10">
          <h2 className="text-2xl font-display font-bold text-foreground mb-6">More ways to earn Miles</h2>
          <div className="grid md:grid-cols-3 gap-6">
            {moreWays.map((w) => (
              <div key={w.title} className="relative rounded-lg overflow-hidden group cursor-pointer h-48">
                <img src={w.image} alt={w.title} className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-500" />
                <div className="absolute inset-0 bg-gradient-to-t from-black/70 to-transparent" />
                <div className="absolute bottom-0 left-0 right-0 p-4">
                  <p className="text-sm font-semibold text-white mb-1">{w.title}</p>
                  {w.cta && (
                    <Button size="sm" className="bg-accent text-accent-foreground hover:bg-gold-light text-xs">{w.cta}</Button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Terms */}
        <section className="mb-10">
          <h2 className="text-2xl font-display font-bold text-foreground mb-4">Terms and conditions</h2>
          <Accordion type="single" collapsible>
            <AccordionItem value="buy">
              <AccordionTrigger className="text-sm">Buy, gift and transfer Miles</AccordionTrigger>
              <AccordionContent className="text-sm text-muted-foreground">
                Miles purchased, gifted or transferred are non-refundable. The recipient must be a SkyStar member. Maximum of 100,000 Miles can be transferred per calendar year. Standard terms and conditions of SkyStar Privilege Club apply.
              </AccordionContent>
            </AccordionItem>
            <AccordionItem value="boost">
              <AccordionTrigger className="text-sm">Boost Miles</AccordionTrigger>
              <AccordionContent className="text-sm text-muted-foreground">
                Boost promotions are subject to availability and may change without notice. Bonus miles from promotions are credited within 14 business days.
              </AccordionContent>
            </AccordionItem>
          </Accordion>
        </section>
      </main>

      <Footer />
    </div>
  );
}
