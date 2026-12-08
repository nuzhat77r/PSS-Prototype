import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { HashRouter, Routes, Route } from "react-router-dom";
import { AuthProvider } from "@/contexts/AuthContext";
import LandingPage from "./pages/LandingPage";
import AboutPrivilegeClub from "./pages/AboutPrivilegeClub";
import FamilyProgramme from "./pages/FamilyProgramme";
import Dashboard from "./pages/Dashboard";
import Profile from "./pages/Profile";
import ClaimMiles from "./pages/ClaimMiles";
import MyFamily from "./pages/MyFamily";
import Login from "./pages/Login";
import JoinNow from "./pages/JoinNow";
import HowToEarn from "./pages/HowToEarn";
import HowToUse from "./pages/HowToUse";
import MilesValidity from "./pages/MilesValidity";
import Statements from "./pages/Statements";
import BookFlights from "./pages/BookFlights";
import MilesCalculator from "./pages/MilesCalculator";
import Bookings from "./pages/Bookings";
import RewardsVouchers from "./pages/RewardsVouchers";
import TierBenefits from "./pages/TierBenefits";
import SkyStarBenefits from "./pages/SkyStarBenefits";
import DigitalCard from "./pages/DigitalCard";
import TransferMiles from "./pages/TransferMiles";
import CashMiles from "./pages/CashMiles";
import Messages from "./pages/Messages";
import NotFound from "./pages/NotFound";
import AdminSwitch from "./components/AdminSwitch";
import { BookingProvider } from "./ibe/BookingContext";
import FlightSelect from "./ibe/pages/FlightSelect";
import Summary from "./ibe/pages/Summary";
import Passengers from "./ibe/pages/Passengers";
import Seats from "./ibe/pages/Seats";
import Extras from "./ibe/pages/Extras";
import Payment from "./ibe/pages/Payment";
import Confirmation from "./ibe/pages/Confirmation";
import Meals from "./ibe/pages/Meals";
const queryClient = new QueryClient();

const App = () => (
  <QueryClientProvider client={queryClient}>
    <TooltipProvider>
      <Toaster />
      <Sonner />
      <AuthProvider>
      <BookingProvider>
      <HashRouter>
        <Routes>
          <Route path="/" element={<LandingPage />} />
          <Route path="/about-privilege-club" element={<AboutPrivilegeClub />} />
          <Route path="/family-programme" element={<FamilyProgramme />} />
          <Route path="/login" element={<Login />} />
          <Route path="/join" element={<JoinNow />} />
          <Route path="/dashboard" element={<Dashboard />} />
          <Route path="/profile" element={<Profile />} />
          <Route path="/claim-miles" element={<ClaimMiles />} />
          <Route path="/my-family" element={<MyFamily />} />
          <Route path="/how-to-earn" element={<HowToEarn />} />
          <Route path="/how-to-use" element={<HowToUse />} />
          <Route path="/miles-validity" element={<MilesValidity />} />
          <Route path="/statements" element={<Statements />} />
          <Route path="/book-flights" element={<BookFlights />} />
          <Route path="/miles-calculator" element={<MilesCalculator />} />
          <Route path="/bookings" element={<Bookings />} />
          <Route path="/rewards-vouchers" element={<RewardsVouchers />} />
          <Route path="/tier-benefits" element={<TierBenefits />} />
          <Route path="/skystar-benefits" element={<SkyStarBenefits />} />
          <Route path="/digital-card" element={<DigitalCard />} />
          <Route path="/transfer-miles" element={<TransferMiles />} />
          <Route path="/cash-miles" element={<CashMiles />} />
          <Route path="/messages" element={<Messages />} />
          <Route path="/flights/select" element={<FlightSelect />} />
          <Route path="/flights/summary" element={<Summary />} />
          <Route path="/flights/passengers" element={<Passengers />} />
          <Route path="/flights/seats" element={<Seats />} />
          <Route path="/flights/extras" element={<Extras />} />
          <Route path="/flights/meals" element={<Meals />} />
          <Route path="/flights/payment" element={<Payment />} />
          <Route path="/flights/confirmation" element={<Confirmation />} />
          <Route path="*" element={<NotFound />} />
        </Routes>
      </HashRouter>
      <AdminSwitch />
      </BookingProvider>
      </AuthProvider>
    </TooltipProvider>
  </QueryClientProvider>
);

export default App;
