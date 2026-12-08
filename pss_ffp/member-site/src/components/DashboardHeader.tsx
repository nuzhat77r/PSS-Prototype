import { Link, useLocation } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
const dashboardTabs = [
  { label: "Account Summary", href: "/dashboard" },
  { label: "Book Flights", href: "/book-flights" },
  { label: "Miles", href: "/how-to-earn" },
  { label: "Bookings", href: "/bookings" },
  { label: "My Family", href: "/my-family" },
  { label: "Rewards & Vouchers", href: "/rewards-vouchers" },
  { label: "Profile", href: "/profile" },
  { label: "Messages", href: "/messages" },
];

export function DashboardHeader() {
  const location = useLocation();
  const { isLoggedIn } = useAuth();

  if (!isLoggedIn) return null;

  return (
    <div className="bg-white text-foreground border-b border-slate-200">
      <div>
        <div className="max-w-7xl mx-auto px-4 overflow-x-auto">
          <div className="flex justify-center gap-2 py-2">
            {dashboardTabs.map((tab) => {
              const isActive = location.pathname === tab.href;
              return (
                <Link
                  key={tab.label}
                  to={tab.href}
                className={`px-5 py-2 text-xs font-medium transition-all whitespace-nowrap rounded ${
                    isActive
                      ? "bg-accent/10 text-gold-dark font-semibold border-b-2 border-accent"
                      : "hover:bg-slate-100 text-muted-foreground hover:text-foreground"
                  }`}
                >
                  {tab.label}
                </Link>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}

