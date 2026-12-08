import { Button } from "@/components/ui/button";
import { Link } from "react-router-dom";
import { ArrowRight } from "lucide-react";

export default function CTASection() {
  return (
    <section className="py-16 bg-gradient-to-r from-sky-dark via-sky to-sky-light text-primary">
      <div className="max-w-4xl mx-auto px-4 text-center">
        <h2 className="text-3xl md:text-4xl font-display font-bold mb-4">Start Earning Miles Today</h2>
        <p className="text-lg text-primary/70 mb-8">Join SkyStar Privilege Club for free and unlock a world of travel rewards.</p>
        <Link to="/join">
          <Button size="lg" className="bg-accent text-accent-foreground hover:bg-gold-light font-semibold text-lg px-12">
            Create an Account <ArrowRight className="ml-2 h-5 w-5" />
          </Button>
        </Link>
      </div>
    </section>
  );
}
