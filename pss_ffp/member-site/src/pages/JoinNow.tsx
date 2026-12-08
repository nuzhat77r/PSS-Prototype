import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Link, useNavigate } from "react-router-dom";
import { Plane, Star, CheckCircle } from "lucide-react";
import { useState } from "react";
import { useToast } from "@/hooks/use-toast";

const perks = [
  "Earn 1 mile per BDT 100 on every flight",
  "Exclusive member-only offers and promotions",
  "Priority waitlist and online check-in",
  "Family pooling – share miles with loved ones",
  "Partner rewards across hotels, dining & shopping",
];

export default function JoinNow() {
  const [loading, setLoading] = useState(false);
  const [form, setForm] = useState({ firstName: "", lastName: "", email: "", phone: "", password: "", confirmPassword: "" });
  const [agreed, setAgreed] = useState(false);
  const navigate = useNavigate();
  const { toast } = useToast();

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.firstName || !form.lastName || !form.email || !form.password) {
      toast({ title: "Missing fields", description: "Please fill in all required fields.", variant: "destructive" });
      return;
    }
    if (form.password !== form.confirmPassword) {
      toast({ title: "Password mismatch", description: "Passwords do not match.", variant: "destructive" });
      return;
    }
    if (!agreed) {
      toast({ title: "Terms required", description: "Please agree to the Terms & Conditions.", variant: "destructive" });
      return;
    }
    setLoading(true);
    setTimeout(() => {
      setLoading(false);
      toast({ title: "Welcome to SkyStar! 🎉", description: "Your account has been created successfully." });
      navigate("/dashboard");
    }, 1500);
  };

  const updateField = (field: string, value: string) => setForm(prev => ({ ...prev, [field]: value }));

  return (
    <div className="min-h-screen flex flex-col">
      <Navbar />
      <main className="flex-1 relative py-16 px-4 overflow-hidden bg-[hsl(212,40%,97%)]">

        {/* Decorative blobs */}
        <div className="absolute top-0 right-0 w-[500px] h-[500px] rounded-full bg-primary/5 translate-x-1/3 -translate-y-1/4 pointer-events-none" />
        <div className="absolute bottom-0 left-0 w-[400px] h-[400px] rounded-full bg-accent/10 -translate-x-1/4 translate-y-1/4 pointer-events-none" />
        <div className="absolute top-1/2 right-1/3 w-[240px] h-[240px] rounded-full bg-sapphire/5 pointer-events-none" />

        <div className="max-w-5xl mx-auto grid md:grid-cols-2 gap-12 items-start relative z-10">

          {/* Left: value prop */}
          <div className="pt-6">
            <div className="inline-flex items-center justify-center gap-2 bg-primary rounded-2xl px-5 py-3 mb-6 shadow-lg shadow-primary/20">
              <Plane className="h-5 w-5 text-primary-foreground" />
              <Star className="h-4 w-4 text-accent" />
            </div>
            <h1 className="text-3xl md:text-4xl font-display font-bold text-foreground mb-4 leading-tight">
              Join <span className="text-primary">SkyStar</span> Privilege Club
            </h1>
            <p className="text-muted-foreground mb-8 leading-relaxed text-sm">
              Start earning miles from your very first flight. Membership is free and takes less than 2 minutes.
            </p>

            <ul className="space-y-3 mb-10">
              {perks.map((perk) => (
                <li key={perk} className="flex items-start gap-3">
                  <div className="w-5 h-5 rounded-full bg-primary/10 flex items-center justify-center shrink-0 mt-0.5">
                    <CheckCircle className="h-3.5 w-3.5 text-primary" />
                  </div>
                  <span className="text-sm text-foreground/80">{perk}</span>
                </li>
              ))}
            </ul>

            {/* Decorative tier strip */}
            <div className="rounded-2xl border border-border bg-white/70 backdrop-blur-sm px-5 py-4 shadow-sm">
              <p className="text-xs font-bold text-muted-foreground uppercase tracking-wide mb-3">Membership Tiers</p>
              <div className="flex gap-3">
                {[
                  { label: "Silver", color: "bg-gray-300" },
                  { label: "Gold", color: "bg-accent" },
                  { label: "Platinum", color: "bg-primary/70" },
                  { label: "Titanium", color: "bg-foreground" },
                ].map((t) => (
                  <div key={t.label} className="flex-1 text-center">
                    <div className={`h-1.5 rounded-full ${t.color} mb-1.5`} />
                    <p className="text-[10px] font-semibold text-muted-foreground">{t.label}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Right: form */}
          <Card className="border border-border/60 shadow-xl shadow-sapphire/5 bg-white/90 backdrop-blur-sm">
            <CardHeader>
              <CardTitle className="text-xl text-foreground">Create Your Account</CardTitle>
              <CardDescription>Fill in your details to get started</CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleSubmit} className="space-y-4">
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-2">
                    <Label>Title</Label>
                    <Select>
                      <SelectTrigger className="h-10"><SelectValue placeholder="Title" /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="mr">Mr</SelectItem>
                        <SelectItem value="mrs">Mrs</SelectItem>
                        <SelectItem value="ms">Ms</SelectItem>
                        <SelectItem value="dr">Dr</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-2">
                    <Label>Gender</Label>
                    <Select>
                      <SelectTrigger className="h-10"><SelectValue placeholder="Gender" /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="male">Male</SelectItem>
                        <SelectItem value="female">Female</SelectItem>
                        <SelectItem value="other">Other</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-2">
                    <Label>First Name *</Label>
                    <Input placeholder="First name" className="h-10" value={form.firstName} onChange={e => updateField("firstName", e.target.value)} />
                  </div>
                  <div className="space-y-2">
                    <Label>Last Name *</Label>
                    <Input placeholder="Last name" className="h-10" value={form.lastName} onChange={e => updateField("lastName", e.target.value)} />
                  </div>
                </div>
                <div className="space-y-2">
                  <Label>Email Address *</Label>
                  <Input type="email" placeholder="your@email.com" className="h-10" value={form.email} onChange={e => updateField("email", e.target.value)} />
                </div>
                <div className="space-y-2">
                  <Label>Phone Number</Label>
                  <Input placeholder="+880 1XXX-XXXXXX" className="h-10" value={form.phone} onChange={e => updateField("phone", e.target.value)} />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-2">
                    <Label>Date of Birth</Label>
                    <Input type="date" className="h-10" />
                  </div>
                  <div className="space-y-2">
                    <Label>Nationality</Label>
                    <Select>
                      <SelectTrigger className="h-10"><SelectValue placeholder="Select" /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="bd">Bangladeshi</SelectItem>
                        <SelectItem value="in">Indian</SelectItem>
                        <SelectItem value="us">American</SelectItem>
                        <SelectItem value="gb">British</SelectItem>
                        <SelectItem value="other">Other</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>
                <div className="space-y-2">
                  <Label>Password *</Label>
                  <Input type="password" placeholder="Min 8 characters" className="h-10" value={form.password} onChange={e => updateField("password", e.target.value)} />
                </div>
                <div className="space-y-2">
                  <Label>Confirm Password *</Label>
                  <Input type="password" placeholder="Re-enter password" className="h-10" value={form.confirmPassword} onChange={e => updateField("confirmPassword", e.target.value)} />
                </div>

                <label className="flex items-start gap-2 text-xs text-muted-foreground cursor-pointer mt-2">
                  <input type="checkbox" className="rounded border-border mt-0.5" checked={agreed} onChange={e => setAgreed(e.target.checked)} />
                  I agree to the SkyStar Privilege Club Terms & Conditions and Privacy Policy.
                </label>

                <Button type="submit" disabled={loading} className="w-full h-11 bg-accent text-accent-foreground hover:bg-gold-light font-semibold mt-2">
                  {loading ? "Creating Account..." : "Create Account"}
                </Button>
              </form>

              <p className="text-center text-sm text-muted-foreground mt-4">
                Already a member?{" "}
                <Link to="/login" className="text-primary hover:underline font-medium">Sign in</Link>
              </p>
            </CardContent>
          </Card>
        </div>
      </main>
      <Footer />
    </div>
  );
}
