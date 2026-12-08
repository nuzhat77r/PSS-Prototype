import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Checkbox } from "@/components/ui/checkbox";
import { User, Phone, Mail, Clock, Shield } from "lucide-react";
import { useState } from "react";
import passengerHero from "@/assets/booking-passenger-hero.jpg";

interface PassengerData {
  title: string;
  familyName: string;
  givenName: string;
  programName: string;
  programNumber: string;
  phoneCode: string;
  phone: string;
  email: string;
  phoneType: string;
}

interface PassengerStepProps {
  passengers: number;
  totalFare: string;
  onContinue: (data: PassengerData[]) => void;
  onBack: () => void;
}

export function PassengerStep({ passengers, totalFare, onContinue, onBack }: PassengerStepProps) {
  const [passengerData, setPassengerData] = useState<PassengerData[]>(
    Array.from({ length: passengers }, () => ({
      title: "", familyName: "", givenName: "", programName: "",
      programNumber: "", phoneCode: "+880", phone: "", email: "", phoneType: "mobile",
    }))
  );

  const updatePassenger = (index: number, field: keyof PassengerData, value: string) => {
    setPassengerData((prev) => {
      const updated = [...prev];
      updated[index] = { ...updated[index], [field]: value };
      return updated;
    });
  };

  return (
    <div className="max-w-4xl mx-auto px-4 py-8">
      <h2 className="text-2xl font-display font-bold text-foreground mb-2 flex items-center gap-2">
        <User className="h-6 w-6 text-primary" /> Complete all passenger information
      </h2>
      <p className="text-xs text-muted-foreground mb-6">
        Please enter all details exactly as they appear on this passenger's passport.
      </p>

      {/* Membership promo banner */}
      <Card className="mb-8 overflow-hidden border-border/50">
        <div className="flex">
          <img src={passengerHero} alt="Sky Star" className="w-48 h-32 object-cover hidden md:block" />
          <CardContent className="p-4 flex-1">
            <p className="text-sm font-semibold text-primary">Book and add your membership ID to enjoy</p>
            <div className="mt-2 space-y-1 text-xs text-muted-foreground">
              <p className="flex items-center gap-2"><Clock className="h-3 w-3 text-accent" /> Free cancellation within 24 hours</p>
              <p className="flex items-center gap-2"><Shield className="h-3 w-3 text-accent" /> Priority online check-in</p>
              <p className="flex items-center gap-2"><Mail className="h-3 w-3 text-accent" /> Flexible payment options like Miles Plus Cash</p>
            </div>
          </CardContent>
        </div>
      </Card>

      {/* Passenger forms */}
      {passengerData.map((pax, idx) => (
        <Card key={idx} className="mb-6 border-border/50">
          <CardContent className="p-0">
            <div className="bg-primary text-primary-foreground px-4 py-3 rounded-t flex items-center gap-2">
              <User className="h-4 w-4" />
              <span className="text-sm font-semibold">ADULT • Passenger {idx + 1}</span>
            </div>
            <div className="p-6 space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div>
                  <Label className="text-xs text-muted-foreground">Title</Label>
                  <Select value={pax.title} onValueChange={(v) => updatePassenger(idx, "title", v)}>
                    <SelectTrigger className="h-10"><SelectValue placeholder="Select title" /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="Mr">Mr</SelectItem>
                      <SelectItem value="Mrs">Mrs</SelectItem>
                      <SelectItem value="Ms">Ms</SelectItem>
                      <SelectItem value="Dr">Dr</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label className="text-xs text-muted-foreground">Family name</Label>
                  <Input value={pax.familyName} onChange={(e) => updatePassenger(idx, "familyName", e.target.value)} placeholder="Family name" className="h-10" />
                </div>
                <div>
                  <Label className="text-xs text-muted-foreground">Given names (first & middle)</Label>
                  <Input value={pax.givenName} onChange={(e) => updatePassenger(idx, "givenName", e.target.value)} placeholder="Given names" className="h-10" />
                </div>
              </div>

              <div>
                <p className="text-xs font-semibold text-foreground mb-2">Frequent flyer programme (optional)</p>
                <div className="grid grid-cols-2 gap-4">
                  <Select value={pax.programName} onValueChange={(v) => updatePassenger(idx, "programName", v)}>
                    <SelectTrigger className="h-10"><SelectValue placeholder="Programme name" /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="skystar">Sky Star Club</SelectItem>
                      <SelectItem value="other">Other</SelectItem>
                    </SelectContent>
                  </Select>
                  <Input value={pax.programNumber} onChange={(e) => updatePassenger(idx, "programNumber", e.target.value)} placeholder="Programme number" className="h-10" />
                </div>
              </div>
            </div>
          </CardContent>
        </Card>
      ))}

      {/* Contact information */}
      <Card className="mb-6 border-border/50">
        <CardContent className="p-6">
          <h3 className="text-lg font-display font-semibold text-primary mb-4 flex items-center gap-2">
            <Phone className="h-5 w-5" /> Contact Information
          </h3>
          <p className="text-xs text-muted-foreground mb-4">
            Please provide your contact details in case we need to notify you of any changes.
          </p>

          <div className="space-y-4">
            <RadioGroup value={passengerData[0]?.phoneType} onValueChange={(v) => updatePassenger(0, "phoneType", v)} className="flex gap-4">
              <div className="flex items-center space-x-2">
                <RadioGroupItem value="mobile" id="mobile" />
                <Label htmlFor="mobile" className="text-sm cursor-pointer">Mobile</Label>
              </div>
              <div className="flex items-center space-x-2">
                <RadioGroupItem value="business" id="business" />
                <Label htmlFor="business" className="text-sm cursor-pointer">Business</Label>
              </div>
            </RadioGroup>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <Select value={passengerData[0]?.phoneCode} onValueChange={(v) => updatePassenger(0, "phoneCode", v)}>
                <SelectTrigger className="h-10"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="+880">Bangladesh (+880)</SelectItem>
                  <SelectItem value="+65">Singapore (+65)</SelectItem>
                  <SelectItem value="+1">USA (+1)</SelectItem>
                  <SelectItem value="+44">UK (+44)</SelectItem>
                </SelectContent>
              </Select>
              <Input value={passengerData[0]?.phone} onChange={(e) => updatePassenger(0, "phone", e.target.value)} placeholder="Phone number" className="h-10" />
              <Input value={passengerData[0]?.email} onChange={(e) => updatePassenger(0, "email", e.target.value)} placeholder="Email address" className="h-10" type="email" />
            </div>
          </div>

          <div className="flex items-center gap-2 mt-6">
            <Checkbox id="member-signup" />
            <Label htmlFor="member-signup" className="text-xs text-muted-foreground cursor-pointer">
              Sign me up to become a Sky Star Club member
            </Label>
          </div>
        </CardContent>
      </Card>

      {/* Bottom bar */}
      <div className="bg-primary text-primary-foreground rounded-lg p-4 flex items-center justify-between">
        <div className="text-sm">
          Total <span className="text-xl font-bold ml-2">{totalFare}</span>
        </div>
        <div className="flex gap-3">
          <Button variant="outline" onClick={onBack} className="border-primary-foreground/30 text-primary-foreground hover:bg-primary-foreground/10">
            Back
          </Button>
          <Button onClick={() => onContinue(passengerData)} className="bg-accent text-accent-foreground hover:bg-gold-light font-semibold">
            Continue
          </Button>
        </div>
      </div>
    </div>
  );
}
