import { useState } from "react";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { DashboardHeader } from "@/components/DashboardHeader";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { Separator } from "@/components/ui/separator";
import { Link } from "react-router-dom";
import {
  Users, Gift, Plane, Heart, UserCircle2, Pencil, Info,
  LayoutDashboard, ChevronLeft, ChevronRight, ArrowRight,
  TrendingUp, Clock
} from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import heroFamilyImg from "@/assets/hero-family.jpg";
import benefitFamily from "@/assets/benefit-family.jpg";
import destBeach from "@/assets/dest-beach.jpg";
import destBangkok from "@/assets/dest-bangkok.jpg";
import earnFlights from "@/assets/earn-flights.jpg";
import earnHotels from "@/assets/earn-hotels.jpg";
import benefitCard from "@/assets/benefit-card.jpg";
import benefitMiles from "@/assets/benefit-miles.jpg";

const steps = [
  { num: "1", title: "Create", desc: "Give your My Family account a name and choose the percentage of Miles you'd like to contribute.", image: destBeach },
  { num: "2", title: "Add members", desc: "Invite up to seven additional members of your family to join, including children.", image: destBangkok },
  { num: "3", title: "Combine SkyStar Miles", desc: "Choose to pool in all or none of the Miles you earn. Any Miles you don't contribute will stay in your own account.", image: benefitFamily },
];

const benefits = [
  { icon: Gift, title: "Combine your Miles", desc: "Pool all the SkyStar Miles you earn on flights and our partners — reach your rewards faster, together." },
  { icon: Plane, title: "Enjoy faster bookings", desc: "Add your family's details and save time when you book." },
  { icon: Heart, title: "Spend more time together", desc: "Spend the Miles in your My Family account on flights and upgrades for you and your family." },
];

const faqs = [
  { q: "Can I contribute all the Miles I earn from SkyStar partners to the My Family account?", a: "Yes, all miles earned through flights and partners can be contributed to the family pool." },
  { q: "Can anyone create a My Family account?", a: "Any SkyStar member aged 18 or above can create a My Family account." },
  { q: "When I join My Family, what happens to the Miles I earned as an individual member?", a: "Your existing miles remain in your personal account. You choose how much to contribute to the family pool." },
  { q: "Who can I invite to join My Family?", a: "You can invite up to 8 members including spouse, children, parents, and siblings." },
  { q: "How can we spend the Miles pooled in the My Family account?", a: "The family head can authorize spending for any family member on flights, upgrades, and partner rewards." },
];

const spendOptions = [
  { title: "Cash+Miles", desc: "Pay for flights using a combination of cash and SkyStar Miles.", image: earnFlights },
  { title: "Classic Rewards", desc: "Pay for a reward flight using SkyStar Miles from your My Family account.", image: earnHotels },
  { title: "Flight Upgrades", desc: "Spend your Miles and indulge in a new level of comfort.", image: benefitCard },
  { title: "Partners", desc: "Members can spend their Miles with our select Retail and Lifestyle partners.", image: benefitMiles },
];

type ModalStep = "create" | "members";

