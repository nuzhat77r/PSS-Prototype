import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useState } from "react";
import { Link } from "react-router-dom";
import heroImg from "@/assets/hero-transfer-miles.jpg";

const cities = [
  { value: "dac", label: "Dhaka - DAC" },
  { value: "sin", label: "Singapore - SIN" },
  { value: "bkk", label: "Bangkok - BKK" },
  { value: "dxb", label: "Dubai - DXB" },
  { value: "kul", label: "Kuala Lumpur - KUL" },
  { value: "cgp", label: "Chittagong - CGP" },
  { value: "cxb", label: "Cox's Bazar - CXB" },
  { value: "doh", label: "Doha - DOH" },
];

const cabinClasses = ["Economy", "Premium Economy", "Business", "First/Suites"];

const earnData: Record<string, { classes: string; codes: string; miles: number }[]> = {
  Economy: [
    { classes: "Economy Flexi", codes: "Y, B, E", miles: 3600 },
    { classes: "Economy Standard", codes: "M, H, W", miles: 2700 },
    { classes: "Economy Value", codes: "N, Q", miles: 1800 },
    { classes: "Economy Lite", codes: "V, K", miles: 1800 },
  ],
  "Premium Economy": [
    { classes: "Premium Economy Flexi", codes: "P, A", miles: 5400 },
    { classes: "Premium Economy Standard", codes: "R, T", miles: 4500 },
  ],
  Business: [
    { classes: "Business Flexi", codes: "J, C, D", miles: 7200 },
    { classes: "Business Standard", codes: "I, Z", miles: 5400 },
  ],
  "First/Suites": [
    { classes: "First Class", codes: "F", miles: 10800 },
    { classes: "Suites", codes: "A", miles: 14400 },
  ],
};

const redeemData: Record<string, { type: string; miles: number }[]> = {
  Economy: [
    { type: "Economy Saver Award Ticket", miles: 40000 },
    { type: "Economy Advantage Award Ticket", miles: 74000 },
  ],
  "Premium Economy": [
    { type: "Premium Economy Saver Award", miles: 60000 },
    { type: "Premium Economy Advantage Award", miles: 98000 },
  ],
  Business: [
    { type: "Business Saver Award", miles: 80000 },
    { type: "Business Advantage Award", miles: 140000 },
  ],
  "First/Suites": [
    { type: "First Class Saver Award", miles: 120000 },
    { type: "First Class Advantage Award", miles: 200000 },
  ],
};

const upgradeData: Record<string, { type: string; miles: number }[]> = {
  Economy: [
    { type: "Economy to Business (K,L,M,S,V)", miles: 38000 },
    { type: "Economy to Business (B,H,Y)", miles: 25000 },
    { type: "Economy to Business (N,O,Q,T)", miles: 50000 },
    { type: "Economy to First (K,L,M,S,V)", miles: 76000 },
    { type: "Economy to First (N,O,Q,T)", miles: 100000 },
    { type: "Economy to First (B,H,Y)", miles: 50000 },
  ],
  "Premium Economy": [
    { type: "Premium Economy to Business", miles: 30000 },
    { type: "Premium Economy to First", miles: 65000 },
  ],
  Business: [
    { type: "Business to First", miles: 45000 },
  ],
  "First/Suites": [],
};

type CalcMode = "earn" | "redeem" | "upgrade";

