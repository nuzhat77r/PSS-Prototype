import { useState } from "react";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { DashboardHeader } from "@/components/DashboardHeader";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Separator } from "@/components/ui/separator";
import {
  Mail, MailOpen, Search, Pencil, Trash2, Archive,
  ChevronLeft, Send, Paperclip, Star, StarOff, Bell, BellOff, X
} from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";

interface Message {
  id: number;
  from: string;
  fromInitials: string;
  subject: string;
  preview: string;
  body: string;
  date: string;
  read: boolean;
  starred: boolean;
  tag: "SkyStar" | "Booking" | "Promotion" | "Account";
}

const tagColors: Record<Message["tag"], string> = {
  SkyStar: "bg-primary/10 text-primary",
  Booking: "bg-sapphire/10 text-sapphire",
  Promotion: "bg-accent/20 text-gold-dark",
  Account: "bg-muted text-muted-foreground",
};

const initialMessages: Message[] = [
  {
    id: 1,
    from: "SkyStar Privilege Club",
    fromInitials: "SP",
    subject: "Your February 2026 Miles Statement",
    preview: "Your monthly miles statement is now available. You have earned 8,250 miles this month.",
    body: `Dear Ms Nuzhat Raisa,

Your SkyStar Privilege Club statement for February 2026 is now available.

Summary:
• Opening Balance: 43,750 Miles
• Miles Earned: 8,250 Miles (US-Bangla BS-211 DAC→DXB)
• Miles Redeemed: 0 Miles
• Closing Balance: 52,000 Miles

Your miles are valid until December 2026. To view your full statement, log in to your account and visit the Statements section.

Thank you for flying with US-Bangla Airlines.

Warm regards,
SkyStar Privilege Club Team`,
    date: "19 Feb 2026",
    read: false,
    starred: true,
    tag: "SkyStar",
  },
  {
    id: 2,
    from: "US-Bangla Airlines",
    fromInitials: "UA",
    subject: "Your Booking Confirmation — BS-211 DAC → DXB",
    preview: "Thank you for booking with US-Bangla Airlines. Your booking reference is USBQ4829.",
    body: `Dear Ms Nuzhat Raisa,

Thank you for choosing US-Bangla Airlines. Your booking is confirmed.

Booking Reference: USBQ4829
Flight: BS-211
Route: Dhaka (DAC) → Dubai (DXB)
Date: 19 February 2026
Departure: 02:10 | Arrival: 05:45
Class: Economy

Passenger: Ms Nuzhat Raisa
Seat: 24A

Please arrive at the airport at least 3 hours before departure. Check-in opens 24 hours before your flight at usbairlines.com.

Safe travels,
US-Bangla Airlines Customer Support`,
    date: "18 Feb 2026",
    read: false,
    starred: false,
    tag: "Booking",
  },
  {
    id: 3,
    from: "SkyStar Privilege Club",
    fromInitials: "SP",
    subject: "Exclusive Platinum Member Offer: Double Miles This Weekend",
    preview: "As a valued Platinum member, earn double SkyStar Miles on all flights booked this weekend.",
    body: `Dear Ms Nuzhat Raisa,

As a valued SkyStar Platinum member, we have an exclusive offer just for you.

🌟 Earn DOUBLE SkyStar Miles on all US-Bangla Airlines flights booked between 20–23 February 2026.

This offer is valid for:
• All Economy and Premium Economy fares
• International routes only
• Tickets booked online at usbairlines.com

Simply book your next flight through our website and miles will be credited automatically within 7 days of travel.

Book now to take advantage of this limited-time offer.

Best regards,
SkyStar Privilege Club Team`,
    date: "17 Feb 2026",
    read: true,
    starred: false,
    tag: "Promotion",
  },
  {
    id: 4,
    from: "SkyStar Privilege Club",
    fromInitials: "SP",
    subject: "My Family Account Successfully Created",
    preview: "Your My Family account 'Raisa Family' has been set up. Start inviting members today.",
    body: `Dear Ms Nuzhat Raisa,

Congratulations! Your My Family account has been successfully created.

Account Name: Raisa Family
Account Head: Ms Nuzhat Raisa
Members: 1 (You)

You can now start inviting up to 7 additional family members to pool SkyStar Miles together. Reach your reward goals faster — together.

Next steps:
1. Invite your spouse or family members via the My Family section
2. Set your Miles contribution percentage
3. Start pooling Miles on your next flight

Visit My Family in your account dashboard to get started.

Warm regards,
SkyStar Privilege Club Team`,
    date: "16 Feb 2026",
    read: true,
    starred: false,
    tag: "Account",
  },
  {
    id: 5,
    from: "US-Bangla Airlines",
    fromInitials: "UA",
    subject: "Check-in Now Open for BS-143 CGP → DAC",
    preview: "Online check-in is now open for your upcoming flight. Select your seat and download your boarding pass.",
    body: `Dear Ms Nuzhat Raisa,

Online check-in is now open for your upcoming flight.

Flight: BS-143
Route: Chittagong (CGP) → Dhaka (DAC)
Date: 15 February 2026
Departure: 08:30 | Arrival: 09:45

Please check in online to:
• Select or confirm your seat
• Download your boarding pass
• Save time at the airport

Check-in closes 1 hour before departure. Visit usbairlines.com or use our mobile app to complete check-in.

See you on board!
US-Bangla Airlines`,
    date: "14 Feb 2026",
    read: true,
    starred: true,
    tag: "Booking",
  },
  {
    id: 6,
    from: "SkyStar Privilege Club",
    fromInitials: "SP",
    subject: "Tier Review: You're Progressing Toward Titanium",
    preview: "You need just 18,000 more miles to reach SkyStar Titanium status. Keep flying to unlock elite benefits.",
    body: `Dear Ms Nuzhat Raisa,

Great news! You are making excellent progress toward SkyStar Titanium status.

Current Status: Platinum
Miles Required for Titanium: 70,000 Tier Miles
Your Current Tier Miles: 52,000
Remaining: 18,000 Miles

Titanium benefits include:
• Priority check-in and boarding worldwide
• 4 complimentary lounge visits per year
• 150% Miles bonus on all flights
• Dedicated Titanium concierge service

Your next tier review is on 31 December 2026. Keep flying with US-Bangla Airlines to reach Titanium before then.

Fly more, earn more.
SkyStar Privilege Club Team`,
    date: "10 Feb 2026",
    read: true,
    starred: false,
    tag: "SkyStar",
  },
];

