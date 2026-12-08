import { useEffect } from "react";
import { Award, CreditCard, Search as SearchIcon, Star, Ticket } from "lucide-react";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { DashboardHeader } from "@/components/DashboardHeader";
import { useAuth } from "@/contexts/AuthContext";
import QuickBook from "@/components/landing/QuickBook";
import { MemberSignIn, refreshMember, useMember } from "@/ibe/member";

const fmtMiles = (n: number) => `${Math.round(n).toLocaleString("en-US")} miles`;

/**
 * Book Flights for a signed-in SkyStar member: the home page's search panel, booking with miles by default. Searching
 * opens the same flight pages as the public site (flights, passengers, seats, add-ons, payment) in reward mode.
 */
export default function BookFlights() {
  const { user } = useAuth();
  const member = useMember()?.member;
  useEffect(() => { refreshMember(); }, []);

  return (
    <div className="min-h-screen flex flex-col bg-background">
      <Navbar />
      <DashboardHeader />
      <main className="ss-award flex-1 bg-[#F7F8F8] font-brand text-[#1F2933] pb-16">
        <div className="max-w-[1190px] mx-auto px-6 pt-8 space-y-6">

          {/* The member's miles, from the loyalty system */}
          {member ? (
            <div className="rounded-2xl bg-white border border-[#E5E7EB] px-7 py-5 flex flex-wrap items-center gap-6">
              <span className="h-12 w-12 rounded-full bg-ss-tint grid place-items-center"><Star className="h-6 w-6 text-ss-navy" strokeWidth={1.5} /></span>
              <div className="flex-1 min-w-[220px]">
                <p className="text-[20px]">Fly on your miles, {member.first}</p>
                <p className="text-[13px] text-[#6B7280]">Reward fares are paid in miles; taxes, fees and extras in cash.</p>
              </div>
              <div className="text-right border-l border-[#E5E7EB] pl-6">
                <p className="text-[12px] text-[#6B7280]">{member.number} · {member.tier}</p>
                <p className="text-[26px] font-semibold leading-tight text-ss-navy">{member.miles.toLocaleString("en-US")}</p>
                <p className="text-[12px] text-[#6B7280]">miles available</p>
              </div>
            </div>
          ) : (
            <MemberSignIn title="Connect your SkyStar account to book with miles"
              note={`${user ? `You're signed in as ${user.name}. ` : ""}Enter your SkyStar number and last name so we can use your miles balance (demo: FFP10009 / Quinn).`} />
          )}

          {/* The same search as the home page */}
          <QuickBook rewards name={member?.first ?? user?.name.split(" ")[0]} balance={member ? fmtMiles(member.miles) : undefined} />

          {/* How it works */}
          <div className="grid md:grid-cols-4 gap-4">
            {[
              { icon: SearchIcon, t: "Search", d: "Every flight shows its fare in miles, from the same seats on sale on the website." },
              { icon: Ticket, t: "Choose your fare", d: "Light, Essential or Flex: baggage, seats and changes as on a cash fare." },
              { icon: CreditCard, t: "Pay taxes in cash", d: "Taxes, fees, seats and extra bags are paid by card, bKash, Nagad or bank." },
              { icon: Award, t: "Miles redeemed", d: "Your miles are taken when you pay, and your e-ticket is issued at once." },
            ].map((x, i) => (
              <div key={x.t} className="bg-white rounded-xl border border-[#E5E7EB] p-5">
                <span className="flex items-center gap-3"><span className="h-10 w-10 rounded-full bg-ss-tint grid place-items-center"><x.icon className="h-5 w-5 text-ss-navy" strokeWidth={1.5} /></span><span className="text-[12px] font-semibold text-[#6B7280]">STEP {i + 1}</span></span>
                <p className="mt-3 text-[16px] font-semibold">{x.t}</p>
                <p className="mt-1 text-[13px] text-[#6B7280]">{x.d}</p>
              </div>
            ))}
          </div>
          <p className="text-[12px] text-[#6B7280]">Reward fares follow the cash fare's rules. Reward flights don't earn miles.</p>
        </div>
      </main>
      <Footer />
    </div>
  );
}
