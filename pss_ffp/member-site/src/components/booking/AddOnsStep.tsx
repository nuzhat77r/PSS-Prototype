import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { Luggage, UtensilsCrossed, Accessibility, Globe, Minus, Plus } from "lucide-react";
import { useState } from "react";

interface AddOn {
  id: string;
  title: string;
  description: string;
  price: string;
  icon: React.ElementType;
  type: "toggle" | "counter";
}

const addOns: AddOn[] = [
  { id: "baggage", title: "Prepaid Extra Baggage", description: "Save up to 20% on Excess Baggage when booked online. Extra baggage can be added in multiples of 5kg.", price: "From BDT 1,100 / 5 Kg", icon: Luggage, type: "counter" },
  { id: "sports", title: "Sports Equipment", description: "Sporting equipment exceeding 158 cm (L+W+H) or heavier than 32 kg/71 lb must be transported as cargo.", price: "From BDT 2,875", icon: Globe, type: "toggle" },
  { id: "meals", title: "Meals", description: "Additional/Special dietary meals on flights operated by partner carrier should be booked directly.", price: "Complimentary", icon: UtensilsCrossed, type: "toggle" },
  { id: "wheelchair", title: "Wheelchair Assistance", description: "Guests requiring wheelchairs or mobility assistance will be accommodated after other passengers.", price: "Complimentary", icon: Accessibility, type: "toggle" },
];

interface AddOnsStepProps {
  totalFare: string;
  onContinue: (addons: Record<string, number | boolean>) => void;
  onBack: () => void;
}

export function AddOnsStep({ totalFare, onContinue, onBack }: AddOnsStepProps) {
  const [selections, setSelections] = useState<Record<string, number | boolean>>({});
  const [carbonOffset, setCarbonOffset] = useState(false);

  const toggleAddOn = (id: string) => {
    setSelections((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const changeCounter = (id: string, delta: number) => {
    setSelections((prev) => {
      const val = (typeof prev[id] === "number" ? (prev[id] as number) : 0) + delta;
      return { ...prev, [id]: Math.max(0, val) };
    });
  };

  return (
    <div className="max-w-4xl mx-auto px-4 py-8">
      <h2 className="text-2xl font-display font-bold text-foreground mb-6">Extras & Add-ons</h2>

      {/* Carbon offset */}
      <Card className="mb-6 border-border/50">
        <CardContent className="p-6">
          <h3 className="text-lg font-display font-semibold text-foreground mb-2 flex items-center gap-2">
            🌍 Address your carbon footprint
          </h3>
          <p className="text-xs text-muted-foreground mb-3">
            Contribute to climate solutions that reduce or remove carbon emissions in an amount equivalent to your estimated carbon footprint.
          </p>
          <div className="bg-secondary/30 rounded p-3 text-xs space-y-1 mb-3">
            <p>Estimated CO2e emissions for this itinerary: <strong>1.07 t</strong></p>
            <p>Contribution for all passengers: <strong>BDT 1,327.74</strong></p>
          </div>
          <div className="flex items-center gap-2">
            <Checkbox id="carbon" checked={carbonOffset} onCheckedChange={(v) => setCarbonOffset(!!v)} />
            <Label htmlFor="carbon" className="text-xs cursor-pointer">
              Yes, address my emissions for BDT 1,327.74
            </Label>
          </div>
        </CardContent>
      </Card>

      {/* Add-on cards */}
      <div className="space-y-4 mb-8">
        {addOns.map((addon) => (
          <Card key={addon.id} className="border-border/50">
            <CardContent className="p-0">
              <div className="flex items-start gap-4 p-4">
                <div className="w-10 h-10 rounded-full bg-secondary/50 flex items-center justify-center flex-shrink-0 mt-1">
                  <addon.icon className="h-5 w-5 text-primary" />
                </div>
                <div className="flex-1">
                  <h4 className="text-sm font-semibold text-foreground">{addon.title}</h4>
                  <p className="text-xs text-muted-foreground mt-1">{addon.description}</p>
                  <p className="text-xs font-medium text-primary mt-1">{addon.price}</p>
                </div>
                <div className="flex-shrink-0">
                  {addon.type === "counter" ? (
                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => changeCounter(addon.id, -5)}
                        className="w-8 h-8 rounded-full border border-border flex items-center justify-center hover:bg-muted transition-colors"
                      >
                        <Minus className="h-3 w-3" />
                      </button>
                      <span className="w-10 text-center text-sm font-semibold">
                        {typeof selections[addon.id] === "number" ? selections[addon.id] : 0} kg
                      </span>
                      <button
                        onClick={() => changeCounter(addon.id, 5)}
                        className="w-8 h-8 rounded-full border border-border flex items-center justify-center hover:bg-muted transition-colors"
                      >
                        <Plus className="h-3 w-3" />
                      </button>
                    </div>
                  ) : (
                    <Button
                      variant={selections[addon.id] ? "default" : "outline"}
                      size="sm"
                      onClick={() => toggleAddOn(addon.id)}
                      className={selections[addon.id] ? "bg-accent text-accent-foreground" : "border-primary text-primary"}
                    >
                      {selections[addon.id] ? "Added ✓" : addon.price === "Complimentary" ? "Choose" : "Add"}
                    </Button>
                  )}
                </div>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      <div className="flex items-center justify-between">
        <Button variant="outline" onClick={onBack}>Back</Button>
        <Button onClick={() => onContinue({ ...selections, carbonOffset })} className="bg-accent text-accent-foreground hover:bg-gold-light font-semibold">
          Continue
        </Button>
      </div>
    </div>
  );
}
