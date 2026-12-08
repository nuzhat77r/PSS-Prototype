import { Card, CardContent } from "@/components/ui/card";

interface Benefit {
  title: string;
  desc: string;
  image: string;
}

export default function BenefitsSection({ benefits }: { benefits: Benefit[] }) {
  return (
    <section className="py-20 bg-background">
      <div className="max-w-7xl mx-auto px-4">
        <div className="text-center mb-14">
          <p className="text-accent font-semibold tracking-widest text-sm mb-2">WHY JOIN</p>
          <h2 className="text-3xl md:text-4xl font-display font-bold text-foreground">Programme Benefits</h2>
        </div>
        <div className="grid md:grid-cols-3 gap-6">
          {benefits.map((b) => (
            <Card key={b.title} className="border-border/50 overflow-hidden hover:shadow-xl transition-all group">
              <div className="h-44 overflow-hidden">
                <img
                  src={b.image}
                  alt={b.title}
                  className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-500"
                />
              </div>
              <CardContent className="p-5">
                <h3 className="text-lg font-display font-semibold mb-2 text-foreground">{b.title}</h3>
                <p className="text-sm text-muted-foreground leading-relaxed">{b.desc}</p>
              </CardContent>
            </Card>
          ))}
        </div>
      </div>
    </section>
  );
}
