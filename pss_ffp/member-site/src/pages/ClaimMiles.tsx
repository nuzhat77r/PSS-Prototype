import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { Link } from "react-router-dom";
import { useState } from "react";
import { useForm, Controller } from "react-hook-form";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import { useToast } from "@/hooks/use-toast";
import { ExternalLink, MessageSquare, ArrowLeft, Info } from "lucide-react";
import heroClaimImg from "@/assets/hero-claim-miles.jpg";

// ─── Validation schema ────────────────────────────────────────────────────────
const claimSchema = z.object({
  ticketNumber: z
    .string()
    .trim()
    .min(1, "Ticket number is required")
    .max(20, "Ticket number must be 20 characters or fewer")
    .regex(/^[A-Za-z0-9-]+$/, "Ticket number may only contain letters, numbers, and hyphens"),
  bookingRef: z
    .string()
    .trim()
    .min(1, "Booking reference is required")
    .max(10, "Booking reference must be 10 characters or fewer")
    .regex(/^[A-Za-z0-9]+$/, "Booking reference may only contain letters and numbers"),
  passengerName: z.string().min(1, "Please select a passenger"),
});

type ClaimForm = z.infer<typeof claimSchema>;

// ─── FAQs ─────────────────────────────────────────────────────────────────────
const faqs = [
  {
    q: "If I am newly enrolled can I claim Miles for any flights I have taken recently?",
    a: "Yes, you can claim Miles for flights taken within the last 6 months of joining SkyStar Privilege Club, provided the flights were operated by US-Bangla Airlines.",
  },
  {
    q: "Why are Miles missing from my account?",
    a: "Miles may take up to 4 weeks to be credited after a flight. If they are still missing after this period, please submit a claim using the form above.",
  },
  {
    q: "How do SkyStar members claim missing Miles?",
    a: "Submit a claim through the Claim Miles form with your ticket number and booking reference. As long as the information matches our records exactly, Miles will be instantly credited to your account.",
  },
  {
    q: "Which flights are eligible for a Miles claim?",
    a: "Qualifying US-Bangla Airlines operated flights are eligible. Reward tickets, certain promotional fares, and partner airline flights must be claimed separately.",
  },
  {
    q: "Can I claim Miles for a family member?",
    a: "Yes. Select the family member's name from the passenger dropdown. They must be enrolled in SkyStar Privilege Club and linked to your account.",
  },
];

// ─── Passengers (mock — would come from auth context in production) ────────────
const passengers = ["Nuzhat Raisa", "Raisa Ahmed", "Ahmed Karim"];

