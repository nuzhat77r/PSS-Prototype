import { Card, CardContent } from "@/components/ui/card";
import { Star } from "lucide-react";
import { Link } from "react-router-dom";

interface Tier {
  name: string;
  miles: string;
  cardImage: string;
  gradient: string;
  borderColor: string;
  highlighted?: boolean;
  benefits: string[];
}

export default function TiersSection({ tiers }: { tiers: Tier[] }) {
  return (
    <section className="py-20 bg-gradient-to-b from-muted to-background">
      <div className="max-w-7xl mx-auto px-4">
        <div className="text-center mb-14">
          <p className="text-accent font-semibold tracking-widest text-sm mb-2">MEMBERSHIP TIERS</p>
          <h2 className="text-3xl md:text-4xl font-display font-bold text-foreground">Choose Your Level</h2>
          <p className="text-muted-foreground mt-3 max-w-2xl mx-auto">
            Earn Elite Miles and unlock higher tiers with greater privileges. The more you fly, the more you earn.
          </p>
        </div>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-6">
          {tiers.map((tier) => (
            <Link
              key={tier.name}
              to="/tier-benefits"
              className={`relative group block ${tier.highlighted ? 'md:-mt-4 md:mb-0' : ''}`}
            >
              {tier.highlighted && (
                <div className="absolute -top-3 left-1/2 -translate-x-1/2 bg-accent text-accent-foreground text-[10px] font-bold px-4 py-1 rounded-full z-10 shadow-lg">
                  POPULAR
                </div>
              )}
              <Card className={`overflow-hidden border-2 ${tier.highlighted ? 'border-accent shadow-2xl shadow-accent/20' : 'border-border/30'} transition-all hover:shadow-xl hover:-translate-y-2 duration-300 h-full`}>
                {/* Card image - fixed aspect ratio */}
                <div className={`relative p-4 bg-gradient-to-br ${tier.gradient} flex items-center justify-center`} style={{ minHeight: '160px' }}>
                  <img
                    src={tier.cardImage}
                    alt={`${tier.name} card`}
                    className="w-full max-w-[200px] h-auto rounded-lg shadow-lg"
                  />
                </div>
                {/* Tier info */}
                <CardContent className="p-4 space-y-3">
                  <div className="text-center">
                    <h3 className="text-lg font-display font-bold text-foreground">{tier.name}</h3>
                    <p className="text-xs text-muted-foreground mt-1">{tier.miles} Elite Miles</p>
                    <div className="flex gap-0.5 justify-center mt-2">
                      {Array.from({ length: tiers.indexOf(tier) + 1 }).map((_, i) => (
                        <Star key={i} className="h-3 w-3 text-accent fill-accent" />
                      ))}
                    </div>
                  </div>
                  <div className="h-px bg-border" />
                  <ul className="space-y-1.5">
                    {tier.benefits.slice(0, 4).map((benefit) => (
                      <li key={benefit} className="flex items-start gap-2 text-xs text-foreground">
                        <Star className="h-3 w-3 text-accent mt-0.5 shrink-0" />
                        {benefit}
                      </li>
                    ))}
                  </ul>
                </CardContent>
              </Card>
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
}
