import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Info, Clock, ShieldCheck } from "lucide-react";
import { useState } from "react";
import { useToast } from "@/hooks/use-toast";

const months = ["February 2026", "March 2026", "April 2026", "May 2026", "June 2026", "July 2026"];

export default function MilesValidity() {
  const [selectedMonth, setSelectedMonth] = useState("");
  const [loading, setLoading] = useState(false);
  const { toast } = useToast();

  const handleExtend = () => {
    setLoading(true);
    setTimeout(() => {
      setLoading(false);
      toast({ title: "Miles Extended! ✓", description: `Your miles expiring in ${selectedMonth} have been extended by 6 months.` });
      setSelectedMonth("");
    }, 1200);
  };

  return (
    <div className="min-h-screen flex flex-col bg-background">
      <Navbar />

      <main className="flex-1 max-w-4xl mx-auto px-4 py-10 w-full">
        <h1 className="text-3xl font-display font-bold text-foreground mb-6">Miles validity</h1>

        <div className="space-y-4 text-sm text-muted-foreground leading-relaxed mb-8">
          <p>
            For SkyStar Silver, Gold, and Platinum members, SkyStar miles are valid until the end of the <strong className="text-foreground">36th month</strong>.{" "}
            <a href="#/how-to-use" className="text-sapphire-light hover:underline font-medium">Use your miles</a>{" "}
            on the many flight and non-flight redemption options before they expire.
          </p>
          <p>
            You can also extend the validity of your expiring miles for 6 months by paying a fee of <strong className="text-foreground">1,200 miles</strong> or{" "}
            <strong className="text-foreground">USD 12</strong> for every 10,000 miles or part thereof.
          </p>
        </div>

        <Card className="border-border/50 mb-8">
          <CardContent className="p-6">
            <div className="flex items-center gap-2 mb-4">
              <Clock className="h-5 w-5 text-accent" />
              <h2 className="text-lg font-display font-bold text-foreground">Extend Your Miles</h2>
            </div>
            <div className="flex flex-col md:flex-row gap-4 items-end">
              <div className="flex-1">
                <p className="text-xs text-muted-foreground mb-2">Select expiring month</p>
                <Select value={selectedMonth} onValueChange={setSelectedMonth}>
                  <SelectTrigger><SelectValue placeholder="Select month" /></SelectTrigger>
                  <SelectContent>
                    {months.map((m) => (
                      <SelectItem key={m} value={m}>{m}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <Button onClick={handleExtend} disabled={!selectedMonth || loading} className="bg-accent text-accent-foreground hover:bg-gold-light font-semibold">
                {loading ? "Processing..." : "Extend Miles"}
              </Button>
            </div>
          </CardContent>
        </Card>

        <Card className="border-accent/30 bg-accent/5 mb-8">
          <CardContent className="p-5 flex items-start gap-3">
            <Info className="h-5 w-5 text-accent mt-0.5 shrink-0" />
            <div>
              <p className="text-sm font-semibold text-foreground mb-1">You don't have SkyStar miles expiring in the next 6 months.</p>
              <p className="text-xs text-muted-foreground">Your miles are safe! Keep earning and enjoy your rewards.</p>
            </div>
          </CardContent>
        </Card>

        <section>
          <h2 className="text-xl font-display font-bold text-foreground mb-4">Validity by Tier</h2>
          <div className="grid md:grid-cols-2 gap-4">
            {[
              { tier: "Silver & Gold", validity: "36 months", desc: "Miles expire at the end of the 36th month from earning." },
              { tier: "Platinum", validity: "36 months", desc: "Same validity with additional extension options available." },
              { tier: "Titanium", validity: "Unlimited", desc: "Titanium members enjoy unlimited miles validity as long as status is maintained." },
              { tier: "Extension", validity: "+6 months", desc: "Extend validity by paying 1,200 miles or USD 12 per 10,000 miles." },
            ].map((item) => (
              <Card key={item.tier} className="border-border/50 hover:shadow-md transition-shadow">
                <CardContent className="p-4">
                  <div className="flex items-center gap-2 mb-2">
                    <ShieldCheck className="h-4 w-4 text-accent" />
                    <p className="font-semibold text-sm text-foreground">{item.tier}</p>
                  </div>
                  <p className="text-lg font-display font-bold text-accent mb-1">{item.validity}</p>
                  <p className="text-xs text-muted-foreground">{item.desc}</p>
                </CardContent>
              </Card>
            ))}
          </div>
        </section>
      </main>

      <Footer />
    </div>
  );
}
