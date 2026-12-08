import { useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Cell } from "recharts";

// --- Data ---
const departureDays = [
  { label: "Thu", date: "Mar 5" },
  { label: "Fri", date: "Mar 6" },
  { label: "Sat", date: "Mar 7" },
  { label: "Sun", date: "Mar 8" },
  { label: "Mon", date: "Mar 9" },
  { label: "Tue", date: "Mar 10" },
  { label: "Wed", date: "Mar 11" },
];

const returnDays = [
  { label: "Fri", date: "Mar 13" },
  { label: "Sat", date: "Mar 14" },
  { label: "Sun", date: "Mar 15" },
  { label: "Mon", date: "Mar 16" },
  { label: "Tue", date: "Mar 17" },
  { label: "Wed", date: "Mar 18" },
  { label: "Thu", date: "Mar 19" },
];

// Miles grid values (thousands)
const gridMiles: number[][] = [
  [75, 62, 67, 62, 75, 62, 62],
  [75, 62, 67, 62, 68, 62, 62],
  [80, 62, 65, 62, 65, 62, 62],
  [70, 45, 55, 45, 55, 45, 45],
  [70, 45, 55, 45, 55, 45, 45],
  [70, 45, 55, 45, 55, 45, 45],
  [70, 62, 58, 62, 70, 62, 62],
];

const cashSupplement = 5840; // BDT extra for miles+cash

// Price graph data (30 bars)
const priceGraphData = Array.from({ length: 30 }, (_, i) => ({
  day: i + 1,
  miles: 35000 + Math.floor(Math.random() * 40000),
}));
// Set selected range highlight (index 7-15 for Sun Mar 8 – Mon Mar 16)
const SELECTED_START = 7;
const SELECTED_END = 15;

function formatMiles(val: number, paymentType: string) {
  if (paymentType === "miles") return `${val.toLocaleString()}k mi`;
  if (paymentType === "cash+miles") return `${val.toLocaleString()}k mi`;
  return `BDT ${(val * 700).toLocaleString()}`;
}

function getMilesLabel(miles: number, paymentType: string) {
  if (paymentType === "miles") return `${miles}k mi`;
  if (paymentType === "cash+miles") return `${miles}k mi + BDT ${cashSupplement.toLocaleString()}`;
  return `BDT ${(miles * 700).toLocaleString()}`;
}

function isMin(row: number[][], r: number, c: number) {
  const flat = row.flat();
  const min = Math.min(...flat);
  return row[r][c] === min;
}

interface FlightPriceCalendarProps {
  paymentType: string;
  defaultTab?: "dates" | "graph";
}

