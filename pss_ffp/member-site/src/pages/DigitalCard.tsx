import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Smartphone, CreditCard, Download } from "lucide-react";
import heroImg from "@/assets/hero-digital-card.jpg";
import benefitCard from "@/assets/benefit-card.jpg";

export default function DigitalCard() {
  return (
    <div className="min-h-screen flex flex-col bg-background">
      <Navbar />

      {/* Hero */}
      <div className="relative h-64 md:h-80 overflow-hidden">
        <img src={heroImg} alt="Digital membership card" className="w-full h-full object-cover" />
        <div className="absolute inset-0 bg-gradient-to-t from-primary/80 to-transparent" />
        <div className="absolute inset-0 flex items-end justify-center pb-8">
          <div className="text-center text-primary-foreground">
            <p className="text-xs tracking-widest opacity-70 mb-1">SKYSTAR PRIVILEGE CLUB</p>
            <h1 className="text-3xl md:text-4xl font-display font-bold">Digital membership card</h1>
          </div>
        </div>
      </div>

      <main className="flex-1 max-w-5xl mx-auto px-4 py-12 w-full">
        {/* Section 1 */}
        <div className="flex flex-col md:flex-row gap-8 mb-16 items-center">
          <div className="flex-1">
            <img src={benefitCard} alt="Digital card on phone" className="w-full h-64 object-cover rounded-xl shadow-lg" />
          </div>
          <div className="flex-1">
            <h2 className="text-xl font-display font-bold text-foreground mb-3">Quick access to your membership details</h2>
            <div className="w-12 h-0.5 bg-accent mb-4" />
            <p className="text-sm text-muted-foreground leading-relaxed">
              You can conveniently store your SkyStar digital membership card on your smartphone, so that it'll be with you wherever you are. Quick access to your membership details means that earning Miles with partners and enjoying your tier benefits are now even easier.
            </p>
          </div>
        </div>

        {/* Section 2 */}
        <div className="flex flex-col md:flex-row-reverse gap-8 mb-16 items-center">
          <div className="flex-1">
            <img src={heroImg} alt="Easy to download" className="w-full h-64 object-cover rounded-xl shadow-lg" />
          </div>
          <div className="flex-1">
            <h2 className="text-xl font-display font-bold text-foreground mb-3">Easy to download, simple to use</h2>
            <div className="w-12 h-0.5 bg-accent mb-4" />
            <p className="text-sm text-muted-foreground leading-relaxed mb-4">
              Download the US-Bangla App for the quickest access to your digital membership card. You can also access it from our website and save it to your Apple Wallet or save an image of the card in your device's image library.
            </p>
            <a href="#" className="text-sm text-sapphire-light font-medium hover:underline">Access your card →</a>
          </div>
        </div>

        {/* Features */}
        <div className="grid md:grid-cols-3 gap-6 mb-12">
          {[
            { icon: Smartphone, title: "Always with you", desc: "Access your digital card anytime on your smartphone." },
            { icon: CreditCard, title: "Earn instantly", desc: "Show your digital card to earn miles at partner locations." },
            { icon: Download, title: "Save anywhere", desc: "Add to Apple Wallet, Google Pay, or save as image." },
          ].map((f) => (
            <Card key={f.title} className="border-border/50 hover:shadow-md transition-shadow">
              <CardContent className="p-6 text-center">
                <f.icon className="h-8 w-8 text-accent mx-auto mb-3" />
                <h3 className="font-semibold text-sm text-foreground mb-1">{f.title}</h3>
                <p className="text-xs text-muted-foreground">{f.desc}</p>
              </CardContent>
            </Card>
          ))}
        </div>

        {/* More info */}
        <Card className="border-border/50">
          <CardContent className="p-6">
            <h3 className="font-display font-bold text-foreground mb-3">More information</h3>
            <div className="w-12 h-0.5 bg-accent mb-4" />
            <p className="text-sm text-muted-foreground leading-relaxed">
              As a SkyStar member you no longer need to have a physical card in order to enjoy all the benefits of membership. Simply quote your membership number to continue to earn and redeem Miles. You can add your digital card to your Apple Wallet, print yourself a physical copy, or save it to your device's photo or image library for quick access to your membership details.
            </p>
          </CardContent>
        </Card>
      </main>

      <Footer />
    </div>
  );
}
