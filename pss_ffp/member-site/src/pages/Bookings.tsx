import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { DashboardHeader } from "@/components/DashboardHeader";

import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Plane, XCircle, Download } from "lucide-react";
import { useState } from "react";
import { useToast } from "@/hooks/use-toast";

const cities = [
  { value: "", label: "City" },
  { value: "dac", label: "Dhaka" },
  { value: "cgp", label: "Chittagong" },
  { value: "sin", label: "Singapore" },
  { value: "bkk", label: "Bangkok" },
  { value: "dxb", label: "Dubai" },
  { value: "kul", label: "Kuala Lumpur" },
  { value: "cxb", label: "Cox's Bazar" },
];

export default function Bookings() {
  const [bookingRef, setBookingRef] = useState("");
  const [lastName, setLastName] = useState("Raisa");
  const [ticketNumber, setTicketNumber] = useState("");
  const [firstName, setFirstName] = useState("");
  const [receiptType, setReceiptType] = useState("flight");
  const { toast } = useToast();

  const handleRetrieve = () => {
    if (!bookingRef) {
      toast({ title: "Missing info", description: "Please enter a booking reference.", variant: "destructive" });
      return;
    }
    toast({ title: "No bookings found", description: "No bookings match the provided reference.", variant: "destructive" });
  };

  const handleGetReceipt = () => {
    if (!ticketNumber) {
      toast({ title: "Missing info", description: "Please enter a ticket number.", variant: "destructive" });
      return;
    }
    toast({ title: "Searching...", description: "Looking for your ticket and receipt." });
  };

  return (
    <div className="min-h-screen flex flex-col bg-background">
      <Navbar />
      <DashboardHeader />

      <main className="flex-1 w-full">
        {/* Sub tabs */}
        <Tabs defaultValue="upcoming" className="w-full">
          <div className="border-b border-border bg-background">
            <div className="max-w-5xl mx-auto px-4">
              <TabsList className="bg-transparent border-0 gap-0 h-auto p-0">
                <TabsTrigger value="upcoming" className="rounded-none border-b-2 border-transparent data-[state=active]:border-accent data-[state=active]:shadow-none px-4 py-3 text-xs">
                  Upcoming flights
                </TabsTrigger>
                <TabsTrigger value="history" className="rounded-none border-b-2 border-transparent data-[state=active]:border-accent data-[state=active]:shadow-none px-4 py-3 text-xs">
                  Flight history
                </TabsTrigger>
                <TabsTrigger value="tickets" className="rounded-none border-b-2 border-transparent data-[state=active]:border-accent data-[state=active]:shadow-none px-4 py-3 text-xs">
                  Tickets and receipts
                </TabsTrigger>
              </TabsList>
            </div>
          </div>

          <div className="max-w-5xl mx-auto px-4 py-10 w-full">
            <TabsContent value="upcoming">
              <h2 className="text-2xl font-display font-bold text-foreground mb-4">Upcoming flights</h2>
              <p className="text-sm text-muted-foreground italic mb-8">There are no upcoming flights.</p>

              <h3 className="text-xl font-display font-bold text-foreground mb-3">Can't find your booking?</h3>
              <p className="text-sm text-muted-foreground mb-6">
                If you didn't provide your SkyStar membership number when you made a booking online, or provided the wrong SkyStar membership number to your travel agent, your booking won't show on this page. You can find your booking by entering your booking reference or ticket number and last/family name.
              </p>

              <div className="flex flex-col md:flex-row gap-4 items-end">
                <div className="flex-1">
                  <Label className="text-xs text-muted-foreground">Booking Reference</Label>
                  <Input placeholder="" className="mt-1" value={bookingRef} onChange={e => setBookingRef(e.target.value)} />
                </div>
                <div className="flex-1">
                  <Label className="text-xs text-muted-foreground">Last / Family Name</Label>
                  <Input className="mt-1" value={lastName} onChange={e => setLastName(e.target.value)} />
                </div>
                <Button onClick={handleRetrieve} className="bg-primary text-primary-foreground hover:bg-primary/90 font-bold uppercase tracking-wider">
                  Retrieve Booking
                </Button>
              </div>
            </TabsContent>

            <TabsContent value="history">
              <h2 className="text-2xl font-display font-bold text-foreground mb-3">Flight history</h2>
              <p className="text-sm text-muted-foreground mb-6">You can only view e-tickets and receipts from the past three months.</p>

              <div className="flex flex-col md:flex-row gap-4 items-end mb-6">
                <div>
                  <Label className="text-xs text-muted-foreground">Depart Date</Label>
                  <Input type="date" className="mt-1" />
                </div>
                <div className="flex-1">
                  <Label className="text-xs text-muted-foreground">From</Label>
                  <Select>
                    <SelectTrigger className="mt-1"><SelectValue placeholder="City" /></SelectTrigger>
                    <SelectContent>
                      {cities.filter(c => c.value).map(c => <SelectItem key={c.value} value={c.value}>{c.label}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
                <div className="flex-1">
                  <Label className="text-xs text-muted-foreground">To</Label>
                  <Select>
                    <SelectTrigger className="mt-1"><SelectValue placeholder="City" /></SelectTrigger>
                    <SelectContent>
                      {cities.filter(c => c.value).map(c => <SelectItem key={c.value} value={c.value}>{c.label}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
                <Button disabled className="bg-muted text-muted-foreground font-bold uppercase tracking-wider">
                  Search
                </Button>
                <Button variant="ghost" size="icon"><Download className="h-4 w-4" /></Button>
              </div>

              <div className="bg-destructive/10 border border-destructive/20 rounded-lg p-4 flex items-center gap-3">
                <XCircle className="h-5 w-5 text-destructive shrink-0" />
                <p className="text-sm text-foreground">No results found.</p>
              </div>
            </TabsContent>

            <TabsContent value="tickets">
              <h2 className="text-2xl font-display font-bold text-foreground mb-3">Tickets and receipts</h2>
              <p className="text-sm text-muted-foreground mb-8">Find tickets and receipts of all past and upcoming flights, up to 90 days after the trip.</p>

              <Card className="border-border/50 max-w-xl mx-auto">
                <CardContent className="p-6">
                  <p className="text-xs text-muted-foreground mb-6">Please complete all the fields marked with *.</p>

                  <div className="grid grid-cols-2 gap-4 mb-4">
                    <div>
                      <Label className="text-xs text-muted-foreground">Receipt type*</Label>
                      <Select value={receiptType} onValueChange={setReceiptType}>
                        <SelectTrigger className="mt-1"><SelectValue /></SelectTrigger>
                        <SelectContent>
                          <SelectItem value="flight">Flight</SelectItem>
                          <SelectItem value="ancillary">Ancillary</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    <div>
                      <Label className="text-xs text-muted-foreground">Ticket number*</Label>
                      <Input placeholder="618XXXXXXXXXXX" className="mt-1" value={ticketNumber} onChange={e => setTicketNumber(e.target.value)} />
                    </div>
                  </div>

                  <div className="mb-4">
                    <Label className="text-xs text-muted-foreground">First / Given name</Label>
                    <Input className="mt-1" value={firstName} onChange={e => setFirstName(e.target.value)} />
                  </div>

                  <div className="mb-6">
                    <Label className="text-xs text-muted-foreground">Last / Family name*</Label>
                    <Input className="mt-1" value={lastName} onChange={e => setLastName(e.target.value)} />
                  </div>

                  <div className="flex justify-center">
                    <Button onClick={handleGetReceipt} disabled={!ticketNumber} className="bg-muted text-muted-foreground hover:bg-primary hover:text-primary-foreground font-bold uppercase tracking-wider">
                      Get Ticket / Receipt
                    </Button>
                  </div>
                </CardContent>
              </Card>
            </TabsContent>
          </div>
        </Tabs>
      </main>

      <Footer />
    </div>
  );
}
