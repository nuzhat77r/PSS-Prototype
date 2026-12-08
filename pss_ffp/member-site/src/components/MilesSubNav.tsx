import { Link, useLocation } from "react-router-dom";

const milesLinks = [
  { label: "How To Earn", href: "/how-to-earn" },
  { label: "How To Use", href: "/how-to-use" },
  { label: "Transfer Miles", href: "/transfer-miles" },
  { label: "Statements", href: "/statements" },
  { label: "Miles Validity", href: "/miles-validity" },
  { label: "Claim Missing Miles", href: "/claim-miles" },
  { label: "Miles Calculator", href: "/miles-calculator" },
];

export function MilesSubNav() {
  const location = useLocation();

  return (
    <div className="border-b border-border bg-background">
      <div className="max-w-7xl mx-auto px-4 overflow-x-auto">
        <div className="flex gap-0 min-w-max">
          {milesLinks.map((link) => {
            const isActive = location.pathname === link.href;
            return (
              <Link
                key={link.label}
                to={link.href}
                className={`px-4 py-3 text-xs font-medium transition-colors whitespace-nowrap border-b-2 ${
                  isActive
                    ? "border-accent text-accent font-semibold"
                    : "border-transparent text-muted-foreground hover:text-foreground hover:border-border"
                }`}
              >
                {link.label}
              </Link>
            );
          })}
        </div>
      </div>
    </div>
  );
}
