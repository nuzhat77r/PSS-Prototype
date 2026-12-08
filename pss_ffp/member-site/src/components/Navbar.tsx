import { Link, useLocation, useNavigate } from "react-router-dom";
import { Menu, X, ChevronDown, Globe, CreditCard, Users, Award, Gift, ArrowUpDown, Calculator, Wallet, Star, LogOut } from "lucide-react";
import { useState, useRef, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/contexts/AuthContext";
import logo from "@/assets/usbangla-logo.png";

const accountMenuItems = [
  { label: "Account Summary", href: "/dashboard" },
  { label: "Book Flights", href: "/book-flights" },
  { label: "Miles", href: "/how-to-earn" },
  { label: "Bookings", href: "/bookings" },
  { label: "Check-ins", href: "/bookings" },
  { label: "Rewards & Vouchers", href: "/rewards-vouchers" },
  { label: "Profile", href: "/profile" },
  { label: "Messages", href: "/messages" },
];

const navItems = [
  { label: "BOOK", href: "/book-flights" },
  { label: "MANAGE", href: "/bookings" },
  { label: "EXPERIENCE", href: "/how-to-use" },
  { label: "WHERE WE FLY", href: "/how-to-earn" },
  { label: "LOYALTY", href: "#", hasSubmenu: true },
  { label: "HELP", href: "/claim-miles" },
];

const loyaltySubmenu = {
  discover: [
    { label: "About Privilege Club", href: "/about-privilege-club", icon: Globe },
    { label: "Member Tiers & Benefits", href: "/tier-benefits", icon: Award },
    { label: "Digital Membership Card", href: "/digital-card", icon: CreditCard },
    { label: "Family Programme", href: "/family-programme", icon: Users },
  ],
  earn: [
    { label: "Earn Miles", href: "/how-to-earn", icon: Star },
    { label: "Claim Missing Miles", href: "/claim-miles", icon: Wallet },
    { label: "Buy or Boost Miles", href: "/transfer-miles", icon: Gift },
    { label: "Miles Calculator", href: "/miles-calculator", icon: Calculator },
  ],
  spend: [
    { label: "Spend Your Miles", href: "/how-to-use", icon: ArrowUpDown },
    { label: "Cash + Miles", href: "/cash-miles", icon: Calculator },
    { label: "Rewards & Vouchers", href: "/rewards-vouchers", icon: Gift },
  ],
  skystar: [
    { label: "Club Rewards", href: "/rewards-vouchers", icon: Award },
    { label: "Sky Star Club Benefits", href: "/skystar-benefits", icon: Star },
    { label: "How It Works?", href: "/how-to-earn", icon: Globe },
    { label: "Miles Validity", href: "/miles-validity", icon: Calculator },
  ],
};

export function Navbar() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [loyaltyOpen, setLoyaltyOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();
  const { isLoggedIn, user, logout } = useAuth();
  const isLanding = location.pathname === "/";
  const menuRef = useRef<HTMLDivElement>(null);
  const accountRef = useRef<HTMLDivElement>(null);

  const handleLogout = () => {
    logout();
    navigate("/");
  };

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setLoyaltyOpen(false);
      }
      if (accountRef.current && !accountRef.current.contains(event.target as Node)) {
        setAccountOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  return (
    <header className="bg-slate-100 text-foreground border-b border-slate-200 sticky top-0 z-50 shadow-md">
      <div className="max-w-7xl mx-auto px-4">
        <div className="flex items-center justify-between h-16">
          {/* Logo */}
          <Link to="/" className="flex items-center shrink-0">
            <img src={logo} alt="US-Bangla Airlines" className="h-10 w-auto" />
          </Link>

          {/* Desktop Nav */}
          <nav className="hidden md:flex items-center gap-1">
            {navItems.map((item) =>
              item.hasSubmenu ? (
                <button
                  key={item.label}
                  onClick={() => setLoyaltyOpen(!loyaltyOpen)}
                  className="px-3 py-2 text-xs font-semibold tracking-wide text-foreground hover:bg-foreground/10 rounded transition-colors flex items-center gap-1"
                >
                  {item.label}
                  <ChevronDown className={`h-3 w-3 transition-transform ${loyaltyOpen ? 'rotate-180' : ''}`} />
                </button>
              ) : (
                <Link
                  key={item.label}
                  to={item.href}
                  className="px-3 py-2 text-xs font-semibold tracking-wide text-foreground hover:bg-foreground/10 rounded transition-colors"
                >
                  {item.label}
                </Link>
              )
            )}
          </nav>

          {/* Right side */}
          <div className="hidden md:flex items-center gap-3">
            {isLoggedIn ? (
              <div className="flex items-center gap-4 text-sm">
                {/* Name + email */}
                <div className="flex flex-col leading-tight">
                  <span className="text-xs font-semibold text-foreground">Ms {user?.name}</span>
                  <span className="text-[10px] text-foreground/70">{user?.email || "nuzhat.analyst@gmail.com"}</span>
                </div>
                {/* Clickable avatar with dropdown */}
                <div className="relative" ref={accountRef}>
                  <button
                    onClick={() => setAccountOpen(!accountOpen)}
                    className="w-9 h-9 rounded-full bg-accent flex items-center justify-center text-primary-foreground font-bold text-sm hover:bg-gold-light transition-colors focus:outline-none focus:ring-2 focus:ring-primary/50"
                  >
                    {user?.name.split(" ").map(n => n[0]).join("")}
                  </button>

                  {accountOpen && (
                    <div className="absolute right-0 top-full mt-2 w-64 bg-card border border-border rounded-xl shadow-2xl z-50 overflow-hidden animate-accordion-down">
                      {/* User info */}
                      <div className="px-5 pt-5 pb-4 border-b border-border">
                        <p className="font-bold text-foreground text-sm">Miss {user?.name}</p>
                        <p className="text-xs text-muted-foreground font-semibold mt-1 uppercase tracking-wide">SKYSTAR</p>
                        <p className="text-xs text-muted-foreground">{user?.memberId?.replace("SKYSTAR ", "")}</p>
                        <p className="text-xs font-bold text-primary mt-2">24,500 miles</p>
                      </div>
                      {/* Menu items */}
                      <ul className="py-2">
                        {accountMenuItems.map((item) => (
                          <li key={item.label}>
                            <Link
                              to={item.href}
                              onClick={() => setAccountOpen(false)}
                              className="block px-5 py-2 text-sm text-foreground hover:text-primary hover:bg-primary/5 transition-colors"
                            >
                              {item.label}
                            </Link>
                          </li>
                        ))}
                      </ul>
                      {/* Logout */}
                      <div className="px-5 py-4 border-t border-border">
                        <button
                          onClick={handleLogout}
                          className="w-full bg-primary text-primary-foreground text-xs font-bold tracking-widest uppercase py-2.5 rounded-lg hover:bg-primary/90 transition-colors flex items-center justify-center gap-2"
                        >
                          <LogOut className="h-3.5 w-3.5" />
                          Log out
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            ) : (
              <>
                <Link to="/login">
                  <Button size="sm" className="border border-foreground/40 bg-transparent text-foreground hover:bg-foreground/10 text-xs font-semibold">
                    Login
                  </Button>
                </Link>
                <Link to="/join">
                  <Button size="sm" className="bg-accent text-accent-foreground hover:bg-gold-light text-xs font-semibold">
                    Join Now
                  </Button>
                </Link>
              </>
            )}
          </div>

          {/* Mobile toggle */}
          <button className="md:hidden text-foreground" onClick={() => setMobileOpen(!mobileOpen)}>
            {mobileOpen ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
          </button>
        </div>
      </div>

      {/* Loyalty Mega Menu */}
      {loyaltyOpen && (
        <div ref={menuRef} className="hidden md:block absolute left-0 right-0 bg-card text-card-foreground shadow-2xl border-t-4 border-accent z-50 animate-accordion-down">
          <div className="max-w-7xl mx-auto px-8 py-8">
            <div className="grid grid-cols-4 gap-8">
              {/* Discover */}
              <div>
                <h3 className="font-display font-bold text-foreground text-sm mb-4 border-b-2 border-accent pb-2">Discover</h3>
                <ul className="space-y-3">
                  {loyaltySubmenu.discover.map((item) => (
                    <li key={item.label}>
                      <Link
                        to={item.href}
                        className="flex items-center gap-3 text-sm text-muted-foreground hover:text-primary transition-colors group"
                        onClick={() => setLoyaltyOpen(false)}
                      >
                        <item.icon className="h-4 w-4 text-accent group-hover:text-primary" />
                        {item.label}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
              {/* Earn */}
              <div>
                <h3 className="font-display font-bold text-foreground text-sm mb-4 border-b-2 border-accent pb-2">Earn</h3>
                <ul className="space-y-3">
                  {loyaltySubmenu.earn.map((item) => (
                    <li key={item.label}>
                      <Link
                        to={item.href}
                        className="flex items-center gap-3 text-sm text-muted-foreground hover:text-primary transition-colors group"
                        onClick={() => setLoyaltyOpen(false)}
                      >
                        <item.icon className="h-4 w-4 text-accent group-hover:text-primary" />
                        {item.label}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
              {/* Spend */}
              <div>
                <h3 className="font-display font-bold text-foreground text-sm mb-4 border-b-2 border-accent pb-2">Spend</h3>
                <ul className="space-y-3">
                  {loyaltySubmenu.spend.map((item) => (
                    <li key={item.label}>
                      <Link
                        to={item.href}
                        className="flex items-center gap-3 text-sm text-muted-foreground hover:text-primary transition-colors group"
                        onClick={() => setLoyaltyOpen(false)}
                      >
                        <item.icon className="h-4 w-4 text-accent group-hover:text-primary" />
                        {item.label}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
              {/* Sky Star Club */}
              <div>
                <h3 className="font-display font-bold text-foreground text-sm mb-4 border-b-2 border-accent pb-2">Sky Star Club</h3>
                <ul className="space-y-3">
                  {loyaltySubmenu.skystar.map((item) => (
                    <li key={item.label}>
                      <Link
                        to={item.href}
                        className="flex items-center gap-3 text-sm text-muted-foreground hover:text-primary transition-colors group"
                        onClick={() => setLoyaltyOpen(false)}
                      >
                        <item.icon className="h-4 w-4 text-accent group-hover:text-primary" />
                        {item.label}
                      </Link>
                    </li>
                  ))}
                </ul>
                <div className="mt-6 bg-primary rounded-lg p-4 text-primary-foreground">
                  <p className="text-xs font-semibold mb-2">Enjoy exclusive benefits</p>
                  <Link to="/join" onClick={() => setLoyaltyOpen(false)}>
                    <Button size="sm" className="bg-accent text-accent-foreground hover:bg-gold-light text-xs w-full">
                      Join Privilege Club
                    </Button>
                  </Link>
                  <Link to="/login" className="block text-center mt-2 text-xs text-primary-foreground/70 hover:text-accent" onClick={() => setLoyaltyOpen(false)}>
                    Log in →
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Mobile menu */}
      {mobileOpen && (
        <nav className="md:hidden bg-slate-100 border-t border-foreground/20 px-4 py-3 space-y-1">
          {navItems.map((item) => (
            <Link
              key={item.label}
              to={item.href}
              className="block px-3 py-2 text-sm font-medium text-foreground hover:bg-foreground/10 rounded"
              onClick={() => setMobileOpen(false)}
            >
              {item.label}
            </Link>
          ))}
          <div className="flex gap-2 mt-2">
            {isLoggedIn ? (
              <Button size="sm" className="bg-primary text-primary-foreground hover:bg-primary/90 w-full" onClick={() => { handleLogout(); setMobileOpen(false); }}>
                <LogOut className="h-4 w-4 mr-1" /> Logout
              </Button>
            ) : (
              <>
                <Link to="/login" className="flex-1" onClick={() => setMobileOpen(false)}>
                  <Button size="sm" className="border border-foreground/40 bg-transparent text-foreground hover:bg-foreground/10 w-full">
                    Login
                  </Button>
                </Link>
                <Link to="/join" className="flex-1" onClick={() => setMobileOpen(false)}>
                  <Button size="sm" className="bg-accent text-accent-foreground hover:bg-gold-light w-full">
                    Join Now
                  </Button>
                </Link>
              </>
            )}
          </div>
        </nav>
      )}
    </header>
  );
}