export default function ClaimMiles() {
  const [loading, setLoading] = useState(false);
  const { toast } = useToast();

  const {
    register,
    handleSubmit,
    control,
    reset,
    formState: { errors },
  } = useForm<ClaimForm>({
    resolver: zodResolver(claimSchema),
    defaultValues: { ticketNumber: "", bookingRef: "", passengerName: passengers[0] },
  });

  const onSubmit = (data: ClaimForm) => {
    setLoading(true);
    // Simulate API call — in production POST to a secure backend endpoint
    setTimeout(() => {
      setLoading(false);
      reset();
      toast({
        title: "Claim submitted ✈️",
        description: `Miles claim for ${data.passengerName} is being processed. You'll receive confirmation within 48 hours.`,
      });
    }, 1500);
  };

  return (
    <div className="min-h-screen flex flex-col bg-background">
      <Navbar />

      {/* Hero */}
      <div className="relative h-52 md:h-64 overflow-hidden">
        <img src={heroClaimImg} alt="Claim Miles" className="w-full h-full object-cover" />
        <div className="absolute inset-0 bg-gradient-to-t from-primary/70 to-transparent" />
        <div className="absolute inset-0 flex items-center justify-center text-center">
          <div className="text-primary-foreground">
            <p className="text-xs tracking-widest opacity-70 mb-1 uppercase">SkyStar Privilege Club</p>
            <h1 className="text-3xl md:text-4xl font-display font-bold mb-2">Claim Your Miles</h1>
            <p className="text-sm opacity-80">Missing Miles from a US-Bangla flight? We'll credit them instantly.</p>
          </div>
        </div>
      </div>

      <main className="flex-1 w-full">
        <div className="max-w-4xl mx-auto px-4 py-8">

          {/* Back link */}
          <Link
            to="/dashboard"
            className="inline-flex items-center gap-1.5 text-xs text-muted-foreground hover:text-primary mb-8 border border-border rounded-full px-3 py-1.5 transition-colors"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Account Summary
          </Link>

          {/* ── Main claim form card ── */}
          <Card className="border-border shadow-sm mb-5">
            <CardContent className="p-7">
              <h2 className="text-xl font-display font-bold text-foreground mb-1">
                Claim Miles for a US-Bangla flight
              </h2>
              <div className="w-10 h-0.5 bg-primary mb-5" />

              <p className="text-sm text-muted-foreground mb-7 leading-relaxed">
                As a SkyStar member, you can claim Miles within six months of flying on a qualifying US-Bangla flight. As long as the information you provide matches our records exactly, your Miles will be instantly credited to your account.
              </p>

              <form onSubmit={handleSubmit(onSubmit)} noValidate>
                <div className="grid md:grid-cols-3 gap-5 mb-7">
                  {/* Ticket number */}
                  <div>
                    <Label className="text-sm font-medium text-foreground flex items-center gap-1 mb-1.5">
                      Ticket number
                      <span title="Enter the 13-digit ticket number printed on your boarding pass.">
                        <Info className="h-3.5 w-3.5 text-muted-foreground cursor-help" />
                      </span>
                    </Label>
                    <Input
                      placeholder="Ticket number"
                      {...register("ticketNumber")}
                      className={errors.ticketNumber ? "border-destructive focus-visible:ring-destructive" : ""}
                      maxLength={20}
                    />
                    {errors.ticketNumber && (
                      <p className="text-xs text-destructive mt-1">{errors.ticketNumber.message}</p>
                    )}
                  </div>

                  {/* Booking reference */}
                  <div>
                    <Label className="text-sm font-medium text-foreground flex items-center gap-1 mb-1.5">
                      Booking reference
                      <span title="Your 6-character PNR booking reference found in your confirmation email.">
                        <Info className="h-3.5 w-3.5 text-muted-foreground cursor-help" />
                      </span>
                    </Label>
                    <Input
                      placeholder="Booking reference"
                      {...register("bookingRef")}
                      className={errors.bookingRef ? "border-destructive focus-visible:ring-destructive" : ""}
                      maxLength={10}
                    />
                    {errors.bookingRef && (
                      <p className="text-xs text-destructive mt-1">{errors.bookingRef.message}</p>
                    )}
                  </div>

                  {/* Passenger name */}
                  <div>
                    <Label className="text-sm font-medium text-foreground mb-1.5 block">
                      Passenger name
                    </Label>
                    <Controller
                      name="passengerName"
                      control={control}
                      render={({ field }) => (
                        <Select onValueChange={field.onChange} defaultValue={field.value}>
                          <SelectTrigger className={errors.passengerName ? "border-destructive" : ""}>
                            <SelectValue placeholder="Select passenger" />
                          </SelectTrigger>
                          <SelectContent>
                            {passengers.map((p) => (
                              <SelectItem key={p} value={p}>{p}</SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      )}
                    />
                    {errors.passengerName && (
                      <p className="text-xs text-destructive mt-1">{errors.passengerName.message}</p>
                    )}
                  </div>
                </div>

                {/* Terms */}
                <div className="mb-6">
                  <h3 className="text-sm font-semibold text-foreground mb-2">Terms &amp; Conditions</h3>
                  <p className="text-xs text-muted-foreground leading-relaxed">
                    The ticket number must match the name of the passenger and correlate to our records exactly. Typing errors will result in an unsuccessful claim. Miles are credited to your account once you have flown one complete outbound or inbound journey. Your claim will be unsuccessful if you have not completed your journey yet. Certain types of tickets, such as reward tickets, are not eligible to earn Miles. By clicking submit, you agree to our{" "}
                    <a href="#" className="text-primary hover:underline">terms and conditions</a>.
                  </p>
                </div>

                <Button
                  type="submit"
                  disabled={loading}
                  className="bg-primary text-primary-foreground hover:bg-primary/90 font-semibold px-8 rounded-full"
                >
                  {loading ? "Submitting..." : "Submit Claim"}
                </Button>
              </form>
            </CardContent>
          </Card>

          {/* ── Partner flights card ── */}
          <Card className="border-border shadow-sm mb-4">
            <CardContent className="p-6 flex flex-col md:flex-row items-center justify-between gap-4">
              <div className="flex-1">
                <h3 className="font-semibold text-sm text-foreground mb-1">Claim Miles on Partner Flights</h3>
                <p className="text-xs text-muted-foreground leading-relaxed">
                  To claim Miles earned on partner flights, please visit the partner airline and fill out a claim form.
                </p>
              </div>
              <div className="shrink-0 md:pl-6 md:border-l border-border">
                <Button
                  variant="outline"
                  size="sm"
                  className="text-xs font-semibold border-border hover:border-primary hover:text-primary flex items-center gap-1.5 rounded-full px-5"
                  onClick={() => window.open("https://www.usbair.com", "_blank", "noopener,noreferrer")}
                >
                  Visit Partner <ExternalLink className="h-3 w-3" />
                </Button>
              </div>
            </CardContent>
          </Card>

          {/* ── Live chat card ── */}
          <Card className="border-border shadow-sm mb-10">
            <CardContent className="p-6 flex flex-col md:flex-row items-center justify-between gap-4">
              <div className="flex-1">
                <h3 className="font-semibold text-sm text-foreground mb-1">Claim Miles from one of our Partners</h3>
                <p className="text-xs text-muted-foreground leading-relaxed">
                  Start a live chat with one of our agents to claim missing Miles from our partners.
                </p>
              </div>
              <div className="shrink-0 md:pl-6 md:border-l border-border">
                <Button
                  variant="outline"
                  size="sm"
                  className="text-xs font-semibold border-border hover:border-primary hover:text-primary flex items-center gap-1.5 rounded-full px-5"
                >
                  <MessageSquare className="h-3 w-3" />
                  Live chat
                </Button>
              </div>
            </CardContent>
          </Card>

          {/* ── FAQs ── */}
          <div className="text-center mb-6">
            <p className="text-xs text-muted-foreground tracking-[0.25em] uppercase mb-2 font-semibold">Frequently asked questions</p>
            <h2 className="text-2xl font-display font-bold text-foreground">Claim Miles</h2>
          </div>
          <Accordion type="single" collapsible className="border border-border rounded-xl overflow-hidden divide-y divide-border bg-card mb-10">
            {faqs.map((faq, i) => (
              <AccordionItem key={i} value={`faq-${i}`} className="border-0">
                <AccordionTrigger className="px-5 py-4 text-sm font-medium text-foreground hover:no-underline hover:bg-muted/40 text-left">
                  {faq.q}
                </AccordionTrigger>
                <AccordionContent className="px-5 pb-4 text-sm text-muted-foreground">
                  {faq.a}
                </AccordionContent>
              </AccordionItem>
            ))}
          </Accordion>

        </div>
      </main>

      <Footer />
    </div>
  );
}
