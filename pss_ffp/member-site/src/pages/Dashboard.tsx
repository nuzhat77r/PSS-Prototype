import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { DashboardHeader } from "@/components/DashboardHeader";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { AlertTriangle, Plane } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Link } from "react-router-dom";

import { StatusSection } from "@/components/dashboard/StatusSection";
import { StarClubTab } from "@/components/dashboard/StarClubTab";
import { HighlightsSection } from "@/components/dashboard/HighlightsSection";
import { MilestoneTab } from "@/components/dashboard/MilestoneTab";

export default function Dashboard() {
  return (
    <div className="min-h-screen flex flex-col bg-background">
      <Navbar />
      <DashboardHeader />

      {/* 2FA Notice */}
      <div className="bg-accent/10 border-b border-accent/20">
        <div className="max-w-7xl mx-auto px-4 py-3 flex items-center gap-3">
          <AlertTriangle className="h-4 w-4 text-accent shrink-0" />
          <p className="text-xs text-foreground">
            Two-factor authentication (2FA) has been implemented to enhance security. Please ensure your mobile number and email are updated.{" "}
            <a href="#" className="text-sapphire-light font-medium">Learn more</a>
          </p>
        </div>
      </div>

      <main className="flex-1 max-w-7xl mx-auto px-4 py-8 w-full space-y-10">
        {/* Tab Switcher */}
        <Tabs defaultValue="overview">
          <TabsList className="bg-muted/60 p-1 h-auto gap-1 rounded-lg w-auto justify-start flex-wrap border border-border">
            <TabsTrigger
              value="overview"
              className="px-5 py-2 text-xs font-semibold rounded-md transition-all whitespace-nowrap text-muted-foreground hover:text-foreground data-[state=active]:bg-sapphire data-[state=active]:text-white data-[state=active]:shadow-sm data-[state=active]:shadow-sapphire/30"
            >
              My Sky Star Overview
            </TabsTrigger>
            <TabsTrigger
              value="star-club"
              className="px-5 py-2 text-xs font-semibold rounded-md transition-all whitespace-nowrap text-muted-foreground hover:text-foreground data-[state=active]:bg-sapphire data-[state=active]:text-white data-[state=active]:shadow-sm data-[state=active]:shadow-sapphire/30"
            >
              Star Club Overview
            </TabsTrigger>
            <TabsTrigger
              value="milestone"
              className="px-5 py-2 text-xs font-semibold rounded-md transition-all whitespace-nowrap text-muted-foreground hover:text-foreground data-[state=active]:bg-sapphire data-[state=active]:text-white data-[state=active]:shadow-sm data-[state=active]:shadow-sapphire/30"
            >
              Sky Star Milestone Rewards
            </TabsTrigger>
          </TabsList>

          <TabsContent value="overview" className="mt-8">
            <StatusSection />
          </TabsContent>

          <TabsContent value="star-club">
            <StarClubTab />
          </TabsContent>

          <TabsContent value="milestone">
            <MilestoneTab />
          </TabsContent>
        </Tabs>

        

        {/* Claim Missing Miles banner */}
        <div className="border border-border rounded-xl bg-card shadow-sm flex flex-col sm:flex-row items-center gap-4 px-6 py-5">
          <div className="flex-shrink-0 w-12 h-12 rounded-full bg-accent/10 flex items-center justify-center">
            <Plane className="h-5 w-5 text-accent" />
          </div>
          <div className="flex-1 text-center sm:text-left">
            <p className="text-sm font-semibold text-foreground">Claim missing Miles</p>
            <p className="text-xs text-muted-foreground mt-0.5">
              If your statement doesn't reflect Miles you've earned on US-Bangla flights or with any of our partners, submit a request to claim them.
            </p>
          </div>
          <Link to="/claim-miles" className="shrink-0">
            <Button size="sm" className="bg-primary text-primary-foreground hover:bg-primary/90 font-semibold text-xs px-5 rounded-full">
              Claim Miles
            </Button>
          </Link>
        </div>

        <HighlightsSection />
      </main>

      <Footer />
    </div>
  );
}
