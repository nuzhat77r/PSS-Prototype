import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Checkbox } from "@/components/ui/checkbox";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { CreditCard, Plane, Shield, Clock, Wallet } from "lucide-react";
import { useState } from "react";
import { useToast } from "@/hooks/use-toast";

interface PaymentStepProps {
  paymentType: string;
  totalMiles: string;
  totalCash: string;
  flightSummary: { from: string; to: string; date: string; flight: string; fareClass: string; seat: string };
  onConfirm: () => void;
  onBack: () => void;
}

export function PaymentStep({ paymentType, totalMiles, totalCash, flightSummary, onConfirm, onBack }: PaymentStepProps) {
  const [payMethod, setPayMethod] = useState(paymentType === "miles" ? "miles" : "card");
  const [cardNumber, setCardNumber] = useState("");
  const [expiry, setExpiry] = useState("");
  const [cvv, setCvv] = useState("");
  const [nameOnCard, setNameOnCard] = useState("");
  const [milesUsed, setMilesUsed] = useState("45000");
  const [agreeTerms, setAgreeTerms] = useState(false);
  const { toast } = useToast();

  const handlePay = () => {
    if (!agreeTerms) {
      toast({ title: "Please agree to the terms", variant: "destructive" });
      return;
    }
    if (payMethod === "card" && (!cardNumber || !expiry || !cvv || !nameOnCard)) {
      toast({ title: "Please fill all card details", variant: "destructive" });
      return;
    }
    onConfirm();
  };

  return (
    <div className="max-w-4xl mx-auto px-4 py-8">
      <h2 className="text-2xl font-display font-bold text-foreground mb-6 flex items-center gap-2">
        <CreditCard className="h-6 w-6 text-primary" /> Payment
      </h2>

      {/* Booking summary */}
      <Card className="mb-6 border-border/50 bg-secondary/20">
        <CardContent className="p-6">
          <h3 className="text-sm font-semibold text-primary mb-4">Booking Summary</h3>
          <div className="grid grid-cols-2 md:grid-cols-3 gap-4 text-xs">
            <div>
              <p className="text-muted-foreground">Route</p>
              <p className="font-semibold text-foreground">{flightSummary.from} → {flightSummary.to}</p>
            </div>
            <div>
              <p className="text-muted-foreground">Date</p>
              <p className="font-semibold text-foreground">{flightSummary.date}</p>
            </div>
            <div>
              <p className="text-muted-foreground">Flight</p>
              <p className="font-semibold text-foreground">{flightSummary.flight}</p>
            </div>
            <div>
              <p className="text-muted-foreground">Fare Class</p>
              <p className="font-semibold text-foreground">{flightSummary.fareClass}</p>
            </div>
            <div>
              <p className="text-muted-foreground">Seat</p>
              <p className="font-semibold text-foreground">{flightSummary.seat}</p>
            </div>
            <div>
              <p className="text-muted-foreground">Passengers</p>
              <p className="font-semibold text-foreground">1 Adult</p>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Fare breakdown */}
      <Card className="mb-6 border-border/50">
        <CardContent className="p-6">
          <h3 className="text-sm font-semibold text-primary mb-4">Fare Breakdown</h3>
          <div className="space-y-2 text-xs">
            <div className="flex justify-between">
              <span className="text-muted-foreground">Base fare (Economy {flightSummary.fareClass})</span>
              <span className="font-medium">{paymentType !== "cash" ? `✈ ${totalMiles} miles` : totalCash}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Taxes & fees</span>
              <span className="font-medium">BDT 5,840</span>
            </div>
            {paymentType === "cash+miles" && (
              <div className="flex justify-between text-accent">
                <span>Miles redemption discount</span>
                <span className="font-medium">- ✈ 15,000 miles</span>
              </div>
            )}
            <div className="border-t border-border pt-2 flex justify-between font-bold text-sm">
              <span>Total</span>
              <div className="text-right">
                {paymentType === "miles" && <span className="text-primary">✈ {totalMiles} miles + BDT 5,840</span>}
                {paymentType === "cash" && <span className="text-primary">{totalCash}</span>}
                {paymentType === "cash+miles" && (
                  <span className="text-primary">BDT 20,000 + ✈ 15,000 miles</span>
                )}
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Payment method */}
      <Card className="mb-6 border-border/50">
        <CardContent className="p-6">
          <h3 className="text-sm font-semibold text-primary mb-4">Payment Method</h3>

          <RadioGroup value={payMethod} onValueChange={setPayMethod} className="space-y-3 mb-6">
            {paymentType !== "cash" && (
              <div className={`flex items-center gap-3 p-3 rounded border transition-colors ${payMethod === "miles" ? "border-accent bg-accent/5" : "border-border"}`}>
                <RadioGroupItem value="miles" id="pay-miles" />
                <Label htmlFor="pay-miles" className="flex items-center gap-2 cursor-pointer text-sm">
                  <Plane className="h-4 w-4 text-accent" /> Pay with Sky Miles
                </Label>
                <span className="ml-auto text-xs text-muted-foreground">Balance: 67,500 miles</span>
              </div>
            )}
            <div className={`flex items-center gap-3 p-3 rounded border transition-colors ${payMethod === "card" ? "border-accent bg-accent/5" : "border-border"}`}>
              <RadioGroupItem value="card" id="pay-card" />
              <Label htmlFor="pay-card" className="flex items-center gap-2 cursor-pointer text-sm">
                <CreditCard className="h-4 w-4 text-primary" /> Credit / Debit Card
              </Label>
            </div>
            <div className={`flex items-center gap-3 p-3 rounded border transition-colors ${payMethod === "bkash" ? "border-accent bg-accent/5" : "border-border"}`}>
              <RadioGroupItem value="bkash" id="pay-bkash" />
              <Label htmlFor="pay-bkash" className="flex items-center gap-2 cursor-pointer text-sm">
                <Wallet className="h-4 w-4 text-primary" /> bKash / Mobile Banking
              </Label>
            </div>
          </RadioGroup>

          {payMethod === "miles" && (
            <div className="bg-secondary/20 rounded p-4 space-y-3">
              <div>
                <Label className="text-xs text-muted-foreground">Miles to redeem</Label>
                <Input value={milesUsed} onChange={(e) => setMilesUsed(e.target.value)} className="h-10 mt-1" />
              </div>
              <p className="text-[10px] text-muted-foreground">
                Remaining balance after redemption: <strong>{(67500 - parseInt(milesUsed || "0")).toLocaleString()} miles</strong>
              </p>
            </div>
          )}

          {payMethod === "card" && (
            <div className="space-y-4">
              <div>
                <Label className="text-xs text-muted-foreground">Name on card</Label>
                <Input value={nameOnCard} onChange={(e) => setNameOnCard(e.target.value)} placeholder="Full name" className="h-10" />
              </div>
              <div>
                <Label className="text-xs text-muted-foreground">Card number</Label>
                <Input value={cardNumber} onChange={(e) => setCardNumber(e.target.value)} placeholder="0000 0000 0000 0000" className="h-10" maxLength={19} />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label className="text-xs text-muted-foreground">Expiry date</Label>
                  <Input value={expiry} onChange={(e) => setExpiry(e.target.value)} placeholder="MM / YY" className="h-10" maxLength={7} />
                </div>
                <div>
                  <Label className="text-xs text-muted-foreground">CVV</Label>
                  <Input value={cvv} onChange={(e) => setCvv(e.target.value)} placeholder="•••" className="h-10" maxLength={4} type="password" />
                </div>
              </div>
              <div className="flex items-center gap-2 text-[10px] text-muted-foreground">
                <Shield className="h-3 w-3" /> Your card information is encrypted and secure.
              </div>
            </div>
          )}

          {payMethod === "bkash" && (
            <div className="bg-secondary/20 rounded p-4">
              <p className="text-xs text-muted-foreground">
                You will be redirected to bKash to complete the payment after clicking "Confirm & Pay".
              </p>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Terms */}
      <div className="flex items-start gap-2 mb-6">
        <Checkbox id="terms" checked={agreeTerms} onCheckedChange={(v) => setAgreeTerms(!!v)} className="mt-0.5" />
        <Label htmlFor="terms" className="text-xs text-muted-foreground cursor-pointer leading-relaxed">
          I agree to the <span className="text-primary underline">Terms and Conditions</span>,{" "}
          <span className="text-primary underline">Fare Rules</span>, and{" "}
          <span className="text-primary underline">Privacy Policy</span>. Fares are not guaranteed until payment is completed.
        </Label>
      </div>

      <div className="flex items-center justify-between">
        <Button variant="outline" onClick={onBack}>Back</Button>
        <Button onClick={handlePay} className="bg-accent text-accent-foreground hover:bg-gold-light font-semibold px-8" size="lg">
          Confirm & Pay
        </Button>
      </div>
    </div>
  );
}