export function FlightPriceCalendar({ paymentType, defaultTab = "dates" }: FlightPriceCalendarProps) {
  const [tab, setTab] = useState<"dates" | "graph">(defaultTab);
  const [selectedCell, setSelectedCell] = useState<[number, number]>([3, 3]); // Mon Mar 16 return, Sun Mar 8 depart
  const [graphSelected, setGraphSelected] = useState(SELECTED_START);

  const minMiles = Math.min(...gridMiles.flat());

  const graphLabel =
    paymentType === "miles"
      ? `${priceGraphData[graphSelected].miles.toLocaleString()} mi`
      : paymentType === "cash+miles"
      ? `${priceGraphData[graphSelected].miles.toLocaleString()} mi + BDT ${cashSupplement.toLocaleString()}`
      : `BDT ${(priceGraphData[graphSelected].miles * 0.7).toFixed(0)}`;

  return (
    <div className="border border-border rounded-lg bg-card shadow-sm mb-6 overflow-hidden">
      {/* Tabs */}
      <div className="flex border-b border-border">
        <button
          onClick={() => setTab("dates")}
          className={`px-6 py-3 text-sm font-medium transition-colors border-b-2 -mb-px ${
            tab === "dates"
              ? "border-primary text-primary"
              : "border-transparent text-muted-foreground hover:text-foreground"
          }`}
        >
          Dates
        </button>
        <button
          onClick={() => setTab("graph")}
          className={`px-6 py-3 text-sm font-medium transition-colors border-b-2 -mb-px ${
            tab === "graph"
              ? "border-primary text-primary"
              : "border-transparent text-muted-foreground hover:text-foreground"
          }`}
        >
          Price graph
        </button>
      </div>

      {tab === "dates" && (
        <div className="overflow-x-auto">
          {/* Header controls */}
          <div className="flex items-center justify-between px-4 py-2 border-b border-border">
            <div className="flex items-center gap-2 text-sm font-medium text-foreground">
              <span>Departure</span>
              <button className="p-1 hover:bg-muted rounded">
                <ChevronLeft className="h-4 w-4" />
              </button>
              <button className="p-1 hover:bg-muted rounded">
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
            <div className="text-xs text-right text-muted-foreground">
              <span className="text-green-600 font-semibold">✦ Cheapest</span>
              <br />
              Compared with other prices shown
            </div>
          </div>

          {/* Grid */}
          <table className="w-full text-xs">
            <thead>
              <tr>
                {/* Empty corner */}
                <th className="w-16 bg-muted/30" />
                {departureDays.map((d) => (
                  <th
                    key={d.date}
                    className="px-2 py-2 text-center font-medium text-muted-foreground bg-muted/30 border-l border-border"
                  >
                    <span className="block text-[11px] text-primary font-semibold">{d.label}</span>
                    <span>{d.date}</span>
                  </th>
                ))}
                <th className="bg-muted/30 border-l border-border w-20 text-center text-muted-foreground font-medium py-2">
                  Return
                </th>
              </tr>
            </thead>
            <tbody>
              {returnDays.map((ret, r) => (
                <tr key={ret.date} className="border-t border-border">
                  {departureDays.map((dep, c) => {
                    const miles = gridMiles[r][c];
                    const isCheapest = miles === minMiles;
                    const isSelected = selectedCell[0] === r && selectedCell[1] === c;
                    return (
                      <td
                        key={c}
                        onClick={() => setSelectedCell([r, c])}
                        className={`px-2 py-2 text-center border-l border-border cursor-pointer transition-colors ${
                          isSelected
                            ? "bg-primary text-primary-foreground font-bold"
                            : isCheapest
                            ? "bg-green-50 text-green-700 hover:bg-green-100"
                            : "hover:bg-muted/60"
                        }`}
                      >
                        {isCheapest && !isSelected && (
                          <span className="text-green-600">✦ </span>
                        )}
                        <span className={`font-medium ${isSelected ? "" : isCheapest ? "font-bold" : ""}`}>
                          {getMilesLabel(miles, paymentType)}
                        </span>
                      </td>
                    );
                  })}
                  {/* Return date label col */}
                  <td className="px-2 py-2 text-center border-l border-border bg-muted/10">
                    <div className="flex items-center justify-between gap-1">
                      <span className="text-muted-foreground font-medium">
                        <span className="block text-primary text-[11px] font-semibold">{ret.label}</span>
                        {ret.date}
                      </span>
                      <div className="flex flex-col">
                        <button className="text-muted-foreground hover:text-foreground leading-none">
                          <ChevronLeft className="h-3 w-3 rotate-90" />
                        </button>
                        <button className="text-muted-foreground hover:text-foreground leading-none">
                          <ChevronRight className="h-3 w-3 rotate-90" />
                        </button>
                      </div>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          {/* Footer */}
          <div className="flex items-center justify-between px-4 py-3 border-t border-border bg-muted/10">
            <p className="text-xs text-muted-foreground">
              {departureDays[selectedCell[1]]?.date} – {returnDays[selectedCell[0]]?.date} &nbsp;·&nbsp;
              <span className="font-semibold text-foreground">
                {getMilesLabel(gridMiles[selectedCell[0]][selectedCell[1]], paymentType)}
              </span>{" "}
              · Round trip
            </p>
            <div className="flex gap-2">
              <Button variant="ghost" size="sm" className="text-primary">Cancel</Button>
              <Button size="sm" className="bg-primary text-primary-foreground">OK</Button>
            </div>
          </div>
        </div>
      )}

      {tab === "graph" && (
        <div className="p-4">
          {/* Trip length selector */}
          <div className="flex items-start gap-4 mb-4">
            <div className="bg-card border border-border rounded-lg shadow-md p-3 min-w-[200px]">
              <div className="flex items-center justify-between mb-2">
                <span className="text-sm font-medium text-foreground">8-day trip</span>
                <div className="flex gap-1">
                  <button className="w-6 h-6 rounded border border-border flex items-center justify-center hover:bg-muted text-foreground">−</button>
                  <button className="w-6 h-6 rounded border border-border flex items-center justify-center hover:bg-muted text-foreground">+</button>
                </div>
              </div>
              <p className="text-xs text-muted-foreground">Sun, Mar 8 – Mon, Mar 16</p>
              <p className="text-xs text-foreground font-semibold mt-0.5">
                From{" "}
                {paymentType === "miles"
                  ? "45,000 mi"
                  : paymentType === "cash+miles"
                  ? `45,000 mi + BDT ${cashSupplement.toLocaleString()}`
                  : "BDT 35,000"}
              </p>
            </div>
          </div>

          {/* Bar chart */}
          <div className="relative">
            <button className="absolute left-0 top-1/2 -translate-y-1/2 z-10 bg-card border border-border rounded-full p-1 shadow-md hover:bg-muted">
              <ChevronLeft className="h-4 w-4 text-primary" />
            </button>
            <button className="absolute right-0 top-1/2 -translate-y-1/2 z-10 bg-card border border-border rounded-full p-1 shadow-md hover:bg-muted">
              <ChevronRight className="h-4 w-4 text-primary" />
            </button>

            <ResponsiveContainer width="100%" height={240}>
              <BarChart data={priceGraphData} margin={{ left: 60, right: 24, top: 8, bottom: 0 }} barSize={14}>
                <XAxis
                  dataKey="day"
                  tick={false}
                  axisLine={false}
                  tickLine={false}
                  label={{ value: "March", position: "insideBottomLeft", offset: -8, fontSize: 11, fill: "hsl(var(--muted-foreground))" }}
                />
                <YAxis
                  tickFormatter={(v) =>
                    paymentType === "miles" || paymentType === "cash+miles"
                      ? `${(v / 1000).toFixed(0)}k mi`
                      : `BDT ${(v / 1000).toFixed(0)}k`
                  }
                  tick={{ fontSize: 10, fill: "hsl(var(--muted-foreground))" }}
                  axisLine={false}
                  tickLine={false}
                  width={60}
                />
                <Tooltip
                  formatter={(value: number) =>
                    paymentType === "miles"
                      ? [`${value.toLocaleString()} mi`, "Price"]
                      : paymentType === "cash+miles"
                      ? [`${value.toLocaleString()} mi + BDT ${cashSupplement.toLocaleString()}`, "Price"]
                      : [`BDT ${(value * 0.7).toFixed(0)}`, "Price"]
                  }
                  contentStyle={{ fontSize: 11, borderRadius: 6, border: "1px solid hsl(var(--border))" }}
                />
                <Bar dataKey="miles" radius={[2, 2, 0, 0]}>
                  {priceGraphData.map((_, index) => (
                    <Cell
                      key={index}
                      fill={
                        index >= SELECTED_START && index <= SELECTED_END
                          ? "hsl(var(--primary))"
                          : "hsl(var(--sapphire-light) / 0.5)"
                      }
                      cursor="pointer"
                      onClick={() => setGraphSelected(index)}
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>

          <div className="flex items-center justify-end gap-2 mt-2 pt-3 border-t border-border">
            <Button variant="ghost" size="sm" className="text-primary">Cancel</Button>
            <Button size="sm" className="bg-primary text-primary-foreground">OK</Button>
          </div>
        </div>
      )}
    </div>
  );
}