export default function MilesCalculator() {
  const [mode, setMode] = useState<CalcMode>("earn");
  const [from, setFrom] = useState("dac");
  const [to, setTo] = useState("sin");
  const [tripType, setTripType] = useState<"return" | "oneway">("return");
  const [cabin, setCabin] = useState("Economy");
  const [calculated, setCalculated] = useState(false);

  const actualMiles = 3600;
  const rows = mode === "earn" ? earnData[cabin] : mode === "redeem" ? redeemData[cabin] : upgradeData[cabin];

  const fromLabel = cities.find(c => c.value === from)?.label?.split(" - ")[0] || "Dhaka";
  const toLabel = cities.find(c => c.value === to)?.label?.split(" - ")[0] || "Singapore";

  return (
    <div className="min-h-screen flex flex-col bg-background">
      <Navbar />

      {/* Hero */}
      <div className="relative h-56 md:h-72 overflow-hidden">
        <img src={heroImg} alt="Miles Calculator" className="w-full h-full object-cover" />
        <div className="absolute inset-0 bg-gradient-to-r from-black/50 to-transparent" />
        <div className="absolute inset-0 flex items-center">
          <div className="max-w-5xl mx-auto px-4 w-full">
            <p className="text-xs tracking-widest text-primary-foreground/70 mb-1">SKYSTAR PRIVILEGE CLUB</p>
            <h1 className="text-3xl md:text-4xl font-display font-bold text-primary-foreground">Amplify your Miles balance</h1>
          </div>
        </div>
      </div>

      <main className="flex-1 max-w-4xl mx-auto px-4 py-10 w-full">
        <h2 className="text-3xl font-display font-bold text-primary mb-4">Miles calculator</h2>
        <p className="text-sm text-muted-foreground mb-2">
          Where will your miles take you next? Simply input your favourite destinations to find out how many SkyStar miles you could earn on your next US-Bangla Airlines flight, or how many you'd need to redeem or upgrade a flight.
        </p>
        <p className="text-sm text-muted-foreground mb-8">
          The total number of miles shown here is indicative, for the entire journey for one passenger, and do not include taxes, fees, or any applicable promotional discounts.
        </p>

        {/* Mode Tabs */}
        <div className="grid grid-cols-3 mb-6 border border-border rounded-lg overflow-hidden">
          {(["earn", "redeem", "upgrade"] as CalcMode[]).map((m) => (
            <button
              key={m}
              onClick={() => { setMode(m); setCalculated(false); }}
              className={`py-3 text-xs font-bold uppercase tracking-wider transition-colors ${
                mode === m
                  ? "bg-primary text-primary-foreground"
                  : "bg-muted text-muted-foreground hover:bg-muted/80"
              }`}
            >
              {m === "earn" ? "Earn Reward Points" : m === "redeem" ? "Redeem Miles" : "Upgrade Flights"}
            </button>
          ))}
        </div>

        {/* Inputs */}
        <div className="bg-muted/30 border border-border rounded-lg p-6 mb-6">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 mb-4">
            <div>
              <p className="text-xs text-muted-foreground mb-1">From</p>
              <Select value={from} onValueChange={setFrom}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {cities.map(c => <SelectItem key={c.value} value={c.value}>{c.label}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div>
              <p className="text-xs text-muted-foreground mb-1">To</p>
              <Select value={to} onValueChange={setTo}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {cities.map(c => <SelectItem key={c.value} value={c.value}>{c.label}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="flex gap-0 border border-border rounded-md overflow-hidden self-end">
              <button
                onClick={() => setTripType("return")}
                className={`flex-1 py-2 text-xs font-medium ${tripType === "return" ? "bg-primary text-primary-foreground" : "bg-background text-muted-foreground"}`}
              >
                Return
              </button>
              <button
                onClick={() => setTripType("oneway")}
                className={`flex-1 py-2 text-xs font-medium ${tripType === "oneway" ? "bg-primary text-primary-foreground" : "bg-background text-muted-foreground"}`}
              >
                One-way
              </button>
            </div>
          </div>

          {(mode === "redeem" || mode === "upgrade") && (
            <div className="mb-4">
              <p className="text-xs text-muted-foreground mb-1">Class</p>
              <Select value={cabin} onValueChange={setCabin}>
                <SelectTrigger className="w-48"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {cabinClasses.map(c => <SelectItem key={c} value={c}>{c}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
          )}

          <div className="flex justify-end">
            <Button onClick={() => setCalculated(true)} className="bg-primary text-primary-foreground hover:bg-primary/90 font-bold uppercase tracking-wider px-8">
              Calculate
            </Button>
          </div>
        </div>

        {/* Results */}
        {calculated && (
          <div className="animate-fade-in">
            <h2 className="text-xl font-display font-bold text-primary mb-1">{fromLabel} to {toLabel}</h2>
            <p className="text-sm text-muted-foreground mb-4">Actual miles flown: <strong className="text-foreground">{actualMiles.toLocaleString()}</strong> miles</p>

            {mode === "earn" && (
              <>
                <div className="flex border-b border-border mb-0">
                  {cabinClasses.map((c) => (
                    <button
                      key={c}
                      onClick={() => setCabin(c)}
                      className={`px-4 py-2 text-xs font-medium uppercase ${
                        cabin === c ? "border-b-2 border-accent text-foreground" : "text-muted-foreground hover:text-foreground"
                      }`}
                    >
                      {c}
                    </button>
                  ))}
                </div>

                <div className="border border-border rounded-b-lg overflow-hidden">
                  <div className="grid grid-cols-2 bg-primary text-primary-foreground text-xs font-semibold">
                    <div className="p-3">Booking class</div>
                    <div className="p-3">SkyStar miles earned</div>
                  </div>
                  {(earnData[cabin] || []).map((row, i) => (
                    <div key={i} className={`grid grid-cols-2 text-sm ${i % 2 === 0 ? "bg-muted/30" : "bg-background"}`}>
                      <div className="p-3">
                        <p className="font-medium text-foreground">{row.classes}</p>
                        <p className="text-xs text-muted-foreground">{row.codes}</p>
                      </div>
                      <div className="p-3 text-foreground font-medium">{(tripType === "return" ? row.miles * 2 : row.miles).toLocaleString()} miles</div>
                    </div>
                  ))}
                </div>
                <p className="text-xs text-muted-foreground mt-4">
                  SkyStar Gold and Platinum members enjoy a 25% tier bonus on the actual miles flown (not applicable to Economy Class tickets in G, K, N, Q or V booking classes).
                </p>
              </>
            )}

            {mode === "redeem" && (
              <>
                <div className="border border-border rounded-lg overflow-hidden">
                  <div className="grid grid-cols-2 bg-primary text-primary-foreground text-xs font-semibold">
                    <div className="p-3">Award type</div>
                    <div className="p-3">SkyStar miles required</div>
                  </div>
                  {(redeemData[cabin] || []).map((row, i) => (
                    <div key={i} className={`grid grid-cols-2 text-sm ${i % 2 === 0 ? "bg-muted/30" : "bg-background"}`}>
                      <div className="p-3 text-foreground">{row.type}</div>
                      <div className="p-3 text-foreground font-medium">{(tripType === "return" ? row.miles * 2 : row.miles).toLocaleString()} miles</div>
                    </div>
                  ))}
                </div>
                <p className="text-xs text-muted-foreground mt-4">
                  The actual number of miles required for your booking may differ, depending on the combination of award types and cabin classes for your award itinerary.
                </p>
                <div className="flex items-center justify-end gap-3 mt-6 pt-4 border-t border-border">
                  <p className="text-sm font-medium text-foreground">Ready to redeem an award flight?</p>
                  <Button className="bg-primary text-primary-foreground hover:bg-primary/90 font-bold uppercase tracking-wider">Redeem Flight</Button>
                </div>
              </>
            )}

            {mode === "upgrade" && (
              <>
                {(rows || []).length === 0 ? (
                  <p className="text-sm text-muted-foreground py-6">No upgrade options available for this cabin class.</p>
                ) : (
                  <div className="border border-border rounded-lg overflow-hidden">
                    <div className="grid grid-cols-3 bg-primary text-primary-foreground text-xs font-semibold">
                      <div className="p-3">Class</div>
                      <div className="p-3">Online</div>
                      <div className="p-3">Airport</div>
                    </div>
                    {(rows || []).map((row, i) => (
                      <div key={i} className={`grid grid-cols-3 text-sm ${i % 2 === 0 ? "bg-muted/30" : "bg-background"}`}>
                        <div className="p-3 text-foreground">{row.type}</div>
                        <div className="p-3 text-foreground font-medium">{(tripType === "return" ? row.miles * 2 : row.miles).toLocaleString()}</div>
                        <div className="p-3 text-foreground font-medium">{(tripType === "return" ? Math.round(row.miles * 2.5) : Math.round(row.miles * 1.3)).toLocaleString()}</div>
                      </div>
                    ))}
                  </div>
                )}
                <div className="flex items-center justify-end gap-3 mt-6 pt-4 border-t border-border">
                  <p className="text-sm font-medium text-foreground">Ready to upgrade?</p>
                  <Button className="bg-accent text-accent-foreground hover:bg-gold-light font-bold uppercase tracking-wider">Upgrade</Button>
                </div>
              </>
            )}

            {mode === "earn" && (
              <div className="flex items-center justify-end gap-3 mt-6 pt-4 border-t border-border">
                <p className="text-sm font-medium text-foreground">Ready to start earning miles?</p>
                <Link to="/book-flights">
                  <Button className="bg-primary text-primary-foreground hover:bg-primary/90 font-bold uppercase tracking-wider">Book Now</Button>
                </Link>
              </div>
            )}

            <p className="text-xs text-sapphire-light mt-4 hover:underline cursor-pointer">› Terms and conditions</p>
          </div>
        )}
      </main>

      <Footer />
    </div>
  );
}