export default function Messages() {
  const { user } = useAuth();
  const [messages, setMessages] = useState<Message[]>(initialMessages);
  const [selected, setSelected] = useState<Message | null>(null);
  const [search, setSearch] = useState("");
  const [composeOpen, setComposeOpen] = useState(false);
  const [composeTo, setComposeTo] = useState("");
  const [composeSubject, setComposeSubject] = useState("");
  const [composeBody, setComposeBody] = useState("");
  const [activeFilter, setActiveFilter] = useState<"all" | "unread" | "starred">("all");

  const unreadCount = messages.filter((m) => !m.read).length;

  const filtered = messages.filter((m) => {
    const matchSearch =
      m.subject.toLowerCase().includes(search.toLowerCase()) ||
      m.from.toLowerCase().includes(search.toLowerCase()) ||
      m.preview.toLowerCase().includes(search.toLowerCase());
    if (activeFilter === "unread") return !m.read && matchSearch;
    if (activeFilter === "starred") return m.starred && matchSearch;
    return matchSearch;
  });

  const openMessage = (msg: Message) => {
    setMessages((prev) => prev.map((m) => (m.id === msg.id ? { ...m, read: true } : m)));
    setSelected({ ...msg, read: true });
  };

  const toggleStar = (id: number, e?: React.MouseEvent) => {
    e?.stopPropagation();
    setMessages((prev) => prev.map((m) => (m.id === id ? { ...m, starred: !m.starred } : m)));
    if (selected?.id === id) setSelected((s) => s ? { ...s, starred: !s.starred } : s);
  };

  const deleteMessage = (id: number) => {
    setMessages((prev) => prev.filter((m) => m.id !== id));
    if (selected?.id === id) setSelected(null);
  };

  const handleSend = () => {
    setComposeOpen(false);
    setComposeTo("");
    setComposeSubject("");
    setComposeBody("");
  };

  return (
    <div className="min-h-screen flex flex-col bg-background">
      <Navbar />
      <DashboardHeader />

      {/* Page Header */}
      <div className="bg-muted/30 border-b border-border">
        <div className="max-w-7xl mx-auto px-4 py-5 flex items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-display font-bold text-foreground">Messages</h1>
            <p className="text-xs text-muted-foreground mt-0.5">
              {unreadCount > 0 ? `${unreadCount} unread message${unreadCount > 1 ? "s" : ""}` : "All messages read"}
            </p>
          </div>
          <Button
            onClick={() => setComposeOpen(true)}
            className="bg-accent text-accent-foreground hover:bg-accent/90 font-semibold flex items-center gap-2"
          >
            <Pencil className="h-4 w-4" />
            Compose
          </Button>
        </div>
      </div>

      <main className="flex-1 max-w-7xl mx-auto px-4 py-6 w-full">
        <div className="flex gap-5 h-full" style={{ minHeight: "600px" }}>

          {/* Left panel — inbox list */}
          <div className={`flex flex-col gap-3 ${selected ? "hidden md:flex md:w-80 shrink-0" : "w-full"}`}>

            {/* Search + filters */}
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Search messages..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="pl-9 text-sm"
              />
            </div>

            <div className="flex gap-2">
              {(["all", "unread", "starred"] as const).map((f) => (
                <button
                  key={f}
                  onClick={() => setActiveFilter(f)}
                  className={`text-xs px-3 py-1.5 rounded-full font-medium transition-colors capitalize ${
                    activeFilter === f
                      ? "bg-primary text-primary-foreground"
                      : "bg-muted text-muted-foreground hover:bg-muted/80"
                  }`}
                >
                  {f}
                  {f === "unread" && unreadCount > 0 && (
                    <span className="ml-1.5 bg-primary-foreground/20 text-primary-foreground rounded-full px-1.5 py-0.5 text-[10px]">
                      {unreadCount}
                    </span>
                  )}
                </button>
              ))}
            </div>

            {/* Message list */}
            <div className="flex flex-col gap-1">
              {filtered.length === 0 && (
                <div className="text-center py-12 text-muted-foreground text-sm">No messages found.</div>
              )}
              {filtered.map((msg) => (
                <button
                  key={msg.id}
                  onClick={() => openMessage(msg)}
                  className={`w-full text-left rounded-xl border px-4 py-3 transition-all hover:shadow-sm group ${
                    selected?.id === msg.id
                      ? "border-primary/40 bg-primary/5"
                      : msg.read
                      ? "border-border bg-card hover:bg-muted/40"
                      : "border-primary/20 bg-primary/[0.03] hover:bg-primary/5"
                  }`}
                >
                  <div className="flex items-start gap-3">
                    {/* Avatar */}
                    <div className="w-9 h-9 rounded-full bg-primary/15 flex items-center justify-center text-primary text-xs font-bold shrink-0 mt-0.5">
                      {msg.fromInitials}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-2 mb-0.5">
                        <span className={`text-sm truncate ${!msg.read ? "font-bold text-foreground" : "font-medium text-foreground"}`}>
                          {msg.from}
                        </span>
                        <span className="text-[11px] text-muted-foreground shrink-0">{msg.date.split(" ").slice(0, 2).join(" ")}</span>
                      </div>
                      <p className={`text-xs truncate mb-1 ${!msg.read ? "font-semibold text-foreground" : "text-muted-foreground"}`}>
                        {msg.subject}
                      </p>
                      <p className="text-[11px] text-muted-foreground truncate">{msg.preview}</p>
                      <div className="flex items-center justify-between mt-1.5">
                        <span className={`text-[10px] px-2 py-0.5 rounded-full font-medium ${tagColors[msg.tag]}`}>
                          {msg.tag}
                        </span>
                        <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                          <button
                            onClick={(e) => toggleStar(msg.id, e)}
                            className="p-1 hover:text-accent"
                          >
                            {msg.starred
                              ? <Star className="h-3 w-3 text-accent fill-accent" />
                              : <StarOff className="h-3 w-3 text-muted-foreground" />
                            }
                          </button>
                        </div>
                      </div>
                    </div>
                    {!msg.read && (
                      <div className="w-2 h-2 rounded-full bg-primary shrink-0 mt-2" />
                    )}
                  </div>
                </button>
              ))}
            </div>
          </div>

          {/* Right panel — message thread */}
          {selected ? (
            <Card className="flex-1 border-border/50 flex flex-col overflow-hidden">
              {/* Thread header */}
              <div className="flex items-center justify-between gap-4 px-6 py-4 border-b border-border">
                <div className="flex items-center gap-3">
                  <button
                    onClick={() => setSelected(null)}
                    className="md:hidden p-1.5 rounded-lg hover:bg-muted"
                  >
                    <ChevronLeft className="h-5 w-5" />
                  </button>
                  <div>
                    <h2 className="font-bold text-foreground text-base leading-tight">{selected.subject}</h2>
                    <p className="text-xs text-muted-foreground">
                      From <strong className="text-foreground">{selected.from}</strong> · {selected.date}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <span className={`text-[11px] px-2 py-1 rounded-full font-medium ${tagColors[selected.tag]}`}>
                    {selected.tag}
                  </span>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-8 w-8"
                    onClick={() => toggleStar(selected.id)}
                  >
                    {selected.starred
                      ? <Star className="h-4 w-4 text-accent fill-accent" />
                      : <StarOff className="h-4 w-4 text-muted-foreground" />
                    }
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-8 w-8 hover:text-destructive"
                    onClick={() => deleteMessage(selected.id)}
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              </div>

              {/* Thread body */}
              <CardContent className="flex-1 overflow-y-auto p-6">
                {/* Sender row */}
                <div className="flex items-start gap-4 mb-6">
                  <div className="w-11 h-11 rounded-full bg-primary/15 flex items-center justify-center text-primary text-sm font-bold shrink-0">
                    {selected.fromInitials}
                  </div>
                  <div className="flex-1 bg-muted/40 rounded-xl p-4">
                    <p className="text-sm text-foreground leading-relaxed whitespace-pre-line">{selected.body}</p>
                  </div>
                </div>

                <Separator className="my-4" />

                {/* Reply section */}
                <div>
                  <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-3">Reply</p>
                  <div className="flex items-start gap-3">
                    <div className="w-9 h-9 rounded-full bg-accent flex items-center justify-center text-accent-foreground text-xs font-bold shrink-0">
                      {user?.name?.split(" ").map((n) => n[0]).join("") || "NR"}
                    </div>
                    <div className="flex-1 border border-border rounded-xl overflow-hidden focus-within:border-primary/50 transition-colors">
                      <Textarea
                        placeholder="Write your reply..."
                        className="border-0 resize-none focus-visible:ring-0 text-sm min-h-[100px]"
                      />
                      <div className="flex items-center justify-between px-3 py-2 border-t border-border bg-muted/30">
                        <button className="text-muted-foreground hover:text-foreground transition-colors">
                          <Paperclip className="h-4 w-4" />
                        </button>
                        <Button size="sm" className="bg-accent text-accent-foreground hover:bg-accent/90 flex items-center gap-2 text-xs font-semibold">
                          <Send className="h-3.5 w-3.5" />
                          Send Reply
                        </Button>
                      </div>
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>
          ) : (
            <div className="flex-1 hidden md:flex items-center justify-center">
              <div className="text-center">
                <div className="w-20 h-20 rounded-full bg-muted flex items-center justify-center mx-auto mb-4">
                  <Mail className="h-9 w-9 text-muted-foreground" />
                </div>
                <h3 className="font-semibold text-foreground mb-1">Select a message</h3>
                <p className="text-sm text-muted-foreground">Choose a message from the inbox to read it here.</p>
              </div>
            </div>
          )}
        </div>
      </main>

      <Footer />

      {/* Compose Dialog */}
      <Dialog open={composeOpen} onOpenChange={setComposeOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 font-bold text-foreground">
              <Pencil className="h-4 w-4" />
              New Message
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-3 mt-2">
            <div>
              <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-1 block">To</label>
              <Input
                placeholder="Recipient"
                value={composeTo}
                onChange={(e) => setComposeTo(e.target.value)}
                className="text-sm"
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-1 block">Subject</label>
              <Input
                placeholder="Subject"
                value={composeSubject}
                onChange={(e) => setComposeSubject(e.target.value)}
                className="text-sm"
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-1 block">Message</label>
              <Textarea
                placeholder="Write your message..."
                value={composeBody}
                onChange={(e) => setComposeBody(e.target.value)}
                className="text-sm min-h-[160px] resize-none"
              />
            </div>
            <div className="flex items-center justify-between pt-2">
              <button className="text-muted-foreground hover:text-foreground transition-colors">
                <Paperclip className="h-5 w-5" />
              </button>
              <div className="flex gap-2">
                <Button variant="outline" onClick={() => setComposeOpen(false)}>Cancel</Button>
                <Button
                  className="bg-accent text-accent-foreground hover:bg-accent/90 font-semibold flex items-center gap-2"
                  disabled={!composeTo || !composeSubject || !composeBody}
                  onClick={handleSend}
                >
                  <Send className="h-4 w-4" />
                  Send
                </Button>
              </div>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
