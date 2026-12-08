import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Plane, ChevronLeft, ChevronRight, ChevronDown, ChevronUp, TrendingUp, LayoutGrid, X, Wifi } from "lucide-react";
import { useState } from "react";
import upgradeImg from "@/assets/booking-upgrade-premium.jpg";
import { FlightPriceCalendar } from "@/components/booking/FlightPriceCalendar";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";

const dates = [
  { day: "Mon 09 Mar", miles: "45,000", cash: "BDT 32,500" },
  { day: "Tue 10 Mar", miles: "37,500", cash: "BDT 28,000" },
  { day: "Wed 11 Mar", miles: "45,000", cash: "BDT 32,500" },
  { day: "Thu 12 Mar", miles: "45,000", cash: "BDT 34,000" },
  { day: "Fri 13 Mar", miles: "45,000", cash: "BDT 36,500" },
  { day: "Sat 14 Mar", miles: "37,500", cash: "BDT 28,000" },
  { day: "Sun 15 Mar", miles: "45,000", cash: "BDT 32,500" },
];

const AIRLINE = "US-Bangla Airlines";

const flights = [
  {
    dep: "07:25", depCode: "DAC", depDate: "11 Mar 2026",
    depCity: "Hazrat Shahjalal Intl", depTerminal: "Terminal 1",
    arr: "11:05", arrCode: "SIN", arrDate: "11 Mar 2026",
    arrCity: "Changi Airport", arrTerminal: "Terminal 3",
    duration: "3h 40m", stops: "Non-stop",
    flight: "BS345", aircraft: "Boeing 787-10", airline: AIRLINE,
    meal: "Meal included",
    economy: { miles: "45,000", cash: "BDT 32,500" }, premium: null,
  },
  {
    dep: "10:00", depCode: "DAC", depDate: "11 Mar 2026",
    depCity: "Hazrat Shahjalal Intl", depTerminal: "Terminal 1",
    arr: "13:50", arrCode: "SIN", arrDate: "11 Mar 2026",
    arrCity: "Changi Airport", arrTerminal: "Terminal 1",
    duration: "3h 50m", stops: "Non-stop",
    flight: "BS447", aircraft: "Airbus A321neo", airline: AIRLINE,
    meal: "Meal on purchase",
    economy: { miles: "45,000", cash: "BDT 30,000" }, premium: null,
  },
  {
    dep: "12:05", depCode: "DAC", depDate: "11 Mar 2026",
    depCity: "Hazrat Shahjalal Intl", depTerminal: "Terminal 1",
    arr: "16:00", arrCode: "SIN", arrDate: "11 Mar 2026",
    arrCity: "Changi Airport", arrTerminal: "Terminal 2",
    duration: "3h 55m", stops: "Non-stop",
    flight: "BS512", aircraft: "Boeing 737-800", airline: AIRLINE,
    meal: "Meal included",
    economy: { miles: "45,000", cash: "BDT 33,000" }, premium: { miles: "45,000", cash: "BDT 48,000" },
  },
  {
    dep: "02:10", depCode: "DAC", depDate: "11 Mar 2026",
    depCity: "Hazrat Shahjalal Intl", depTerminal: "Terminal 1",
    arr: "18:45", arrCode: "SIN", arrDate: "11 Mar 2026",
    arrCity: "Changi Airport", arrTerminal: "Terminal 3",
    duration: "16h 35m", stops: "2 stops via KUL, CGK",
    flight: "BS211 · BS603 · BS901", aircraft: "Boeing 737-800", airline: AIRLINE,
    meal: "Meal included",
    segments: [
      {
        dep: "02:10", depCode: "DAC", depDate: "11 Mar 2026",
        depCity: "Hazrat Shahjalal Intl", depTerminal: "Terminal 1",
        arr: "07:50", arrCode: "KUL", arrDate: "11 Mar 2026",
        arrCity: "Kuala Lumpur Intl", arrTerminal: "Terminal 1",
        duration: "4h 40m", flight: "BS211", aircraft: "Boeing 737-800",
        airline: AIRLINE, meal: "Meal included",
      },
      { connect: "Connect at KUL", connectDuration: "3h 10m" },
      {
        dep: "11:00", depCode: "KUL", depDate: "11 Mar 2026",
        depCity: "Kuala Lumpur Intl", depTerminal: "Terminal 1",
        arr: "12:20", arrCode: "CGK", arrDate: "11 Mar 2026",
        arrCity: "Soekarno-Hatta Intl", arrTerminal: "Terminal 2",
        duration: "1h 20m", flight: "BS603", aircraft: "Airbus A321neo",
        airline: AIRLINE, meal: "Meal on purchase",
      },
      { connect: "Connect at CGK", connectDuration: "4h 45m" },
      {
        dep: "17:05", depCode: "CGK", depDate: "11 Mar 2026",
        depCity: "Soekarno-Hatta Intl", depTerminal: "Terminal 2",
        arr: "18:45", arrCode: "SIN", arrDate: "11 Mar 2026",
        arrCity: "Changi Airport", arrTerminal: "Terminal 3",
        duration: "1h 40m", flight: "BS901", aircraft: "Boeing 737-800",
        airline: AIRLINE, meal: "Meal on purchase",
      },
    ],
    economy: { miles: "45,000", cash: "BDT 32,500" }, premium: { miles: "75,000", cash: "BDT 55,000" },
  },
  {
    dep: "13:40", depCode: "DAC", depDate: "11 Mar 2026",
    depCity: "Hazrat Shahjalal Intl", depTerminal: "Terminal 1",
    arr: "17:25", arrCode: "SIN", arrDate: "11 Mar 2026",
    arrCity: "Changi Airport", arrTerminal: "Terminal 1",
    duration: "3h 45m", stops: "Non-stop",
    flight: "BS678", aircraft: "Airbus A330-300", airline: AIRLINE,
    meal: "Meal included",
    economy: { miles: "45,000", cash: "BDT 34,500" }, premium: { miles: "45,000", cash: "BDT 52,000" },
  },
];

