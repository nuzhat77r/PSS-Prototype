import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Link, useNavigate } from "react-router-dom";
import { Plane, Star, Eye, EyeOff } from "lucide-react";
import { useState } from "react";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/contexts/AuthContext";
import { isSkyStarNumber, signInMember } from "@/ibe/member";
import { ApiError } from "@/ibe/api";

export default function Login() {
  const [showPassword, setShowPassword] = useState(false);
  const [memberId, setMemberId] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();
  const { toast } = useToast();
  const { login, loginAs } = useAuth();

  const handleLogin = (e: React.FormEvent) => {
    e.preventDefault();
    if (!memberId || !password) {
      toast({ title: "Missing fields", description: "Please enter your Membership ID and password.", variant: "destructive" });
      return;
    }
    setLoading(true);
    if (isSkyStarNumber(memberId)) {
      // A SkyStar number signs in against the loyalty system (in this demo, with the member's last name as the password).
      signInMember(memberId, password).then(m => {
        loginAs({ name: `${m.first} ${m.last}`, memberId: m.number, email: m.email });
        toast({ title: `Welcome back, ${m.first}!`, description: `${m.tier} member · ${m.miles.toLocaleString()} miles` });
        navigate("/dashboard");
      }, (err: ApiError) => toast({ title: "Can't sign in", description: err.message, variant: "destructive" })).finally(() => setLoading(false));
      return;
    }
    setTimeout(() => {
      setLoading(false);
      login(memberId);
      toast({ title: "Welcome back!", description: "You have successfully signed in to SkyStar." });
      navigate("/dashboard");
    }, 1200);
  };

  return (
    <div className="min-h-screen flex flex-col">
      <Navbar />
      <main className="flex-1 relative flex items-center justify-center py-16 px-4 overflow-hidden bg-[hsl(212,40%,97%)]">

        {/* Decorative blobs */}
        <div className="absolute top-0 left-0 w-[480px] h-[480px] rounded-full bg-primary/5 -translate-x-1/2 -translate-y-1/3 pointer-events-none" />
        <div className="absolute bottom-0 right-0 w-[360px] h-[360px] rounded-full bg-accent/10 translate-x-1/3 translate-y-1/4 pointer-events-none" />
        <div className="absolute top-1/2 left-1/3 w-[200px] h-[200px] rounded-full bg-sapphire/5 pointer-events-none" />

        <div className="w-full max-w-md relative z-10">
          {/* Logo mark */}
          <div className="text-center mb-8">
            <div className="inline-flex items-center justify-center gap-2 bg-primary rounded-2xl px-5 py-3 mb-4 shadow-lg shadow-primary/20">
              <Plane className="h-5 w-5 text-primary-foreground" />
              <Star className="h-4 w-4 text-accent" />
            </div>
            <h1 className="text-2xl font-display font-bold text-foreground">SkyStar Privilege Club</h1>
            <p className="text-muted-foreground text-sm mt-1">Sign in to your account</p>
          </div>

          <Card className="border border-border/60 shadow-xl shadow-sapphire/5 bg-white/90 backdrop-blur-sm">
            <CardHeader className="pb-4">
              <CardTitle className="text-xl text-center text-foreground">Welcome back</CardTitle>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleLogin} className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="memberId">Membership ID or Email</Label>
                  <Input id="memberId" placeholder="e.g. FFP10009" className="h-11" value={memberId} onChange={(e) => setMemberId(e.target.value)} />
                  <p className="text-xs text-muted-foreground">Demo: sign in with a SkyStar number (e.g. FFP10009) and the member's last name (e.g. Quinn) as the password to book flights with miles.</p>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="password">Password</Label>
                  <div className="relative">
                    <Input id="password" type={showPassword ? "text" : "password"} placeholder="Enter your password" className="h-11 pr-10" value={password} onChange={(e) => setPassword(e.target.value)} />
                    <button type="button" onClick={() => setShowPassword(!showPassword)} className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground">
                      {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                </div>
                <div className="flex items-center justify-between text-sm">
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input type="checkbox" className="rounded border-border" />
                    <span className="text-muted-foreground">Remember me</span>
                  </label>
                  <a href="#" className="text-primary hover:underline font-medium">Forgot password?</a>
                </div>
                <Button type="submit" disabled={loading} className="w-full h-11 bg-primary hover:bg-primary/90 text-primary-foreground font-semibold mt-2">
                  {loading ? "Signing in..." : "Sign In"}
                </Button>
              </form>

              <div className="relative my-4">
                <div className="absolute inset-0 flex items-center"><div className="w-full border-t border-border" /></div>
                <div className="relative flex justify-center text-xs"><span className="bg-white px-2 text-muted-foreground">or</span></div>
              </div>

              <Link to="/join">
                <Button variant="outline" className="w-full h-11 border-accent text-accent hover:bg-accent hover:text-accent-foreground font-semibold">
                  Join SkyStar Privilege Club
                </Button>
              </Link>

              <p className="text-center text-xs text-muted-foreground mt-4">
                By signing in, you agree to our{" "}
                <a href="#" className="text-primary hover:underline">Terms & Conditions</a> and{" "}
                <a href="#" className="text-primary hover:underline">Privacy Policy</a>.
              </p>
            </CardContent>
          </Card>
        </div>
      </main>
      <Footer />
    </div>
  );
}
