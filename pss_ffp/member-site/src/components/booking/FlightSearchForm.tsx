import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Checkbox } from "@/components/ui/checkbox";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Calendar } from "@/components/ui/calendar";
import { cn } from "@/lib/utils";
import { format } from "date-fns";
import {
  Plane, ArrowRightLeft, Search, Calendar as CalendarIcon,
  Users, Clock, Package, ClipboardCheck, Plus, Minus, ChevronDown, X,
} from "lucide-react";

const searchTabs = [
  { label: "Book a flight", icon: Plane },
  { label: "Stopover / Packages", icon: Package },
  { label: "Manage / Check in", icon: ClipboardCheck },
  { label: "Flight status", icon: Clock },
];

const airportList = [
  { city: "Dhaka", country: "Bangladesh", airport: "Hazrat Shahjalal International Airport", code: "DAC" },
  { city: "Singapore", country: "Singapore", airport: "Changi Airport", code: "SIN" },
  { city: "Dubai", country: "UAE", airport: "Dubai International Airport", code: "DXB" },
  { city: "Bangkok", country: "Thailand", airport: "Suvarnabhumi Airport", code: "BKK" },
  { city: "Kuala Lumpur", country: "Malaysia", airport: "KL International Airport", code: "KUL" },
  { city: "Cox's Bazar", country: "Bangladesh", airport: "Cox's Bazar Airport", code: "CXB" },
  { city: "London", country: "United Kingdom", airport: "Heathrow Airport", code: "LHR" },
  { city: "New York", country: "USA", airport: "John F. Kennedy International Airport", code: "JFK" },
  { city: "Kolkata", country: "India", airport: "Netaji Subhas Chandra Bose Airport", code: "CCU" },
  { city: "Delhi", country: "India", airport: "Indira Gandhi International Airport", code: "DEL" },
  { city: "Mumbai", country: "India", airport: "Chhatrapati Shivaji Airport", code: "BOM" },
  { city: "Tokyo", country: "Japan", airport: "Narita International Airport", code: "NRT" },
  { city: "Hong Kong", country: "China", airport: "Hong Kong International Airport", code: "HKG" },
  { city: "Sydney", country: "Australia", airport: "Kingsford Smith Airport", code: "SYD" },
  { city: "Doha", country: "Qatar", airport: "Hamad International Airport", code: "DOH" },
  { city: "Istanbul", country: "Turkey", airport: "Istanbul Airport", code: "IST" },
];

interface FlightSearchFormProps {
  tripType: string;
  setTripType: (v: string) => void;
  from: string;
  setFrom: (v: string) => void;
  to: string;
  setTo: (v: string) => void;
  departDate: string;
  setDepartDate: (v: string) => void;
  returnDate: string;
  setReturnDate: (v: string) => void;
  passengers: string;
  setPassengers: (v: string) => void;
  cabinClass: string;
  setCabinClass: (v: string) => void;
  paymentType: string;
  setPaymentType: (v: string) => void;
  onSearch: () => void;
}