export default function MyFamily() {
  const { user, isLoggedIn } = useAuth();
  const [showDashboard, setShowDashboard] = useState(false);
  const [familyAccountName, setFamilyAccountName] = useState("Raisa Family");

  // Modal state
  const [modalOpen, setModalOpen] = useState(false);
  const [modalStep, setModalStep] = useState<ModalStep>("create");
  const [familyName, setFamilyName] = useState("");
  const [contributeChoice, setContributeChoice] = useState<string>("");
  const [acceptRules, setAcceptRules] = useState(false);
  // Adult invite
  const [adultEmail, setAdultEmail] = useState("");
  const [adultRelationship, setAdultRelationship] = useState("");
  // Child fields
  const [childTitle, setChildTitle] = useState("");
  const [childFirstName, setChildFirstName] = useState("");
  const [childLastName, setChildLastName] = useState("");
  const [childCountry, setChildCountry] = useState("");
  const [childDobDay, setChildDobDay] = useState("");
  const [childDobMonth, setChildDobMonth] = useState("");
  const [childDobYear, setChildDobYear] = useState("");
  const [childRelationship, setChildRelationship] = useState("");
  const [childConsent1, setChildConsent1] = useState(false);
  const [childConsent2, setChildConsent2] = useState(false);
  const [childConsent3, setChildConsent3] = useState(false);
  // Infant fields
  const [infantTitle, setInfantTitle] = useState("");
  const [infantFirstName, setInfantFirstName] = useState("");
  const [infantLastName, setInfantLastName] = useState("");
  const [infantDobDay, setInfantDobDay] = useState("");
  const [infantDobMonth, setInfantDobMonth] = useState("");
  const [infantDobYear, setInfantDobYear] = useState("");

  const openModal = () => {
    setModalStep("create");
    setModalOpen(true);
  };

  const handleContinue = () => {
    if (!familyName || !contributeChoice || !acceptRules) return;
    setModalStep("members");
  };

  const handleCreateAccount = () => {
    setFamilyAccountName(familyName || "Raisa Family");
    setModalOpen(false);
    setShowDashboard(true);
  };

  // ── Family Dashboard View ──────────────────────────────────────────
  if (showDashboard) {
    return (
      <div className="min-h-screen flex flex-col bg-background">
        <Navbar />
        <DashboardHeader />

        {/* Hero */}
        <div className="relative h-52 md:h-64 overflow-hidden">
          <img src={heroFamilyImg} alt="My Family" className="w-full h-full object-cover" />
          <div className="absolute inset-0 bg-foreground/40" />
          <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
            <p className="text-xs tracking-widest text-white/80 uppercase mb-1">My Family</p>
            <h1 className="text-4xl font-display font-bold text-white">{familyAccountName}</h1>
          </div>
        </div>

        <main className="flex-1 max-w-4xl mx-auto px-4 py-8 w-full space-y-8">

          {/* Miles + Activities */}
          <div className="grid md:grid-cols-2 gap-4">
            <Card className="border-border/50">
              <CardContent className="p-6">
                <h2 className="text-2xl font-bold text-foreground mb-1">18,450 SkyStar Miles</h2>
                <div className="w-8 h-0.5 bg-accent mb-4" />
                <div className="flex items-center gap-2 mb-1">
                  <TrendingUp className="h-4 w-4 text-primary" />
                  <span className="text-xs text-muted-foreground">+3,200 Miles earned this month</span>
                </div>
                <p className="text-xs text-muted-foreground mb-1">2 contributing members</p>
                <p className="text-xs text-muted-foreground">Valid until: <span className="font-medium text-foreground">Dec 2026</span></p>
                <Separator className="my-4" />
                <div className="flex gap-4 text-xs text-primary">
                  <button className="hover:underline">View statement</button>
                  <span className="text-border">|</span>
                  <Link to="/how-to-use" className="hover:underline">Spend Miles</Link>
                  <span className="text-border">|</span>
                  <button className="hover:underline">My Family settings</button>
                </div>
              </CardContent>
            </Card>

            <Card className="border-border/50">
              <CardContent className="p-6">
                <h2 className="text-xl font-bold text-foreground mb-1">Activities</h2>
                <div className="w-8 h-0.5 bg-accent mb-4" />
                <div className="space-y-3">
                  {[
                    { date: "19 Feb 26", desc: `${familyAccountName} has been created by`, name: user?.name || "Nuzhat Raisa", miles: null },
                    { date: "19 Feb 26", desc: "Flight DAC→DXB — Miles contributed by", name: user?.name || "Nuzhat Raisa", miles: "+8,250" },
                    { date: "15 Feb 26", desc: "Flight CGP→DAC — Miles contributed by", name: "Rahim Raisa", miles: "+2,100" },
                  ].map((act, i) => (
                    <div key={i} className="flex items-start justify-between gap-2">
                      <div className="flex items-start gap-2">
                        <Clock className="h-3 w-3 text-muted-foreground mt-0.5 shrink-0" />
                        <div>
                          <span className="text-xs font-medium text-foreground">{act.date}</span>
                          <p className="text-xs text-muted-foreground">{act.desc} <strong className="text-foreground">{act.name}</strong></p>
                        </div>
                      </div>
                      {act.miles && <span className="text-xs font-bold text-primary shrink-0">{act.miles}</span>}
                    </div>
                  ))}
                </div>
                <div className="flex justify-between mt-4">
                  <button className="p-1 rounded border border-border hover:bg-muted">
                    <ChevronLeft className="h-4 w-4 text-muted-foreground" />
                  </button>
                  <button className="p-1 rounded border border-border hover:bg-muted">
                    <ChevronRight className="h-4 w-4 text-muted-foreground" />
                  </button>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Book flights */}
          <Card className="border-border/50">
            <CardContent className="p-6 flex flex-col md:flex-row items-center justify-between gap-4">
              <div>
                <h3 className="font-bold text-foreground text-base mb-1">Book flights to earn SkyStar Miles</h3>
                <div className="w-8 h-0.5 bg-accent mb-3" />
                <p className="text-sm text-muted-foreground">
                  Contribute SkyStar Miles to your My Family account by flying as an individual, with family or on a business trip.
                </p>
              </div>
              <Link to="/book-flights">
                <Button variant="outline" className="shrink-0 border-foreground text-foreground hover:bg-muted whitespace-nowrap">
                  Book your flight
                </Button>
              </Link>
            </CardContent>
          </Card>

          {/* Spend Miles */}
          <section>
            <h2 className="text-2xl font-display font-bold text-foreground text-center mb-2">Spend Miles</h2>
            <p className="text-sm text-muted-foreground text-center mb-6">
              Combine your SkyStar Miles to treat family members to reward flights and much more.
            </p>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
              {spendOptions.map((opt) => (
                <div key={opt.title} className="text-center">
                  <div className="w-20 h-20 rounded-full overflow-hidden mx-auto mb-3 shadow">
                    <img src={opt.image} alt={opt.title} className="w-full h-full object-cover" />
                  </div>
                  <h4 className="font-semibold text-sm text-foreground mb-1">{opt.title}</h4>
                  <p className="text-xs text-muted-foreground leading-relaxed">{opt.desc}</p>
                </div>
              ))}
            </div>
            <div className="text-center">
              <Link to="/how-to-use">
                <Button variant="outline" className="border-foreground text-foreground hover:bg-muted">
                  Spend Miles
                </Button>
              </Link>
            </div>
          </section>

          {/* My Family Statements */}
          <section>
            <h2 className="text-2xl font-display font-bold text-foreground text-center mb-1">My Family statements</h2>
            <p className="text-sm text-muted-foreground text-center mb-5">View transactions for My Family</p>
            <Card className="border-border/50">
              <CardContent className="p-6">
                <div className="space-y-0 mb-2">
                  {[
                    { date: "19 Feb 26", type: "Contribution", desc: "US-Bangla BS-211 DAC→DXB", member: user?.name || "Nuzhat Raisa", miles: "+8,250", credit: true },
                    { date: "15 Feb 26", type: "Contribution", desc: "US-Bangla BS-143 CGP→DAC", member: "Rahim Raisa", miles: "+2,100", credit: true },
                    { date: "10 Feb 26", type: "Contribution", desc: "US-Bangla BS-401 DAC→SIN", member: user?.name || "Nuzhat Raisa", miles: "+5,800", credit: true },
                    { date: "02 Feb 26", type: "Redemption", desc: "Award Ticket DAC→DXB Economy", member: user?.name || "Nuzhat Raisa", miles: "−12,000", credit: false },
                  ].map((tx, i) => (
                    <div key={i} className={`flex items-center justify-between py-3 ${i < 3 ? "border-b border-border" : ""}`}>
                      <div className="flex-1">
                        <div className="flex items-center gap-2 mb-0.5">
                          <span className={`text-xs font-semibold px-2 py-0.5 rounded-full ${tx.credit ? "bg-primary/10 text-primary" : "bg-destructive/10 text-destructive"}`}>{tx.type}</span>
                          <span className="text-xs text-muted-foreground">{tx.date}</span>
                        </div>
                        <p className="text-sm font-medium text-foreground">{tx.desc}</p>
                        <p className="text-xs text-muted-foreground">by {tx.member}</p>
                      </div>
                      <span className={`text-base font-bold shrink-0 ml-4 ${tx.credit ? "text-primary" : "text-destructive"}`}>{tx.miles}</span>
                    </div>
                  ))}
                </div>
                <div className="pt-4 flex gap-3">
                  <Link to="/book-flights">
                    <Button variant="outline" className="border-foreground text-foreground hover:bg-muted text-sm">
                      Book a flight
                    </Button>
                  </Link>
                  <Button variant="ghost" className="text-sm text-primary hover:text-primary/80">
                    View all statements →
                  </Button>
                </div>
              </CardContent>
            </Card>
          </section>

          {/* Family members */}
          <section>
            <h2 className="text-2xl font-display font-bold text-foreground text-center mb-6">Family members</h2>
            <Card className="border-border/50 mb-4">
              <CardContent className="p-4 flex items-center gap-4">
                <UserCircle2 className="h-12 w-12 text-muted-foreground shrink-0" />
                <div className="flex-1">
                  <p className="font-semibold text-sm text-foreground">{user?.name || "Nuzhat Raisa"}</p>
                  <p className="text-xs text-muted-foreground">Head</p>
                </div>
                <Button variant="outline" size="sm" className="text-xs flex items-center gap-1">
                  <Pencil className="h-3 w-3" /> Edit
                </Button>
                <Button size="sm" className="bg-primary hover:bg-primary/90 text-primary-foreground text-xs">
                  Contributor
                </Button>
              </CardContent>
            </Card>
            <div className="text-center">
              <Button variant="outline" onClick={openModal} className="border-border text-foreground hover:bg-muted">
                Invite another member
              </Button>
            </div>
          </section>

          {/* Your Children */}
          <section>
            <h2 className="text-2xl font-display font-bold text-foreground text-center mb-2">Your Children</h2>
            <p className="text-xs text-muted-foreground text-center mb-5">You'll find all Skysurfers members linked to your personal account here.</p>
            <Card className="border-border/50">
              <CardContent className="p-6 flex flex-col md:flex-row items-center gap-4">
                <div className="w-16 h-16 rounded-full overflow-hidden shrink-0">
                  <img src={destBeach} alt="Children" className="w-full h-full object-cover" />
                </div>
                <p className="text-sm text-muted-foreground flex-1 leading-relaxed">
                  You can register your kids for SkyStar Skysurfers and link them to your account. As Skysurfers, kids between two and 17 years old can earn SkyStar Miles every time they fly with US-Bangla Airlines and flyDubai. They can then use their Miles to pay for their next flight or enjoy unique lifestyle benefits with our partners worldwide.
                </p>
                <Button variant="outline" className="shrink-0 border-border text-foreground hover:bg-muted">
                  Add Skysurfers
                </Button>
              </CardContent>
            </Card>
          </section>

          {/* FAQs */}
          <section className="mb-4">
            <h2 className="text-2xl font-display font-bold text-foreground text-center mb-6">Frequently Asked Questions</h2>
            <Accordion type="single" collapsible>
              {faqs.map((faq, i) => (
                <AccordionItem key={i} value={`faq-${i}`}>
                  <AccordionTrigger className="text-sm text-foreground">{faq.q}</AccordionTrigger>
                  <AccordionContent className="text-sm text-muted-foreground">{faq.a}</AccordionContent>
                </AccordionItem>
              ))}
            </Accordion>
            <p className="text-xs text-muted-foreground mt-4 text-center">
              If you still have questions on My Family, visit the <a href="#" className="text-primary hover:underline">SkyStar FAQ page</a>.
            </p>
          </section>
        </main>

        <Footer />

        {/* Invite member modal (reused) */}
        <Dialog open={modalOpen} onOpenChange={setModalOpen}>
          <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle className="text-2xl font-display font-bold text-foreground text-center">{familyAccountName}</DialogTitle>
              <p className="text-sm text-muted-foreground text-center mt-1">
                You can add up to seven family members, including children.
              </p>
            </DialogHeader>
            <div className="mt-4 border border-border rounded-lg p-4 flex items-center gap-4">
              <UserCircle2 className="h-12 w-12 text-muted-foreground shrink-0" />
              <div className="flex-1">
                <p className="font-semibold text-foreground text-sm">{user?.name || "Nuzhat Raisa"}</p>
                <p className="text-xs text-muted-foreground">Head</p>
              </div>
              <Button variant="outline" size="sm" className="text-xs flex items-center gap-1">
                <Pencil className="h-3 w-3" /> Edit
              </Button>
              <Button size="sm" className="bg-primary hover:bg-primary/90 text-primary-foreground text-xs">Contributor</Button>
            </div>
            <Tabs defaultValue="adult" className="mt-6">
              <TabsList className="w-full grid grid-cols-3">
                <TabsTrigger value="adult">Adult (18+)</TabsTrigger>
                <TabsTrigger value="child">Child (2-17)</TabsTrigger>
                <TabsTrigger value="infant">Infant (0-1)</TabsTrigger>
              </TabsList>
              <TabsContent value="adult" className="mt-4 space-y-4">
                <p className="text-xs text-primary leading-relaxed">To invite an adult member, provide their email address and we'll send them an invitation.</p>
                <p className="text-xs text-muted-foreground font-medium">All form fields are required</p>
                <Label className="text-xs font-semibold text-foreground block">Member Details</Label>
                <div className="grid grid-cols-2 gap-3">
                  <Input placeholder="Email" value={adultEmail} onChange={(e) => setAdultEmail(e.target.value)} className="text-sm" />
                  <Select value={adultRelationship} onValueChange={setAdultRelationship}>
                    <SelectTrigger className="text-sm"><SelectValue placeholder="Relationship to you" /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="spouse">Spouse</SelectItem>
                      <SelectItem value="parent">Parent</SelectItem>
                      <SelectItem value="sibling">Sibling</SelectItem>
                      <SelectItem value="other">Other</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <Button className="bg-accent text-accent-foreground hover:bg-accent/90 font-semibold text-sm">Send invite</Button>
              </TabsContent>
              <TabsContent value="child" className="mt-4 space-y-4">
                <p className="text-xs text-primary leading-relaxed">Your child can earn their own Miles as part of SkyStar Skysurfers.</p>
                <p className="text-xs text-muted-foreground font-medium">All form fields are required</p>
                <div className="grid grid-cols-3 gap-3">
                  <Select value={childTitle} onValueChange={setChildTitle}><SelectTrigger className="text-sm"><SelectValue placeholder="Title" /></SelectTrigger><SelectContent><SelectItem value="master">Master</SelectItem><SelectItem value="miss">Miss</SelectItem></SelectContent></Select>
                  <Input placeholder="First name" value={childFirstName} onChange={(e) => setChildFirstName(e.target.value)} className="text-sm" />
                  <Input placeholder="Last name" value={childLastName} onChange={(e) => setChildLastName(e.target.value)} className="text-sm" />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <Select value={childCountry} onValueChange={setChildCountry}><SelectTrigger className="text-sm"><SelectValue placeholder="Country of residence" /></SelectTrigger><SelectContent><SelectItem value="bd">Bangladesh</SelectItem><SelectItem value="us">United States</SelectItem><SelectItem value="ae">UAE</SelectItem></SelectContent></Select>
                  <div className="grid grid-cols-3 gap-1">
                    <Input placeholder="Day" value={childDobDay} onChange={(e) => setChildDobDay(e.target.value)} className="text-sm" />
                    <Input placeholder="Month" value={childDobMonth} onChange={(e) => setChildDobMonth(e.target.value)} className="text-sm" />
                    <Input placeholder="Year" value={childDobYear} onChange={(e) => setChildDobYear(e.target.value)} className="text-sm" />
                  </div>
                </div>
                <Select value={childRelationship} onValueChange={setChildRelationship}><SelectTrigger className="text-sm max-w-xs"><SelectValue placeholder="Relationship to you" /></SelectTrigger><SelectContent><SelectItem value="son">Son</SelectItem><SelectItem value="daughter">Daughter</SelectItem><SelectItem value="ward">Ward</SelectItem></SelectContent></Select>
                <div className="space-y-3">
                  <div className="flex items-start gap-3"><Checkbox id="c1" checked={childConsent1} onCheckedChange={(v) => setChildConsent1(!!v)} /><Label htmlFor="c1" className="text-xs text-muted-foreground cursor-pointer leading-relaxed">I consent to communications being sent to me for my Skysurfer(s).</Label></div>
                  <div className="flex items-start gap-3"><Checkbox id="c2" checked={childConsent2} onCheckedChange={(v) => setChildConsent2(!!v)} /><Label htmlFor="c2" className="text-xs text-muted-foreground cursor-pointer">I consent to my child's membership in the SkyStar Skysurfers programme.</Label></div>
                  <div className="flex items-start gap-3"><Checkbox id="c3" checked={childConsent3} onCheckedChange={(v) => setChildConsent3(!!v)} /><Label htmlFor="c3" className="text-xs text-muted-foreground cursor-pointer">I have read and agreed to the <span className="font-semibold text-primary">SkyStar Programme Rules</span>.</Label></div>
                </div>
                <Button className="bg-accent text-accent-foreground hover:bg-accent/90 font-semibold text-sm">Register</Button>
              </TabsContent>
              <TabsContent value="infant" className="mt-4 space-y-4">
                <div className="bg-muted border border-border rounded-lg p-4 flex items-start gap-3">
                  <Info className="h-4 w-4 text-muted-foreground shrink-0 mt-0.5" />
                  <p className="text-xs text-muted-foreground leading-relaxed"><strong>Note</strong> — Although infants won't earn Miles, they can still be added to My Family so that you can redeem Miles for them.</p>
                </div>
                <div className="grid grid-cols-3 gap-3">
                  <Select value={infantTitle} onValueChange={setInfantTitle}><SelectTrigger className="text-sm"><SelectValue placeholder="Title" /></SelectTrigger><SelectContent><SelectItem value="master">Master</SelectItem><SelectItem value="miss">Miss</SelectItem></SelectContent></Select>
                  <Input placeholder="First name" value={infantFirstName} onChange={(e) => setInfantFirstName(e.target.value)} className="text-sm" />
                  <Input placeholder="Last name" value={infantLastName} onChange={(e) => setInfantLastName(e.target.value)} className="text-sm" />
                </div>
                <div className="grid grid-cols-3 gap-1 max-w-xs">
                  <Input placeholder="Day" value={infantDobDay} onChange={(e) => setInfantDobDay(e.target.value)} className="text-sm" />
                  <Input placeholder="Month" value={infantDobMonth} onChange={(e) => setInfantDobMonth(e.target.value)} className="text-sm" />
                  <Input placeholder="Year" value={infantDobYear} onChange={(e) => setInfantDobYear(e.target.value)} className="text-sm" />
                </div>
                <Button className="bg-accent text-accent-foreground hover:bg-accent/90 font-semibold text-sm">Add infant</Button>
              </TabsContent>
            </Tabs>
          </DialogContent>
        </Dialog>
      </div>
    );
  }

  // ── Info / Landing View ────────────────────────────────────────────
  return (
    <div className="min-h-screen flex flex-col bg-background">
      <Navbar />
      <DashboardHeader />

      {/* Page heading */}
      <div className="text-center py-8 bg-muted/30">
        <p className="text-xs tracking-widest text-muted-foreground mb-1">SKYSTAR PRIVILEGE CLUB</p>
        <h1 className="text-3xl font-display font-bold text-foreground mb-2">My Family</h1>
        <p className="text-sm text-muted-foreground">Reach rewards together, faster</p>
      </div>

      {/* CTA for logged-in users */}
      {isLoggedIn && (
        <div className="max-w-4xl mx-auto px-4 pt-6 w-full">
          <div className="flex flex-col sm:flex-row items-center justify-between gap-4 bg-primary/5 border border-primary/20 rounded-xl p-5">
            <div className="flex items-center gap-3">
              <LayoutDashboard className="h-6 w-6 text-primary shrink-0" />
              <div>
                <p className="font-semibold text-foreground text-sm">Welcome back, {user?.name?.split(" ")[0]}!</p>
                <p className="text-xs text-muted-foreground">Access your My Family account dashboard.</p>
              </div>
            </div>
            <div className="flex gap-3">
              <Button
                onClick={() => setShowDashboard(true)}
                className="bg-primary text-primary-foreground hover:bg-primary/90 font-semibold flex items-center gap-2"
              >
                <LayoutDashboard className="h-4 w-4" />
                Family Dashboard
              </Button>
              <Button onClick={openModal} variant="outline" className="font-semibold">
                Create Account
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Benefits cards */}
      <div className="max-w-4xl mx-auto px-4 py-8 w-full">
        <div className="grid md:grid-cols-3 gap-4 mb-6">
          {benefits.map((b) => (
            <Card key={b.title} className="border-border/50">
              <CardContent className="p-5 text-center">
                <b.icon className="h-6 w-6 text-accent mx-auto mb-2" />
                <h3 className="font-semibold text-sm text-foreground mb-1">{b.title}</h3>
                <p className="text-xs text-muted-foreground">{b.desc}</p>
              </CardContent>
            </Card>
          ))}
        </div>
        {!isLoggedIn && (
          <div className="text-center">
            <Button onClick={openModal} className="bg-accent text-accent-foreground hover:bg-accent/90 font-semibold">
              Create a My Family account
            </Button>
          </div>
        )}
      </div>

      {/* Family image + contribute info */}
      <div className="relative mb-0">
        <img src={heroFamilyImg} alt="Family on beach" className="w-full h-72 md:h-96 object-cover" />
        <div className="absolute inset-0 bg-gradient-to-l from-background/90 to-transparent" />
        <div className="absolute right-0 top-0 bottom-0 flex items-center">
          <div className="max-w-sm p-6 md:p-8">
            <p className="text-xs tracking-widest text-muted-foreground mb-1">MY FAMILY</p>
            <h2 className="text-xl font-display font-bold text-foreground mb-3">How do I contribute Miles?</h2>
            <div className="w-12 h-0.5 bg-accent mb-4" />
            <p className="text-sm text-muted-foreground leading-relaxed mb-3">
              Every time you fly with US-Bangla Airlines and our airline partners, spend with our bank, hotel, car rental, retail and lifestyle partners, you can automatically pool the Miles you earn into a My Family account.
            </p>
            <p className="text-sm text-muted-foreground leading-relaxed">
              You can choose to contribute all of the SkyStar Miles to your My Family account or set your contribution to 0%. Any Miles you don't contribute will stay in your own account.
            </p>
          </div>
        </div>
      </div>

      <main className="flex-1 max-w-4xl mx-auto px-4 py-10 w-full">
        {/* How to join */}
        <section className="text-center mb-12">
          <h2 className="text-2xl font-display font-bold text-foreground mb-2">How to join</h2>
          <p className="text-sm text-muted-foreground mb-6">
            Sharing rewards is always more rewarding. Join My Family to combine your SkyStar Miles and enjoy rewards together, faster.
          </p>
          <Button onClick={openModal} className="bg-accent text-accent-foreground hover:bg-accent/90 font-semibold mb-8">
            Create a My Family account
          </Button>
          <div className="grid md:grid-cols-3 gap-6">
            {steps.map((step) => (
              <div key={step.num} className="text-center">
                <div className="w-8 h-8 rounded-full bg-accent text-accent-foreground flex items-center justify-center mx-auto mb-3 text-sm font-bold">
                  {step.num}
                </div>
                <div className="h-36 overflow-hidden rounded-lg mb-3">
                  <img src={step.image} alt={step.title} className="w-full h-full object-cover" />
                </div>
                <h3 className="font-semibold text-accent text-sm mb-1">{step.title}</h3>
                <p className="text-xs text-muted-foreground">{step.desc}</p>
              </div>
            ))}
          </div>
        </section>

        {/* Your Children */}
        <section className="mb-12">
          <h2 className="text-2xl font-display font-bold text-foreground text-center mb-2">Your Children</h2>
          <p className="text-xs text-muted-foreground text-center mb-6">You'll find all SkyStar members linked to your personal account here.</p>
          <Card className="border-border/50">
            <CardContent className="p-6 flex flex-col md:flex-row items-center gap-4">
              <Users className="h-8 w-8 text-accent shrink-0" />
              <p className="text-sm text-muted-foreground flex-1">
                You can register your kids for SkyStar and link them to your account. As SkyStar members aged between 2 and 17, your children can earn SkyStar Miles every time they fly to and from eligible destinations.
              </p>
              <Button variant="outline" className="shrink-0" onClick={openModal}>Add Skysurfers</Button>
            </CardContent>
          </Card>
        </section>

        {/* FAQs */}
        <section className="mb-10">
          <h2 className="text-2xl font-display font-bold text-foreground text-center mb-6">Frequently Asked Questions</h2>
          <Accordion type="single" collapsible>
            {faqs.map((faq, i) => (
              <AccordionItem key={i} value={`faq-${i}`}>
                <AccordionTrigger className="text-sm text-foreground">{faq.q}</AccordionTrigger>
                <AccordionContent className="text-sm text-muted-foreground">{faq.a}</AccordionContent>
              </AccordionItem>
            ))}
          </Accordion>
        </section>
      </main>

      <Footer />

      {/* Create My Family Modal */}
      <Dialog open={modalOpen} onOpenChange={setModalOpen}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          {modalStep === "create" && (
            <>
              <DialogHeader>
                <DialogTitle className="text-lg font-bold text-foreground">Create a My Family account</DialogTitle>
                <p className="text-sm text-muted-foreground mt-1">
                  Let's start setting up your My Family account. Please enter a name and choose your contribution preference.
                </p>
              </DialogHeader>
              <div className="space-y-6 mt-4">
                <Input
                  placeholder="Family Name"
                  value={familyName}
                  onChange={(e) => setFamilyName(e.target.value)}
                  className="text-sm"
                />
                <div>
                  <div className="flex items-center gap-2 mb-1">
                    <Label className="font-semibold text-sm text-foreground">Contribute SkyStar Miles</Label>
                    <Info className="h-4 w-4 text-muted-foreground" />
                  </div>
                  <p className="text-xs text-muted-foreground mb-4">
                    Would you like to contribute all your SkyStar Miles to your My Family account? You can opt in or opt out at any time.
                  </p>
                  <RadioGroup value={contributeChoice} onValueChange={setContributeChoice} className="space-y-3">
                    <div className="flex items-center space-x-3">
                      <RadioGroupItem value="no" id="contribute-no" />
                      <Label htmlFor="contribute-no" className="text-sm cursor-pointer">No, I would not like to contribute my SkyStar Miles.</Label>
                    </div>
                    <div className="flex items-center space-x-3">
                      <RadioGroupItem value="yes" id="contribute-yes" />
                      <Label htmlFor="contribute-yes" className="text-sm cursor-pointer">Yes, I would like to contribute all my SkyStar Miles.</Label>
                    </div>
                  </RadioGroup>
                </div>
                <div className="flex items-start gap-3">
                  <Checkbox id="accept-rules" checked={acceptRules} onCheckedChange={(v) => setAcceptRules(!!v)} />
                  <Label htmlFor="accept-rules" className="text-sm cursor-pointer leading-relaxed">
                    I accept the <span className="font-semibold text-primary">SkyStar Privilege Club Programme Rules</span>
                  </Label>
                </div>
                <Button
                  className="w-full bg-accent text-accent-foreground hover:bg-accent/90 font-semibold"
                  disabled={!familyName || !contributeChoice || !acceptRules}
                  onClick={handleContinue}
                >
                  Continue
                </Button>
              </div>
            </>
          )}

          {modalStep === "members" && (
            <>
              <DialogHeader>
                <DialogTitle className="text-2xl font-display font-bold text-foreground text-center">{familyName}</DialogTitle>
                <p className="text-sm text-muted-foreground text-center mt-1">
                  You can add up to seven family members, including children. Infants can be added at any time.
                </p>
              </DialogHeader>
              <div className="mt-4 border border-border rounded-lg p-4 flex items-center gap-4">
                <UserCircle2 className="h-12 w-12 text-muted-foreground shrink-0" />
                <div className="flex-1">
                  <p className="font-semibold text-foreground text-sm">{user?.name || "Nuzhat Raisa"}</p>
                  <p className="text-xs text-muted-foreground">Head</p>
                </div>
                <Button variant="outline" size="sm" className="text-xs flex items-center gap-1"><Pencil className="h-3 w-3" /> Edit</Button>
                <Button size="sm" className="bg-primary hover:bg-primary/90 text-primary-foreground text-xs">Contributor</Button>
              </div>
              <Tabs defaultValue="adult" className="mt-6">
                <TabsList className="w-full grid grid-cols-3">
                  <TabsTrigger value="adult">Adult (18+)</TabsTrigger>
                  <TabsTrigger value="child">Child (2-17)</TabsTrigger>
                  <TabsTrigger value="infant">Infant (0-1)</TabsTrigger>
                </TabsList>
                <TabsContent value="adult" className="mt-4 space-y-4">
                  <p className="text-xs text-primary leading-relaxed">To invite an adult member to join My Family, simply provide their email address and we'll send them an invitation.</p>
                  <p className="text-xs text-muted-foreground font-medium">All form fields are required</p>
                  <Label className="text-xs font-semibold text-foreground block">Member Details</Label>
                  <div className="grid grid-cols-2 gap-3">
                    <Input placeholder="Email" value={adultEmail} onChange={(e) => setAdultEmail(e.target.value)} className="text-sm" />
                    <Select value={adultRelationship} onValueChange={setAdultRelationship}>
                      <SelectTrigger className="text-sm"><SelectValue placeholder="Relationship to you" /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="spouse">Spouse</SelectItem>
                        <SelectItem value="parent">Parent</SelectItem>
                        <SelectItem value="sibling">Sibling</SelectItem>
                        <SelectItem value="other">Other</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="flex gap-3">
                    <Button className="bg-accent text-accent-foreground hover:bg-accent/90 font-semibold text-sm">Send invite</Button>
                    <Button variant="outline" className="text-sm flex items-center gap-1" onClick={handleCreateAccount}>
                      Go to Dashboard <ArrowRight className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </TabsContent>
                <TabsContent value="child" className="mt-4 space-y-4">
                  <p className="text-xs text-primary leading-relaxed">Your child can earn their own Miles as part of SkyStar Skysurfers.</p>
                  <p className="text-xs text-muted-foreground font-medium">All form fields are required</p>
                  <div className="grid grid-cols-3 gap-3">
                    <Select value={childTitle} onValueChange={setChildTitle}><SelectTrigger className="text-sm"><SelectValue placeholder="Title" /></SelectTrigger><SelectContent><SelectItem value="master">Master</SelectItem><SelectItem value="miss">Miss</SelectItem></SelectContent></Select>
                    <Input placeholder="First name" value={childFirstName} onChange={(e) => setChildFirstName(e.target.value)} className="text-sm" />
                    <Input placeholder="Last name" value={childLastName} onChange={(e) => setChildLastName(e.target.value)} className="text-sm" />
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <Select value={childCountry} onValueChange={setChildCountry}><SelectTrigger className="text-sm"><SelectValue placeholder="Country of residence" /></SelectTrigger><SelectContent><SelectItem value="bd">Bangladesh</SelectItem><SelectItem value="us">United States</SelectItem><SelectItem value="ae">UAE</SelectItem></SelectContent></Select>
                    <div className="grid grid-cols-3 gap-1">
                      <Input placeholder="Day" value={childDobDay} onChange={(e) => setChildDobDay(e.target.value)} className="text-sm" />
                      <Input placeholder="Month" value={childDobMonth} onChange={(e) => setChildDobMonth(e.target.value)} className="text-sm" />
                      <Input placeholder="Year" value={childDobYear} onChange={(e) => setChildDobYear(e.target.value)} className="text-sm" />
                    </div>
                  </div>
                  <Select value={childRelationship} onValueChange={setChildRelationship}><SelectTrigger className="text-sm max-w-xs"><SelectValue placeholder="Relationship to you" /></SelectTrigger><SelectContent><SelectItem value="son">Son</SelectItem><SelectItem value="daughter">Daughter</SelectItem><SelectItem value="ward">Ward</SelectItem></SelectContent></Select>
                  <div className="space-y-3">
                    <div className="flex items-start gap-3"><Checkbox id="c1b" checked={childConsent1} onCheckedChange={(v) => setChildConsent1(!!v)} /><Label htmlFor="c1b" className="text-xs text-muted-foreground cursor-pointer leading-relaxed">I consent to communications being sent to me for my Skysurfer(s).</Label></div>
                    <div className="flex items-start gap-3"><Checkbox id="c2b" checked={childConsent2} onCheckedChange={(v) => setChildConsent2(!!v)} /><Label htmlFor="c2b" className="text-xs text-muted-foreground cursor-pointer">I consent to my child's membership in the SkyStar Skysurfers programme.</Label></div>
                    <div className="flex items-start gap-3"><Checkbox id="c3b" checked={childConsent3} onCheckedChange={(v) => setChildConsent3(!!v)} /><Label htmlFor="c3b" className="text-xs text-muted-foreground cursor-pointer">I have read and agreed to the <span className="font-semibold text-primary">SkyStar Programme Rules</span>.</Label></div>
                  </div>
                  <Button className="bg-accent text-accent-foreground hover:bg-accent/90 font-semibold text-sm">Register</Button>
                </TabsContent>
                <TabsContent value="infant" className="mt-4 space-y-4">
                  <div className="bg-muted border border-border rounded-lg p-4 flex items-start gap-3">
                    <Info className="h-4 w-4 text-muted-foreground shrink-0 mt-0.5" />
                    <p className="text-xs text-muted-foreground leading-relaxed"><strong>Note</strong> — Although infants won't earn Miles, they can still be added to My Family so that you can redeem Miles for them.</p>
                  </div>
                  <div className="grid grid-cols-3 gap-3">
                    <Select value={infantTitle} onValueChange={setInfantTitle}><SelectTrigger className="text-sm"><SelectValue placeholder="Title" /></SelectTrigger><SelectContent><SelectItem value="master">Master</SelectItem><SelectItem value="miss">Miss</SelectItem></SelectContent></Select>
                    <Input placeholder="First name" value={infantFirstName} onChange={(e) => setInfantFirstName(e.target.value)} className="text-sm" />
                    <Input placeholder="Last name" value={infantLastName} onChange={(e) => setInfantLastName(e.target.value)} className="text-sm" />
                  </div>
                  <div className="grid grid-cols-3 gap-1 max-w-xs">
                    <Input placeholder="Day" value={infantDobDay} onChange={(e) => setInfantDobDay(e.target.value)} className="text-sm" />
                    <Input placeholder="Month" value={infantDobMonth} onChange={(e) => setInfantDobMonth(e.target.value)} className="text-sm" />
                    <Input placeholder="Year" value={infantDobYear} onChange={(e) => setInfantDobYear(e.target.value)} className="text-sm" />
                  </div>
                  <Button className="bg-accent text-accent-foreground hover:bg-accent/90 font-semibold text-sm">Add infant</Button>
                </TabsContent>
              </Tabs>
              <div className="mt-6 pt-4 border-t border-border text-center">
                <Button className="bg-primary text-primary-foreground hover:bg-primary/90 font-semibold flex items-center gap-2 mx-auto" onClick={handleCreateAccount}>
                  <LayoutDashboard className="h-4 w-4" />
                  Go to Family Dashboard
                </Button>
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
