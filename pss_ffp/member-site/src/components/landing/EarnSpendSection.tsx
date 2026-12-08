import { Card, CardContent } from "@/components/ui/card";
import { Plane, Award, ArrowRight, Gift } from "lucide-react";

export default function EarnSpendSection() {
  return (
    <section className="py-20 bg-background">
      <div className="max-w-7xl mx-auto px-4">
        <div className="grid md:grid-cols-2 gap-12">
          <div>
            <p className="text-accent font-semibold tracking-widest text-sm mb-2">EARN MILES</p>
            <h2 className="text-3xl font-display font-bold text-foreground mb-4">Multiple Ways to Earn</h2>
            <p className="text-muted-foreground mb-6">Earn SkyStar Miles on flights, hotel stays, car rentals, shopping, and dining with our extensive partner network.</p>
            <div className="space-y-4">
              {[
                { label: "Flights", desc: "1 mile per BDT 100 spent on flights" },
                { label: "Hotels", desc: "Up to 3 miles per USD spent with partner hotels" },
                { label: "Car Rental", desc: "500 bonus miles on qualifying rentals" },
                { label: "Credit Card", desc: "1 mile per BDT 50 on co-branded card" },
              ].map((item) => (
                <div key={item.label} className="flex items-start gap-3 p-3 rounded-lg bg-muted/50">
                  <div className="w-2 h-2 rounded-full bg-accent mt-2 shrink-0" />
                  <div>
                    <p className="font-semibold text-sm text-foreground">{item.label}</p>
                    <p className="text-xs text-muted-foreground">{item.desc}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
          <div>
            <p className="text-accent font-semibold tracking-widest text-sm mb-2">SPEND MILES</p>
            <h2 className="text-3xl font-display font-bold text-foreground mb-4">Redeem Your Rewards</h2>
            <p className="text-muted-foreground mb-6">Use your miles for flights, cabin upgrades, excess baggage, and exclusive experiences.</p>
            <div className="grid grid-cols-2 gap-4">
              {[
                { icon: Plane, label: "Cash+Miles", desc: "Combine cash and miles for flights" },
                { icon: Award, label: "Classic Rewards", desc: "Book reward flights with miles" },
                { icon: ArrowRight, label: "Flight Upgrades", desc: "Upgrade your cabin class" },
                { icon: Gift, label: "Partners", desc: "Redeem with lifestyle partners" },
              ].map((item) => (
                <Card key={item.label} className="border-border/50 hover:border-accent/50 transition-colors">
                  <CardContent className="p-4 text-center">
                    <item.icon className="h-8 w-8 text-accent mx-auto mb-2" />
                    <p className="font-semibold text-sm text-foreground">{item.label}</p>
                    <p className="text-[11px] text-muted-foreground mt-1">{item.desc}</p>
                  </CardContent>
                </Card>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
