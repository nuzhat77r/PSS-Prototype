import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useState } from "react";

type SeatStatus = "available" | "preferred" | "extra" | "occupied" | "selected";

interface Seat {
  id: string;
  status: SeatStatus;
}

const seatColors: Record<SeatStatus, string> = {
  available: "bg-sky/60 hover:bg-sky border-sky-dark/30",
  preferred: "bg-accent/60 hover:bg-accent border-accent/50",
  extra: "bg-primary/20 hover:bg-primary/30 border-primary/30",
  occupied: "bg-muted cursor-not-allowed opacity-40 border-border",
  selected: "bg-accent text-accent-foreground border-accent font-bold",
};

const generateRows = (): Seat[][] => {
  const rows: Seat[][] = [];
  for (let r = 20; r <= 35; r++) {
    const row: Seat[] = [];
    const cols = ["A", "B", "C", "D", "E", "G", "H", "J", "K"];
    cols.forEach((c) => {
      const rand = Math.random();
      let status: SeatStatus = "available";
      if (rand < 0.2) status = "occupied";
      else if (rand < 0.35) status = "preferred";
      else if (rand < 0.42 && r >= 29) status = "extra";
      row.push({ id: `${r}${c}`, status });
    });
    rows.push(row);
  }
  return rows;
};

interface SeatSelectionStepProps {
  flight: string;
  onContinue: (seat: string) => void;
  onBack: () => void;
}

export function SeatSelectionStep({ flight, onContinue, onBack }: SeatSelectionStepProps) {
  const [rows] = useState(generateRows);
  const [selectedSeat, setSelectedSeat] = useState<string | null>(null);
  const cols = ["A", "B", "C", "", "D", "E", "G", "", "H", "J", "K"];

  const handleSeatClick = (seat: Seat) => {
    if (seat.status === "occupied") return;
    setSelectedSeat(seat.id === selectedSeat ? null : seat.id);
  };

  return (
    <div className="max-w-4xl mx-auto px-4 py-8">
      <h2 className="text-2xl font-display font-bold text-foreground mb-2">Select seats</h2>
      <p className="text-xs text-muted-foreground mb-6">
        Select your seats now and save time at the airport.
      </p>

      <Card className="border-border/50 mb-6">
        <CardContent className="p-6">
          {/* Legend */}
          <div className="flex flex-wrap gap-4 mb-6 justify-center">
            <div className="flex items-center gap-2 text-xs">
              <div className="w-6 h-6 rounded bg-accent/60 border border-accent/50" />
              <span>Preferred <span className="text-muted-foreground">Up to USD 40</span></span>
            </div>
            <div className="flex items-center gap-2 text-xs">
              <div className="w-6 h-6 rounded bg-sky/60 border border-sky-dark/30" />
              <span>Standard <span className="text-muted-foreground">Up to USD 26</span></span>
            </div>
            <div className="flex items-center gap-2 text-xs">
              <div className="w-6 h-6 rounded bg-primary/20 border border-primary/30" />
              <span>Extra Legroom <span className="text-muted-foreground">Up to USD 80</span></span>
            </div>
            <div className="flex items-center gap-2 text-xs">
              <div className="w-6 h-6 rounded bg-muted border border-border opacity-50" />
              <span>Occupied</span>
            </div>
          </div>

          <div className="flex items-center justify-center gap-2 mb-4">
            <Badge variant="outline" className="text-xs">{flight}</Badge>
          </div>

          {/* Seat map */}
          <div className="overflow-x-auto">
            <div className="mx-auto" style={{ width: "fit-content" }}>
              {/* Column headers */}
              <div className="flex gap-1 mb-2 px-8">
                {cols.map((c, ci) =>
                  c ? (
                    <div key={ci} className="w-8 h-6 flex items-center justify-center text-xs font-semibold text-muted-foreground">
                      {c}
                    </div>
                  ) : (
                    <div key={ci} className="w-6" />
                  )
                )}
              </div>

              {/* Rows */}
              {rows.map((row, ri) => {
                const rowNum = 20 + ri;
                return (
                  <div key={ri} className="flex items-center gap-1 mb-1">
                    <span className="w-7 text-right text-xs text-muted-foreground font-medium">{rowNum}</span>
                    {row.map((seat, si) => {
                      const isAisle = si === 3 || si === 6;
                      const isSelected = selectedSeat === seat.id;
                      const effectiveStatus = isSelected ? "selected" : seat.status;

                      return (
                        <div key={si} className="flex items-center">
                          {isAisle && si === 3 && <div className="w-6" />}
                          <button
                            onClick={() => handleSeatClick(seat)}
                            disabled={seat.status === "occupied"}
                            className={`w-8 h-8 rounded text-[10px] font-medium border transition-all ${seatColors[effectiveStatus]}`}
                            title={seat.id}
                          >
                            {isSelected ? "✓" : ""}
                          </button>
                          {isAisle && si === 6 && <div className="w-6" />}
                        </div>
                      );
                    })}
                  </div>
                );
              })}
            </div>
          </div>

          {selectedSeat && (
            <div className="text-center mt-4">
              <p className="text-sm text-foreground">
                Selected: <strong className="text-primary">Seat {selectedSeat}</strong>
              </p>
            </div>
          )}
        </CardContent>
      </Card>

      <div className="flex items-center justify-between">
        <Button variant="outline" onClick={onBack}>Back</Button>
        <Button onClick={() => onContinue(selectedSeat || "Not selected")} className="bg-accent text-accent-foreground hover:bg-gold-light font-semibold">
          {selectedSeat ? "Next segment" : "Skip seat selection"}
        </Button>
      </div>
    </div>
  );
}
