import { Plane } from "lucide-react";

const bookings = [
  { from: "DAC", to: "SIN", date: "15 Mar 2026", flight: "US-Bangla BS 501", status: "Confirmed" },
  { from: "SIN", to: "DAC", date: "22 Mar 2026", flight: "US-Bangla BS 502", status: "Confirmed" },
];

export function BookingsSection() {
  return (
    <section>
      <h2 className="text-2xl font-display font-bold text-foreground mb-4">Your bookings</h2>
      <div className="bg-secondary/30 rounded-lg border border-border overflow-hidden">
        <table className="w-full text-xs">
          <thead>
            <tr className="border-b border-border bg-muted/50">
              <th className="text-left px-4 py-2.5 font-semibold text-muted-foreground">Route</th>
              <th className="text-left px-4 py-2.5 font-semibold text-muted-foreground">Date</th>
              <th className="text-left px-4 py-2.5 font-semibold text-muted-foreground">Flight</th>
              <th className="text-right px-4 py-2.5 font-semibold text-muted-foreground">Status</th>
            </tr>
          </thead>
          <tbody>
            {bookings.map((b, i) => (
              <tr key={i} className="border-b border-border/50 last:border-0 hover:bg-muted/20 transition-colors">
                <td className="px-4 py-2.5">
                  <div className="flex items-center gap-2">
                    <Plane className="h-3.5 w-3.5 text-accent" />
                    <span className="font-semibold text-foreground">{b.from} → {b.to}</span>
                  </div>
                </td>
                <td className="px-4 py-2.5 text-muted-foreground">{b.date}</td>
                <td className="px-4 py-2.5 text-muted-foreground">{b.flight}</td>
                <td className="px-4 py-2.5 text-right">
                  <span className="text-[10px] bg-accent/10 text-gold-dark border border-accent/20 px-2 py-0.5 rounded font-medium">{b.status}</span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
