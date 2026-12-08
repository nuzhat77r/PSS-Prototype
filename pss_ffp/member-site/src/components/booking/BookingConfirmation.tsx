import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { CheckCircle, Plane, Download, Mail } from "lucide-react";
import { useNavigate } from "react-router-dom";

interface BookingConfirmationProps {
  flightSummary: { from: string; to: string; date: string; flight: string; fareClass: string; seat: string };
}

export function BookingConfirmation({ flightSummary }: BookingConfirmationProps) {
  const navigate = useNavigate();

  return (
    <div className="max-w-3xl mx-auto px-4 py-16 text-center">
      <div className="w-20 h-20 rounded-full bg-accent/20 flex items-center justify-center mx-auto mb-6">
        <CheckCircle className="h-10 w-10 text-accent" />
      </div>
      <h2 className="text-3xl font-display font-bold text-foreground mb-2">Booking Confirmed!</h2>
      <p className="text-muted-foreground mb-8">
        Your booking reference: <strong className="text-primary text-lg">SKY-2026-MAR-{Math.floor(Math.random() * 9000 + 1000)}</strong>
      </p>

      <Card className="border-border/50 text-left mb-8">
        <CardContent className="p-6">
          <h3 className="text-sm font-semibold text-primary mb-4">Flight Details</h3>
          <div className="grid grid-cols-2 md:grid-cols-3 gap-4 text-xs">
            <div>
              <p className="text-muted-foreground">Route</p>
              <p className="font-semibold">{flightSummary.from} → {flightSummary.to}</p>
            </div>
            <div>
              <p className="text-muted-foreground">Date</p>
              <p className="font-semibold">{flightSummary.date}</p>
            </div>
            <div>
              <p className="text-muted-foreground">Flight</p>
              <p className="font-semibold">{flightSummary.flight}</p>
            </div>
            <div>
              <p className="text-muted-foreground">Class</p>
              <p className="font-semibold">Economy {flightSummary.fareClass}</p>
            </div>
            <div>
              <p className="text-muted-foreground">Seat</p>
              <p className="font-semibold">{flightSummary.seat}</p>
            </div>
            <div>
              <p className="text-muted-foreground">Status</p>
              <p className="font-semibold text-accent">Confirmed ✓</p>
            </div>
          </div>

          <div className="mt-6 bg-secondary/20 rounded p-4 text-xs">
            <p className="font-semibold text-foreground mb-1">Miles earned for this booking</p>
            <p className="text-muted-foreground">Status Points: <strong>20</strong> | Sky Miles: <strong>✈ 2,000</strong></p>
          </div>
        </CardContent>
      </Card>

      <div className="flex flex-wrap justify-center gap-3">
        <Button variant="outline" className="border-primary text-primary">
          <Download className="h-4 w-4 mr-2" /> Download E-ticket
        </Button>
        <Button variant="outline" className="border-primary text-primary">
          <Mail className="h-4 w-4 mr-2" /> Email Confirmation
        </Button>
        <Button onClick={() => navigate("/dashboard")} className="bg-accent text-accent-foreground hover:bg-gold-light font-semibold">
          <Plane className="h-4 w-4 mr-2" /> Go to Dashboard
        </Button>
      </div>
    </div>
  );
}
