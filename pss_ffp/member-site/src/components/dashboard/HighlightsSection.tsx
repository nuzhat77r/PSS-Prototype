import highlightExperiences from "@/assets/highlight-experiences.jpg";
import highlightCarbon from "@/assets/highlight-carbon.jpg";
import highlightEarn from "@/assets/highlight-earn.jpg";
import highlightCard from "@/assets/highlight-card.jpg";

const highlights = [
  {
    img: highlightExperiences,
    title: "SkyStar Experiences",
    desc: "Welcome to a new experience. Use SkyStar miles for curated activities and privileged access.",
    cta: "Discover now",
  },
  {
    img: highlightCarbon,
    title: "Fly Carbon Neutral",
    desc: "Use SkyStar Miles to offset the emissions from your flights.",
    cta: "Learn more",
  },
  {
    img: highlightEarn,
    title: "Earn Two Ways on Flights",
    desc: "Earn miles on flights and hotel stays with partner bookings.",
    cta: "Register now",
  },
  {
    img: highlightCard,
    title: "SkyStar Credit Card",
    desc: "Get up to 3 miles per BDT 100 spent with SkyStar co-branded card.",
    cta: "Find out more",
  },
];

export function HighlightsSection() {
  return (
    <section>
      <h2 className="text-2xl font-display font-bold text-foreground mb-6">Highlights</h2>
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {highlights.map((h) => (
          <div key={h.title} className="bg-secondary/30 rounded-lg border border-border overflow-hidden hover:border-accent/40 transition-colors group">
            <div className="h-32 overflow-hidden">
              <img src={h.img} alt={h.title} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" />
            </div>
            <div className="p-3.5">
              <h4 className="font-bold text-xs text-foreground mb-1">{h.title}</h4>
              <p className="text-[11px] text-muted-foreground mb-2 line-clamp-3">{h.desc}</p>
              <a href="#" className="text-[11px] text-sapphire-light font-medium hover:underline">{h.cta} →</a>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