function AirportDropdown({ value, onChange, placeholder, label }: {
  value: string; onChange: (v: string) => void; placeholder: string; label: string;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const filtered = airportList.filter(a =>
    `${a.city} ${a.country} ${a.airport} ${a.code}`.toLowerCase().includes(query.toLowerCase())
  );

  const displayValue = value || placeholder;

  return (
    <div className="relative flex-1 min-w-0">
      <span className="text-[11px] font-medium text-muted-foreground uppercase tracking-wide">{label}</span>
      <button
        onClick={() => setOpen(!open)}
        className="block w-full text-left text-sm font-semibold text-foreground mt-0.5 hover:text-primary transition-colors truncate"
      >
        {displayValue}
      </button>
      {open && (
        <div className="absolute top-full left-0 z-50 mt-1 w-80 bg-popover border border-border rounded-lg shadow-xl max-h-72 overflow-hidden">
          <div className="p-3 border-b border-border">
            <Input
              placeholder="From"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              className="h-9 text-sm"
              autoFocus
            />
            <p className="text-xs text-primary mt-2 font-medium">All Airports</p>
          </div>
          <div className="overflow-y-auto max-h-52">
            {filtered.map((airport) => (
              <button
                key={airport.code}
                onClick={() => { onChange(`${airport.city} (${airport.code})`); setOpen(false); setQuery(""); }}
                className={cn(
                  "w-full text-left px-3 py-2.5 hover:bg-muted transition-colors flex items-center gap-3",
                  value === `${airport.city} (${airport.code})` && "bg-primary/10"
                )}
              >
                <Plane className="h-4 w-4 text-accent shrink-0 -rotate-45" />
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-semibold text-foreground">{airport.city}, {airport.country}</p>
                  <p className="text-xs text-muted-foreground truncate">{airport.airport}</p>
                </div>
                <span className="text-xs font-mono text-muted-foreground bg-muted px-1.5 py-0.5 rounded">{airport.code}</span>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

interface MultiCityLeg {
  from: string;
  to: string;
  date: Date | undefined;
}

export function FlightSearchForm({
  tripType, setTripType, from, setFrom, to, setTo,
  departDate, setDepartDate, returnDate, setReturnDate,
  passengers, setPassengers, cabinClass, setCabinClass,
  paymentType, setPaymentType, onSearch,
}: FlightSearchFormProps) {
  const [activeTab, setActiveTab] = useState(0);
  const [depDate, setDepDate] = useState<Date | undefined>(departDate ? new Date(departDate) : undefined);
  const [retDate, setRetDate] = useState<Date | undefined>(returnDate ? new Date(returnDate) : undefined);
  const [paxCount, setPaxCount] = useState(parseInt(passengers) || 1);
  const [cabinOpen, setCabinOpen] = useState(false);
  const [multiLegs, setMultiLegs] = useState<MultiCityLeg[]>([
    { from: from || "Dhaka (DAC)", to: to || "Singapore (SIN)", date: depDate },
    { from: to || "Singapore (SIN)", to: "", date: undefined },
  ]);

  const handleSwapCities = () => {
    const tmp = from;
    setFrom(to);
    setTo(tmp);
  };

  const handlePaxChange = (delta: number) => {
    const next = Math.max(1, Math.min(9, paxCount + delta));
    setPaxCount(next);
    setPassengers(String(next));
  };

  const handleDepDateSelect = (d: Date | undefined) => {
    setDepDate(d);
    if (d) setDepartDate(format(d, "yyyy-MM-dd"));
  };

  const handleRetDateSelect = (d: Date | undefined) => {
    setRetDate(d);
    if (d) setReturnDate(format(d, "yyyy-MM-dd"));
  };

  const cabinOptions = ["Economy", "Premium Economy", "Business"];

  const addMultiLeg = () => {
    if (multiLegs.length < 5) {
      setMultiLegs([...multiLegs, { from: "", to: "", date: undefined }]);
    }
  };

  const removeMultiLeg = (idx: number) => {
    if (multiLegs.length > 2) {
      setMultiLegs(multiLegs.filter((_, i) => i !== idx));
    }
  };

  const updateMultiLeg = (idx: number, field: keyof MultiCityLeg, value: string | Date | undefined) => {
    const updated = [...multiLegs];
    (updated[idx] as any)[field] = value;
    setMultiLegs(updated);
  };

  return (
    <main className="flex-1 max-w-5xl mx-auto px-4 py-10 w-full">
      {/* Tabs — active tab is sapphire blue with rounded top, yellow bottom accent */}
      <div className="flex items-end border-b-[3px] border-accent">
        {searchTabs.map((tab, i) => (
          <button
            key={tab.label}
            onClick={() => setActiveTab(i)}
            className={cn(
              "flex items-center gap-2 px-5 py-3 text-sm font-medium transition-colors relative",
              i === activeTab
                ? "bg-sapphire text-white rounded-t-lg -mb-[3px] border-b-[3px] border-accent"
                : "text-muted-foreground hover:text-foreground"
            )}
          >
            <tab.icon className="h-4 w-4" />
            {tab.label}
          </button>
        ))}
      </div>

      {/* Greeting bar */}
      <div className="bg-accent/10 border border-accent/30 px-5 py-3 flex items-center gap-3">
        <span className="text-sm font-semibold text-foreground">Hi, where would you like to go?</span>
        <span className="bg-primary text-primary-foreground text-[10px] font-bold px-3 py-1 rounded-full">
          ✦ Discover with AI
        </span>
      </div>

      {/* Search Form Card */}
      <div className="border border-border bg-card rounded-b-lg p-6">
        {/* Trip type */}
        <RadioGroup
          value={tripType}
          onValueChange={(v) => { setTripType(v); }}
          className="flex gap-6 mb-5"
        >
          {[
            { value: "return", label: "Return" },
            { value: "oneway", label: "One way" },
            { value: "multi", label: "Multi-city" },
          ].map((opt) => (
            <div key={opt.value} className="flex items-center space-x-2">
              <RadioGroupItem value={opt.value} id={`trip-${opt.value}`} />
              <Label htmlFor={`trip-${opt.value}`} className="text-sm cursor-pointer font-medium">
                {opt.label}
              </Label>
            </div>
          ))}
        </RadioGroup>

        {tripType !== "multi" ? (
          /* ============ SINGLE ROW — all fields in one line ============ */
          <div className="flex items-end gap-2 mb-5">
            {/* From */}
            <div className="flex-[2] min-w-0 border-b border-border pb-1">
              <AirportDropdown value={from} onChange={setFrom} placeholder="Departing from" label="From" />
            </div>

            {/* Swap */}
            <button
              onClick={handleSwapCities}
              className="mb-1 bg-muted rounded-full p-1.5 hover:bg-accent/30 transition-colors shrink-0"
            >
              <ArrowRightLeft className="h-4 w-4 text-muted-foreground" />
            </button>

            {/* To */}
            <div className="flex-[2] min-w-0 border-b border-border pb-1">
              <AirportDropdown value={to} onChange={setTo} placeholder="Arriving at" label="To" />
            </div>

            {/* Divider */}
            <div className="w-px h-10 bg-border shrink-0" />

            {/* Departure Date */}
            <div className="flex-[1.5] min-w-0">
              <span className="text-[11px] font-medium text-muted-foreground uppercase tracking-wide">Departure</span>
              <Popover>
                <PopoverTrigger asChild>
                  <button className="flex items-center gap-1.5 mt-0.5 text-sm font-semibold text-foreground hover:text-primary w-full border-b border-border pb-1">
                    <CalendarIcon className="h-4 w-4 text-muted-foreground shrink-0" />
                    <span className="truncate">{depDate ? format(depDate, "dd MMM yyyy") : "Select"}</span>
                  </button>
                </PopoverTrigger>
                <PopoverContent className="w-auto p-0" align="start">
                  <div className="flex">
                    <div>
                      <p className="px-3 pt-2 text-xs font-medium text-muted-foreground">Departure</p>
                      <Calendar
                        mode="single"
                        selected={depDate}
                        onSelect={handleDepDateSelect}
                        disabled={(d) => d < new Date()}
                        className="p-3 pointer-events-auto"
                      />
                    </div>
                    {tripType === "return" && (
                      <div className="border-l border-border">
                        <p className="px-3 pt-2 text-xs font-medium text-muted-foreground">Return</p>
                        <Calendar
                          mode="single"
                          selected={retDate}
                          onSelect={handleRetDateSelect}
                          disabled={(d) => d < (depDate || new Date())}
                          className="p-3 pointer-events-auto"
                        />
                      </div>
                    )}
                  </div>
                </PopoverContent>
              </Popover>
            </div>

            {/* Return Date (only for return trips) */}
            {tripType === "return" && (
              <>
                <div className="w-px h-10 bg-border shrink-0" />
                <div className="flex-[1.5] min-w-0">
                  <span className="text-[11px] font-medium text-muted-foreground uppercase tracking-wide">Return</span>
                  <Popover>
                    <PopoverTrigger asChild>
                      <button className="flex items-center gap-1.5 mt-0.5 text-sm font-semibold text-foreground hover:text-primary w-full border-b border-border pb-1">
                        <CalendarIcon className="h-4 w-4 text-muted-foreground shrink-0" />
                        <span className="truncate">{retDate ? format(retDate, "dd MMM yyyy") : "Select"}</span>
                      </button>
                    </PopoverTrigger>
                    <PopoverContent className="w-auto p-0" align="start">
                      <Calendar
                        mode="single"
                        selected={retDate}
                        onSelect={handleRetDateSelect}
                        disabled={(d) => d < (depDate || new Date())}
                        className="p-3 pointer-events-auto"
                      />
                    </PopoverContent>
                  </Popover>
                </div>
              </>
            )}

            {/* Divider */}
            <div className="w-px h-10 bg-border shrink-0" />

            {/* Passengers */}
            <div className="flex-1 min-w-0">
              <span className="text-[11px] font-medium text-muted-foreground uppercase tracking-wide">Passengers</span>
              <div className="flex items-center gap-1 mt-0.5 border-b border-border pb-1">
                <button
                  onClick={() => handlePaxChange(-1)}
                  disabled={paxCount <= 1}
                  className="w-7 h-7 rounded bg-sapphire/10 border border-sapphire/30 flex items-center justify-center text-sapphire hover:bg-sapphire/20 disabled:opacity-30 transition-colors shrink-0"
                >
                  <Minus className="h-3.5 w-3.5" />
                </button>
                <span className="w-8 h-7 flex items-center justify-center text-sm font-bold bg-sapphire text-white rounded shrink-0">{paxCount}</span>
                <button
                  onClick={() => handlePaxChange(1)}
                  disabled={paxCount >= 9}
                  className="w-7 h-7 rounded bg-sapphire/10 border border-sapphire/30 flex items-center justify-center text-sapphire hover:bg-sapphire/20 disabled:opacity-30 transition-colors shrink-0"
                >
                  <Plus className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>

            {/* Divider */}
            <div className="w-px h-10 bg-border shrink-0" />

            {/* Cabin Class */}
            <div className="relative flex-1 min-w-0">
              <span className="text-[11px] font-medium text-muted-foreground uppercase tracking-wide">Cabin</span>
              <button
                onClick={() => setCabinOpen(!cabinOpen)}
                className="flex items-center gap-1 mt-0.5 text-sm font-semibold text-foreground hover:text-primary w-full border-b border-border pb-1"
              >
                <span className="capitalize truncate">{cabinClass === "premium" ? "Premium" : cabinClass}</span>
                <ChevronDown className="h-3 w-3 shrink-0 ml-auto" />
              </button>
              {cabinOpen && (
                <div className="absolute top-full left-0 z-50 mt-1 w-48 bg-popover border border-border rounded-lg shadow-lg">
                  {cabinOptions.map((opt) => {
                    const val = opt === "Premium Economy" ? "premium" : opt.toLowerCase();
                    return (
                      <button
                        key={val}
                        onClick={() => { setCabinClass(val); setCabinOpen(false); }}
                        className={cn(
                          "w-full text-left px-3 py-2 text-sm hover:bg-muted transition-colors",
                          cabinClass === val && "bg-primary/10 text-primary font-medium"
                        )}
                      >
                        {opt}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        ) : (
          /* ============ MULTI-CITY LAYOUT ============ */
          <div className="space-y-3 mb-5">
            {multiLegs.map((leg, idx) => (
              <div key={idx} className="flex items-end gap-2 bg-muted/30 rounded-lg p-3">
                <span className="text-xs font-bold text-muted-foreground w-5 pt-5">{idx + 1}.</span>
                <div className="flex-[2] min-w-0 border-b border-border pb-1">
                  <AirportDropdown value={leg.from} onChange={(v) => updateMultiLeg(idx, "from", v)} placeholder="From" label="From" />
                </div>
                <div className="flex-[2] min-w-0 border-b border-border pb-1">
                  <AirportDropdown value={leg.to} onChange={(v) => updateMultiLeg(idx, "to", v)} placeholder="To" label="To" />
                </div>
                <div className="flex-[1.5] min-w-0">
                  <span className="text-[11px] font-medium text-muted-foreground uppercase tracking-wide">Date</span>
                  <Popover>
                    <PopoverTrigger asChild>
                      <button className="flex items-center gap-1.5 mt-0.5 text-sm font-semibold text-foreground hover:text-primary w-full border-b border-border pb-1">
                        <CalendarIcon className="h-4 w-4 text-muted-foreground" />
                        {leg.date ? format(leg.date, "dd MMM yyyy") : "Select date"}
                      </button>
                    </PopoverTrigger>
                    <PopoverContent className="w-auto p-0" align="start">
                      <Calendar
                        mode="single"
                        selected={leg.date}
                        onSelect={(d) => updateMultiLeg(idx, "date", d)}
                        disabled={(d) => d < new Date()}
                        className="p-3 pointer-events-auto"
                      />
                    </PopoverContent>
                  </Popover>
                </div>
                {multiLegs.length > 2 && (
                  <button onClick={() => removeMultiLeg(idx)} className="mb-1 p-1 rounded-full hover:bg-destructive/10 text-destructive transition-colors">
                    <X className="h-4 w-4" />
                  </button>
                )}
              </div>
            ))}
            <button
              onClick={addMultiLeg}
              disabled={multiLegs.length >= 5}
              className="flex items-center gap-1 text-sm font-medium text-primary hover:text-primary/80 disabled:opacity-40 transition-colors"
            >
              <Plus className="h-4 w-4" /> Add another city
            </button>

            {/* Pax + Cabin for multi */}
            <div className="flex items-end gap-4 pt-2">
              <div className="min-w-[130px]">
                <span className="text-[11px] font-medium text-muted-foreground uppercase tracking-wide">Passengers</span>
                <div className="flex items-center gap-1.5 mt-0.5 border-b border-border pb-1">
                  <button onClick={() => handlePaxChange(-1)} disabled={paxCount <= 1} className="w-6 h-6 rounded border border-border flex items-center justify-center text-muted-foreground hover:bg-muted disabled:opacity-30 transition-colors">
                    <Minus className="h-3 w-3" />
                  </button>
                  <span className="text-sm font-semibold min-w-[20px] text-center">{paxCount}</span>
                  <button onClick={() => handlePaxChange(1)} disabled={paxCount >= 9} className="w-6 h-6 rounded border border-border flex items-center justify-center text-muted-foreground hover:bg-muted disabled:opacity-30 transition-colors">
                    <Plus className="h-3 w-3" />
                  </button>
                  <Users className="h-4 w-4 text-muted-foreground ml-0.5" />
                </div>
              </div>
              <div className="relative min-w-[140px]">
                <span className="text-[11px] font-medium text-muted-foreground uppercase tracking-wide">Cabin</span>
                <button
                  onClick={() => setCabinOpen(!cabinOpen)}
                  className="flex items-center gap-1 mt-0.5 text-sm font-semibold text-foreground hover:text-primary w-full border-b border-border pb-1"
                >
                  <span className="capitalize">{cabinClass === "premium" ? "Premium Economy" : cabinClass}</span>
                  <ChevronDown className="h-3 w-3 ml-auto" />
                </button>
                {cabinOpen && (
                  <div className="absolute top-full left-0 z-50 mt-1 w-48 bg-popover border border-border rounded-lg shadow-lg">
                    {cabinOptions.map((opt) => {
                      const val = opt === "Premium Economy" ? "premium" : opt.toLowerCase();
                      return (
                        <button
                          key={val}
                          onClick={() => { setCabinClass(val); setCabinOpen(false); }}
                          className={cn(
                            "w-full text-left px-3 py-2 text-sm hover:bg-muted transition-colors",
                            cabinClass === val && "bg-primary/10 text-primary font-medium"
                          )}
                        >
                          {opt}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}


        {/* Bottom row */}
        <div className="flex items-center justify-between flex-wrap gap-3">
          <div className="flex items-center gap-4">
            <div className="flex items-center gap-2">
              <Checkbox id="book-miles" checked={paymentType === "miles"} onCheckedChange={(c) => setPaymentType(c ? "miles" : "cash")} />
              <Label htmlFor="book-miles" className="text-sm text-muted-foreground cursor-pointer">
                Book using Miles
              </Label>
            </div>
          </div>

          <div className="flex items-center gap-4">
            <button className="text-sm text-primary font-medium hover:underline">
              + Add a promo code
            </button>
            <Button
              onClick={onSearch}
              className="bg-accent text-accent-foreground hover:bg-accent/90 font-semibold text-xs px-6 h-8 rounded-full"
            >
              <Search className="h-3.5 w-3.5 mr-1" /> Search
            </Button>
          </div>
        </div>
      </div>
    </main>
  );
}
