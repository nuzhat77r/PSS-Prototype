import { Plane } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";

const footerSections = [
  {
    title: "About us",
    links: ["About us", "Careers", "Media Centre", "Our planet", "Our people"],
  },
  {
    title: "Help",
    links: ["Help and Contact", "Travel Updates", "Special Assistance", "Frequently asked questions"],
  },
  {
    title: "Book",
    links: ["Book flights", "Travel services", "Transportation", "Planning your trip"],
  },
  {
    title: "Manage",
    links: ["Check-in", "Manage your booking", "Chauffeur drive", "Flight status", "Flight Schedule"],
  },
];

const footerSections2 = [
  {
    title: "Before you fly",
    links: ["Baggage", "Visa and passport information", "Health", "Travel Information", "Rules and notices"],
  },
  {
    title: "Where we fly",
    links: ["Route map", "Asia and Pacific", "Middle East", "Domestic Routes"],
  },
  {
    title: "Experience",
    links: ["Cabin features", "In-flight entertainment", "Dining", "Our lounges"],
  },
  {
    title: "Loyalty",
    links: ["Log in to SkyStar", "Join SkyStar Privilege Club", "Our partners", "Business Rewards benefits", "SkyStar Programme Rules"],
  },
];

export function Footer() {
  return (
    <footer className="bg-slate-100 text-foreground border-t border-slate-200">
      {/* Main footer links */}
      <div className="max-w-7xl mx-auto px-4 py-10">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-8 mb-10">
          {footerSections.map((section) => (
            <div key={section.title}>
              <h4 className="font-semibold text-gold-dark text-sm mb-3 font-sans">{section.title}</h4>
              <ul className="space-y-1.5">
                {section.links.map((link) => (
                  <li key={link}>
                    <a href="#" className="text-xs text-muted-foreground hover:text-foreground transition-colors">{link}</a>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        <div className="grid grid-cols-2 md:grid-cols-4 gap-8 mb-10">
          {footerSections2.map((section) => (
            <div key={section.title}>
              <h4 className="font-semibold text-gold-dark text-sm mb-3 font-sans">{section.title}</h4>
              <ul className="space-y-1.5">
                {section.links.map((link) => (
                  <li key={link}>
                    <a href="#" className="text-xs text-muted-foreground hover:text-foreground transition-colors">{link}</a>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        {/* Subscribe + Connect */}
        <div className="border-t border-slate-300 pt-8 grid md:grid-cols-3 gap-8">
          <div>
            <h4 className="font-semibold text-gold-dark text-sm mb-2 font-sans">Subscribe to our special offers</h4>
            <p className="text-xs text-muted-foreground mb-3">Save with our latest fares and offers.</p>
            <div className="flex gap-2">
              <Input placeholder="Email address" className="h-8 text-xs bg-white text-foreground border-slate-300 placeholder:text-muted-foreground" />
              <Button size="sm" className="h-8 text-xs bg-accent text-accent-foreground hover:bg-gold-light">
                Subscribe
              </Button>
            </div>
          </div>
          <div>
            <h4 className="font-semibold text-gold-dark text-sm mb-2 font-sans">US-Bangla App</h4>
            <p className="text-xs text-muted-foreground">Book and manage your flights on the go.</p>
            <div className="flex gap-2 mt-3">
              <div className="bg-white border border-slate-300 rounded px-3 py-1.5 text-[10px] font-medium text-foreground">App Store</div>
              <div className="bg-white border border-slate-300 rounded px-3 py-1.5 text-[10px] font-medium text-foreground">Google Play</div>
            </div>
          </div>
          <div>
            <h4 className="font-semibold text-gold-dark text-sm mb-2 font-sans">Connect with us</h4>
            <p className="text-xs text-muted-foreground mb-3">Share your US-Bangla experience.</p>
            <div className="flex gap-2">
              {["f", "𝕏", "in", "▶", "📷", "📌"].map((icon, i) => (
                <div key={i} className="w-7 h-7 rounded-full bg-white border border-slate-300 flex items-center justify-center text-xs text-foreground hover:bg-accent hover:text-accent-foreground cursor-pointer transition-colors">
                  {icon}
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Bottom bar */}
      <div className="border-t border-slate-300 bg-slate-200/70">
        <div className="max-w-7xl mx-auto px-4 py-4 flex flex-col md:flex-row justify-between items-center gap-2">
          <p className="text-[10px] text-foreground">© 2025 US-Bangla Airlines. All Rights Reserved.</p>
          <div className="flex gap-4 text-[10px]">
            <a href="#" className="text-muted-foreground hover:text-foreground">Privacy policy</a>
            <a href="#" className="text-muted-foreground hover:text-foreground">Terms and conditions</a>
            <a href="#" className="text-muted-foreground hover:text-foreground">Cookie Policy</a>
          </div>
          <div className="flex items-center gap-1">
            <Plane className="h-4 w-4 text-foreground" />
            <span className="text-xs font-display font-bold text-foreground">US-BANGLA</span>
          </div>
        </div>
      </div>
    </footer>
  );
}