const fareClasses = [
  {
    name: "Light", color: "border-sky", recommended: false,
    seat: "Reserve seat For a fee", baggage: "Cabin 1pc, 7kg", checkin: "1 pc, 23kg",
    points: 16, miles: 1600, upgrade: "Not eligible",
    changeFee: "USD 60 + fare diff", cancelFee: "USD 100", standby: "Not available",
  },
  {
    name: "Essential", color: "border-accent", recommended: true,
    seat: "Regular seat Free of charge", baggage: "Cabin 1pc, 7kg", checkin: "2 pcs, 23kg each",
    points: 20, miles: 2000, upgrade: "Eligible",
    changeFee: "USD 50 + fare diff", cancelFee: "USD 75", standby: "Not available",
  },
  {
    name: "Flex", color: "border-primary", recommended: false,
    seat: "Extra legroom Free of charge", baggage: "Cabin 1pc, 7kg", checkin: "2 pcs, 23kg each",
    points: 40, miles: 4000, upgrade: "Eligible",
    changeFee: "Free of charge", cancelFee: "USD 50", standby: "Available",
  },
];

interface FlightResultsStepProps {
  from: string;
  to: string;
  paymentType: string;
  onSelectFlight: (flightIndex: number, fareClass: string) => void;
}

export function FlightResultsStep({ from, to, paymentType, onSelectFlight }: FlightResultsStepProps) {
  const [selectedDate, setSelectedDate] = useState(2);
  const [expandedFlight, setExpandedFlight] = useState<number | null>(null);
  const [detailsFlight, setDetailsFlight] = useState<number | null>(null);
  const [sortBy, setSortBy] = useState("Recommended");
  const [priceDialog, setPriceDialog] = useState<"dates" | "graph" | null>(null);

  const sortOptions = ["Recommended", "Departure time", "Arrival time", "Duration", "Fare"];

  const toggleDetails = (i: number, e: React.MouseEvent) => {
    e.stopPropagation();
    setDetailsFlight(detailsFlight === i ? null : i);
  };

  return (
    <div className="max-w-7xl mx-auto px-4 py-8">
      <p className="text-sm text-muted-foreground font-semibold mb-1">Departing flight</p>
      <h2 className="text-2xl font-display font-bold text-foreground mb-1">{from} to {to}</h2>
      <p className="text-xs text-muted-foreground mb-6">
        Price displayed is the <strong>round trip fare per adult</strong> and includes taxes/fees/charges.
      </p>

      {/* Date carousel */}
      <div className="flex items-center gap-1 mb-4 overflow-x-auto">
        <button className="p-2 text-muted-foreground hover:text-foreground">
          <ChevronLeft className="h-4 w-4" />
        </button>
        {dates.map((d, i) => (
          <button
            key={d.day}
            onClick={() => setSelectedDate(i)}
            className={`px-4 py-2 text-xs text-center rounded min-w-[100px] transition-colors ${
              i === selectedDate
                ? "bg-primary text-primary-foreground font-bold"
                : "bg-muted hover:bg-muted/80 text-foreground"
            }`}
          >
            <p className="font-medium">{d.day}</p>
            <p className="text-[10px] opacity-80 mt-0.5">
              {paymentType === "cash" ? d.cash : `✈ ${d.miles}`}
            </p>
          </button>
        ))}
        <button className="p-2 text-muted-foreground hover:text-foreground">
          <ChevronRight className="h-4 w-4" />
        </button>
      </div>

      {/* Track prices / Date grid / Price graph toolbar */}
      {(paymentType === "miles" || paymentType === "cash+miles") && (
        <div className="flex items-center justify-between border border-border rounded-lg px-4 py-2 mb-5 bg-card">
          <div className="flex items-center gap-4 text-sm">
            <div className="flex items-center gap-2">
              <TrendingUp className="h-4 w-4 text-primary" />
              <span className="font-medium text-foreground">Track prices</span>
              <span className="text-xs border border-border rounded-full w-4 h-4 flex items-center justify-center text-muted-foreground cursor-default">i</span>
              <span className="flex items-center gap-1.5 bg-muted border border-border rounded-full px-2.5 py-0.5 text-xs text-primary font-medium">
                {dates[selectedDate]?.day || "Mar 11"}
                <button className="text-muted-foreground hover:text-foreground ml-0.5">
                  <X className="h-3 w-3" />
                </button>
              </span>
            </div>
            <div className="w-px h-5 bg-border" />
            <div className="flex items-center gap-1.5">
              <span className="text-xs text-muted-foreground">Any dates</span>
              <span className="flex items-center gap-1.5 bg-muted border border-border rounded-full px-2.5 py-0.5 text-xs text-muted-foreground">
                Any dates
                <button className="hover:text-foreground ml-0.5">
                  <X className="h-3 w-3" />
                </button>
              </span>
            </div>
          </div>
          <div className="flex items-center gap-1">
            <button
              onClick={() => setPriceDialog("dates")}
              className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-primary hover:bg-primary/10 rounded-md transition-colors"
            >
              <LayoutGrid className="h-4 w-4" />
              Date grid
            </button>
            <div className="w-px h-5 bg-border mx-1" />
            <button
              onClick={() => setPriceDialog("graph")}
              className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-primary hover:bg-primary/10 rounded-md transition-colors"
            >
              <TrendingUp className="h-4 w-4" />
              Price graph
            </button>
          </div>
        </div>
      )}

      {/* Date Grid / Price Graph Dialog */}
      <Dialog open={priceDialog !== null} onOpenChange={(open) => !open && setPriceDialog(null)}>
        <DialogContent className="max-w-4xl w-full p-0 gap-0 overflow-hidden">
          <DialogHeader className="px-6 pt-5 pb-2 pr-12">
            <DialogTitle className="text-base font-semibold">
              {priceDialog === "dates" ? "Date Grid" : "Price Graph"}
            </DialogTitle>
          </DialogHeader>
          <div className="px-6 pb-6">
            <FlightPriceCalendar paymentType={paymentType} defaultTab={priceDialog ?? "dates"} />
          </div>
        </DialogContent>
      </Dialog>

      {/* Sort bar */}
      <div className="flex items-center gap-2 text-xs text-muted-foreground mb-3 flex-wrap">
        <span className="font-medium">Sort by:</span>
        {sortOptions.map((s) => (
          <button
            key={s}
            onClick={() => setSortBy(s)}
            className={`hover:text-foreground transition-colors ${sortBy === s ? "font-semibold text-foreground underline underline-offset-2" : ""}`}
          >
            {s}
          </button>
        ))}
        <span className="ml-auto text-[10px] text-accent font-medium flex items-center gap-1">
          ▲ Lowest price
        </span>
      </div>

      {/* Table Header */}
      <div className="flex border border-border rounded-t overflow-hidden mb-0">
        <div className="flex-1 flex items-center gap-4 px-4 py-2 bg-muted/40">
          <p className="text-xs font-semibold text-foreground">{flights.length} flights found</p>
          <button className="flex items-center gap-1 text-xs text-primary font-medium">
            Filter <ChevronDown className="h-3 w-3" />
          </button>
        </div>
        <div className="flex">
          <div className="w-44 px-4 py-2 bg-primary text-primary-foreground text-xs font-semibold text-center">Economy</div>
          <div className="w-44 px-4 py-2 bg-sapphire-dark text-white text-xs font-semibold text-center">Premium Economy</div>
        </div>
      </div>

      {/* Flight rows */}
      <div className="border border-t-0 border-border rounded-b overflow-hidden">
        {flights.map((f, i) => (
          <div key={i} className="border-b border-border last:border-b-0">
            {/* Main row */}
            <div
              className={`flex items-stretch hover:bg-muted/20 transition-colors cursor-pointer ${expandedFlight === i ? "bg-muted/10" : ""}`}
              onClick={() => setExpandedFlight(expandedFlight === i ? null : i)}
            >
              {/* Flight info */}
              <div className="flex-1 flex items-center gap-4 px-4 py-3">
                {/* Dep time */}
                <div className="min-w-[56px]">
                  <p className="text-xl font-display font-bold text-foreground leading-tight">{f.dep}</p>
                  <p className="text-xs font-semibold text-foreground">{f.depCode}</p>
                </div>

                {/* Route line */}
                <div className="flex flex-col items-center flex-1 min-w-[100px]">
                  <p className="text-[10px] text-muted-foreground">{f.duration}</p>
                  <div className="flex items-center gap-1 w-full my-1">
                    <div className="flex-1 h-px bg-border" />
                    {f.stops !== "Non-stop" && <div className="w-1.5 h-1.5 rounded-full bg-muted-foreground" />}
                    <Plane className="h-3 w-3 text-foreground rotate-90" />
                  </div>
                  <p className="text-[10px] text-muted-foreground">{f.stops}</p>
                </div>

                {/* Arr time */}
                <div className="min-w-[56px]">
                  <p className="text-xl font-display font-bold text-foreground leading-tight">{f.arr}</p>
                  <p className="text-xs font-semibold text-foreground">{f.arrCode}</p>
                </div>

                {/* Flight details */}
                <div className="flex-1 min-w-[160px]">
                  <div className="flex items-center gap-1 flex-wrap">
                    <span className="text-xs font-medium text-foreground">{f.airline.split(" ").slice(0, 2).join(" ")}·</span>
                    <span className="text-xs text-muted-foreground">{f.flight}</span>
                    <Wifi className="h-3 w-3 text-muted-foreground" />
                  </div>
                  <p className="text-[11px] text-muted-foreground">{f.aircraft}</p>
                  <button
                    onClick={(e) => toggleDetails(i, e)}
                    className="flex items-center gap-0.5 text-[11px] text-primary font-medium mt-1 hover:underline"
                  >
                    {detailsFlight === i ? (
                      <>Hide details <ChevronUp className="h-3 w-3" /></>
                    ) : (
                      <>More details <ChevronDown className="h-3 w-3" /></>
                    )}
                  </button>
                </div>
              </div>

              {/* Economy price cell */}
              <div
                className={`w-44 flex flex-col items-center justify-center border-l border-border px-3 py-3 transition-colors ${
                  expandedFlight === i ? "bg-primary/10" : "hover:bg-primary/5"
                }`}
              >
                <p className="text-[10px] text-primary font-medium">From</p>
                <p className="text-sm font-bold text-foreground mt-0.5">
                  {paymentType === "cash" ? f.economy.cash : `✈ ${f.economy.miles}`}
                </p>
                {paymentType === "cash+miles" && (
                  <p className="text-[10px] text-accent font-medium">+ 15,000 miles</p>
                )}
                <ChevronDown className={`h-3.5 w-3.5 text-primary mt-1 transition-transform ${expandedFlight === i ? "rotate-180" : ""}`} />
              </div>

              {/* Premium Economy price cell */}
              <div className="w-44 flex flex-col items-center justify-center border-l border-border px-3 py-3">
                {f.premium ? (
                  <>
                    <p className="text-[10px] text-primary font-medium">From</p>
                    <p className="text-sm font-bold text-foreground mt-0.5">
                      {paymentType === "cash" ? f.premium.cash : `✈ ${f.premium.miles}`}
                    </p>
                    {paymentType === "cash+miles" && (
                      <p className="text-[10px] text-accent font-medium">+ 25,000 miles</p>
                    )}
                    <ChevronDown className="h-3.5 w-3.5 text-muted-foreground mt-1" />
                  </>
                ) : (
                  <p className="text-xs text-muted-foreground">Not available</p>
                )}
              </div>
            </div>

            {/* More Details expanded section */}
            {detailsFlight === i && (
              <div className="bg-background border-t border-border">
                <div className="flex">
                  {/* Left: segments */}
                  <div className="flex-1 px-6 py-5 border-r border-border">
                    {(f.segments ?? [
                      {
                        dep: f.dep, depCode: f.depCode, depDate: f.depDate,
                        depCity: f.depCity, depTerminal: f.depTerminal,
                        arr: f.arr, arrCode: f.arrCode, arrDate: f.arrDate,
                        arrCity: f.arrCity, arrTerminal: f.arrTerminal,
                        duration: f.duration, flight: f.flight,
                        aircraft: f.aircraft, airline: f.airline, meal: f.meal,
                      }
                    ]).map((seg, si) => (
                      <div key={si}>
                        {'connect' in seg ? (
                          <div className="my-3 max-w-xs">
                            <div className="bg-muted border border-border rounded px-4 py-2 text-xs text-center text-muted-foreground font-medium">
                              {seg.connect} · {seg.connectDuration}
                            </div>
                          </div>
                        ) : (
                          <div className="flex gap-6 items-start">
                            {/* Left: route */}
                            <div className="flex-1 min-w-0">
                              <div className="flex items-start gap-2">
                                {/* Dep */}
                                <div className="min-w-[90px]">
                                  <p className="text-[10px] text-muted-foreground">{seg.depDate}</p>
                                  <p className="text-2xl font-display font-bold text-foreground leading-tight">{seg.dep}</p>
                                  <p className="text-sm font-bold text-foreground">{seg.depCode}</p>
                                  <p className="text-[11px] text-muted-foreground leading-snug">{seg.depCity}</p>
                                  <p className="text-[11px] text-muted-foreground">{seg.depTerminal}</p>
                                </div>
                                {/* Line */}
                                <div className="flex flex-col items-center pt-6 flex-1 min-w-[60px]">
                                  <p className="text-[10px] text-muted-foreground mb-1">{seg.duration}</p>
                                  <div className="flex items-center w-full gap-1">
                                    <div className="w-2 h-2 rounded-full border-2 border-muted-foreground bg-background flex-shrink-0" />
                                    <div className="flex-1 h-px bg-border" />
                                    <Plane className="h-3.5 w-3.5 text-foreground rotate-90 flex-shrink-0" />
                                  </div>
                                </div>
                                {/* Arr */}
                                <div className="min-w-[90px]">
                                  <p className="text-[10px] text-muted-foreground">{seg.arrDate}</p>
                                  <p className="text-2xl font-display font-bold text-foreground leading-tight">{seg.arr}</p>
                                  <p className="text-sm font-bold text-foreground">{seg.arrCode}</p>
                                  <p className="text-[11px] text-muted-foreground leading-snug">{seg.arrCity}</p>
                                  <p className="text-[11px] text-muted-foreground">{seg.arrTerminal}</p>
                                </div>
                              </div>
                              <p className="text-xs text-muted-foreground mt-2">
                                Operated By <span className="font-semibold text-foreground">{seg.airline}</span>
                              </p>
                            </div>
                            {/* Right: flight info */}
                            <div className="min-w-[170px] pt-6">
                              <p className="text-xs font-semibold text-foreground">{seg.flight}</p>
                              <p className="text-[11px] text-muted-foreground">{seg.aircraft}</p>
                              <p className="text-[11px] text-primary font-medium mt-0.5">Economy</p>
                              {seg.meal && (
                                <p className="text-[10px] text-muted-foreground mt-1 flex items-center gap-1">
                                  🍽 {seg.meal}
                                </p>
                              )}
                            </div>
                          </div>
                        )}
                      </div>
                    ))}

                    {/* Total duration bar (only for multi-segment) */}
                    {f.segments && (
                      <div className="bg-muted border border-border rounded px-4 py-2 text-xs text-center font-semibold text-foreground mt-4 max-w-xs">
                        Total duration {f.duration}
                      </div>
                    )}

                    <button
                      onClick={(e) => toggleDetails(i, e)}
                      className="flex items-center gap-0.5 text-[11px] text-primary font-medium mt-5 hover:underline"
                    >
                      Hide details <ChevronUp className="h-3 w-3" />
                    </button>
                  </div>

                  {/* Right: price placeholder matching column widths */}
                  <div className="w-44 border-r border-border" />
                  <div className="w-44" />
                </div>
              </div>
            )}

            {/* Expanded fare classes (when clicking the row / economy cell) */}
            {expandedFlight === i && (
              <div className="border-t border-border">
                <div className="bg-primary text-primary-foreground px-4 py-2 text-xs font-semibold">
                  Your {f.aircraft} Economy Class experience{" "}
                  <Badge variant="outline" className="ml-2 text-accent border-accent text-[10px]">
                    {f.depCode} - {f.arrCode}
                  </Badge>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-4 gap-0 bg-background">
                  {fareClasses.map((fare) => (
                    <div key={fare.name} className={`p-4 border-r border-border last:border-r-0 border-t-4 ${fare.color}`}>
                      <div className="flex items-center gap-2 mb-4">
                        <h4 className="text-base font-display font-semibold text-foreground">{fare.name}</h4>
                        {fare.recommended && (
                          <Badge className="bg-accent text-accent-foreground text-[9px]">Recommended</Badge>
                        )}
                      </div>
                      <div className="space-y-3 text-xs">
                        <div>
                          <p className="font-semibold text-primary flex items-center gap-1">✈ Seat</p>
                          <p className="text-muted-foreground">{fare.seat}</p>
                        </div>
                        <div>
                          <p className="font-semibold text-primary flex items-center gap-1">🧳 Baggage</p>
                          <p className="text-muted-foreground">Cabin baggage {fare.baggage}</p>
                          <p className="text-muted-foreground">Check-in baggage {fare.checkin}</p>
                        </div>
                        <div>
                          <p className="font-semibold text-primary flex items-center gap-1">⭐ Loyalty</p>
                          <p className="text-muted-foreground">Status Points {fare.points}</p>
                          <p className="text-muted-foreground">Sky Miles ✈ {fare.miles}</p>
                          <p className="text-muted-foreground">Upgrade with Miles: {fare.upgrade}</p>
                        </div>
                        <div>
                          <p className="font-semibold text-primary flex items-center gap-1">🔄 Flexibility</p>
                          <p className="text-muted-foreground">Change fee: {fare.changeFee}</p>
                          <p className="text-muted-foreground">Cancel fee: {fare.cancelFee}</p>
                          <p className="text-muted-foreground">Standby: {fare.standby}</p>
                        </div>
                      </div>
                      <div className="mt-4 pt-3 border-t border-border">
                        <p className="text-center text-xs text-muted-foreground">
                          {paymentType === "cash" ? f.economy.cash : `✈ ${f.economy.miles}`}
                        </p>
                        <Button
                          onClick={(e) => { e.stopPropagation(); onSelectFlight(i, fare.name); }}
                          className={`w-full mt-2 text-xs font-semibold ${
                            fare.recommended
                              ? "bg-accent text-accent-foreground hover:bg-gold-light"
                              : "bg-primary text-primary-foreground hover:bg-primary/90"
                          }`}
                          size="sm"
                        >
                          Select {fare.name}
                        </Button>
                      </div>
                    </div>
                  ))}

                  {/* Upgrade promo */}
                  <div className="hidden md:block relative overflow-hidden">
                    <img src={upgradeImg} alt="Upgrade to Premium" className="absolute inset-0 w-full h-full object-cover" />
                    <div className="relative z-10 h-full flex flex-col justify-end p-4 bg-gradient-to-t from-black/80 via-black/40 to-transparent">
                      <h4 className="text-sm font-display font-bold text-white">Upgrade to Premium Economy</h4>
                      <p className="text-[10px] text-white/80 mt-1">Get more personal space to stay relaxed and productive.</p>
                      <Button variant="outline" size="sm" className="mt-3 text-[10px] border-white/50 text-white hover:bg-white/20 w-fit">
                        View Fares
                      </Button>
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
        ))}
      </div>

      <div className="text-center mt-6">
        <Button variant="outline" className="border-primary text-primary hover:bg-primary hover:text-primary-foreground">
          See all flights
        </Button>
      </div>
    </div>
  );
}
