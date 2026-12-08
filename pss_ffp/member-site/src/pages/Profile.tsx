import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { DashboardHeader } from "@/components/DashboardHeader";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { useState } from "react";
import { useToast } from "@/hooks/use-toast";
import { ShieldCheck, Plus, Trash2 } from "lucide-react";

type DocType = "passport" | "nid";
interface TravelDoc {
  id: number;
  type: DocType;
  number: string;
  country: string;
  expiry: string;
}

export default function Profile() {
  const [loading, setLoading] = useState(false);
  const { toast } = useToast();
  const [docs, setDocs] = useState<TravelDoc[]>([
    { id: 1, type: "passport", number: "AB1234567", country: "bd", expiry: "2030-05-15" },
    { id: 2, type: "nid",      number: "1998412345678", country: "bd", expiry: "" },
  ]);

  const addDoc = () =>
    setDocs((d) => [...d, { id: Date.now(), type: "passport", number: "", country: "bd", expiry: "" }]);

  const removeDoc = (id: number) => setDocs((d) => d.filter((doc) => doc.id !== id));

  const updateDoc = (id: number, field: keyof TravelDoc, value: string) =>
    setDocs((d) => d.map((doc) => (doc.id === id ? { ...doc, [field]: value } : doc)));

  const handleUpdate = () => {
    setLoading(true);
    setTimeout(() => {
      setLoading(false);
      toast({ title: "Profile updated ✓", description: "Your profile information has been saved successfully." });
    }, 1000);
  };

  return (
    <div className="min-h-screen flex flex-col bg-background">
      <Navbar />
      <DashboardHeader />

      <main className="flex-1 max-w-5xl mx-auto px-4 py-8 w-full">
        <h1 className="text-2xl font-display font-bold text-accent mb-2">Update Profile</h1>
        <div className="bg-accent/10 border border-accent/20 rounded-lg p-3 mb-8">
          <p className="text-xs text-accent text-center">Please fill all the mandatory fields to access the SkyStar services</p>
        </div>

        {/* Personal Information */}
        <Card className="border-border/50 mb-6">
          <CardContent className="p-6">
            <h2 className="text-lg font-display font-bold text-accent mb-4">Personal Information</h2>
            <div className="grid md:grid-cols-3 gap-4 mb-4">
              <div>
                <Label className="text-xs text-muted-foreground">Display Name*</Label>
                <Input defaultValue="Ms Nuzhat Raisa" className="mt-1" />
              </div>
              <div className="flex gap-2">
                <div className="w-20">
                  <Label className="text-xs text-muted-foreground">Title</Label>
                  <Select defaultValue="ms">
                    <SelectTrigger className="mt-1"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="ms">Ms</SelectItem>
                      <SelectItem value="mr">Mr</SelectItem>
                      <SelectItem value="mrs">Mrs</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="flex-1">
                  <Label className="text-xs text-muted-foreground">First Name*</Label>
                  <Input defaultValue="Nuzhat" className="mt-1" />
                </div>
              </div>
              <div>
                <Label className="text-xs text-muted-foreground">Last Name*</Label>
                <Input defaultValue="Raisa" className="mt-1" />
              </div>
            </div>
            <div className="grid md:grid-cols-3 gap-4 mb-4">
              <div>
                <Label className="text-xs text-muted-foreground">Suffix</Label>
                <Input placeholder="Enter Suffix" className="mt-1" />
              </div>
              <div>
                <Label className="text-xs text-muted-foreground">Nationality*</Label>
                <Select defaultValue="bd">
                  <SelectTrigger className="mt-1"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="bd">BANGLADESH</SelectItem>
                    <SelectItem value="in">INDIA</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label className="text-xs text-muted-foreground">Country Of Residence*</Label>
                <Select defaultValue="bd">
                  <SelectTrigger className="mt-1"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="bd">BANGLADESH</SelectItem>
                    <SelectItem value="in">INDIA</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="grid md:grid-cols-3 gap-4 mb-4">
              <div>
                <Label className="text-xs text-muted-foreground">Preferred Language*</Label>
                <Select defaultValue="en">
                  <SelectTrigger className="mt-1"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="en">English</SelectItem>
                    <SelectItem value="bn">Bangla</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label className="text-xs text-muted-foreground">Date of Birth*</Label>
                <Input defaultValue="10/Aug/1999" className="mt-1" />
              </div>
              <div>
                <Label className="text-xs text-muted-foreground">Gender*</Label>
                <Select defaultValue="female">
                  <SelectTrigger className="mt-1"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="female">Female</SelectItem>
                    <SelectItem value="male">Male</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="grid md:grid-cols-2 gap-4">
              <div>
                <Label className="text-xs text-muted-foreground">Email*</Label>
                <Input defaultValue="nuzhat.analyst@gmail.com" className="mt-1" />
              </div>
              <div className="flex gap-2">
                <div className="w-40">
                  <Label className="text-xs text-muted-foreground">Mobile Number*</Label>
                  <Input defaultValue="BANGLADESH (+880)" className="mt-1" readOnly />
                </div>
                <div className="flex-1">
                  <Label className="text-xs text-muted-foreground">&nbsp;</Label>
                  <Input defaultValue="01745826772" className="mt-1" />
                </div>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Contact Information */}
        <Card className="border-border/50 mb-6">
          <CardContent className="p-6">
            <h2 className="text-lg font-display font-bold text-accent mb-4">Contact Information</h2>
            <div className="grid md:grid-cols-3 gap-4 mb-4">
              <div>
                <Label className="text-xs text-muted-foreground">Address Line 1*</Label>
                <Input defaultValue="77, Bandhara Diplomatic Zone" className="mt-1" />
              </div>
              <div>
                <Label className="text-xs text-muted-foreground">Address Line 2</Label>
                <Input placeholder="Enter Line 2" className="mt-1" />
              </div>
              <div>
                <Label className="text-xs text-muted-foreground">Country*</Label>
                <Select defaultValue="bd">
                  <SelectTrigger className="mt-1"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="bd">BANGLADESH</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="grid md:grid-cols-3 gap-4">
              <div>
                <Label className="text-xs text-muted-foreground">Zip</Label>
                <Input defaultValue="1212" className="mt-1" />
              </div>
              <div className="flex gap-2">
                <div className="w-40">
                  <Label className="text-xs text-muted-foreground">Home Phone</Label>
                  <Input defaultValue="BANGLADESH (+880)" className="mt-1" readOnly />
                </div>
                <div className="flex-1">
                  <Label className="text-xs text-muted-foreground">&nbsp;</Label>
                  <Input defaultValue="01745826777" className="mt-1" />
                </div>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Business Information */}
        <Card className="border-border/50 mb-6">
          <CardContent className="p-6">
            <h2 className="text-lg font-display font-bold text-accent mb-4">Business Information</h2>
            <div className="grid md:grid-cols-3 gap-4 mb-4">
              <div>
                <Label className="text-xs text-muted-foreground">Company Name</Label>
                <Input placeholder="Enter Company Name" className="mt-1" />
              </div>
              <div>
                <Label className="text-xs text-muted-foreground">Job Title/role</Label>
                <Input placeholder="Enter Job Title/role" className="mt-1" />
              </div>
              <div>
                <Label className="text-xs text-muted-foreground">Address Line 1</Label>
                <Input placeholder="Enter Line 1" className="mt-1" />
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Travel Documents */}
        <Card className="border-border/50 mb-6">
          <CardContent className="p-6">
            <div className="flex items-center justify-between mb-5">
              <div className="flex items-center gap-2">
                <ShieldCheck className="h-5 w-5 text-accent" />
                <h2 className="text-lg font-display font-bold text-accent">Travel Documents</h2>
              </div>
              <Button
                variant="outline"
                size="sm"
                onClick={addDoc}
                className="text-xs flex items-center gap-1.5 border-border hover:border-primary hover:text-primary rounded-full px-4"
              >
                <Plus className="h-3.5 w-3.5" /> Add Document
              </Button>
            </div>

            {docs.length === 0 && (
              <p className="text-sm text-muted-foreground text-center py-6">No travel documents added yet.</p>
            )}

            <div className="space-y-4">
              {docs.map((doc, idx) => (
                <div key={doc.id} className="border border-border rounded-xl p-4 bg-muted/20 relative">
                  {/* Header row */}
                  <div className="flex items-center justify-between mb-4">
                    <div className="flex items-center gap-2">
                      <Badge variant="outline" className="text-[10px] font-bold uppercase tracking-wide px-2 py-0.5 border-accent/40 text-accent bg-accent/5">
                        Document {idx + 1}
                      </Badge>
                    </div>
                    <button
                      onClick={() => removeDoc(doc.id)}
                      className="text-muted-foreground hover:text-destructive transition-colors"
                      aria-label="Remove document"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>

                  <div className="grid md:grid-cols-4 gap-4">
                    {/* Document type */}
                    <div>
                      <Label className="text-xs text-muted-foreground">Document Type*</Label>
                      <Select
                        value={doc.type}
                        onValueChange={(v) => updateDoc(doc.id, "type", v)}
                      >
                        <SelectTrigger className="mt-1">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="passport">Passport</SelectItem>
                          <SelectItem value="nid">National ID (NID)</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>

                    {/* Document number */}
                    <div>
                      <Label className="text-xs text-muted-foreground">
                        {doc.type === "nid" ? "NID Number*" : "Passport Number*"}
                      </Label>
                      <Input
                        className="mt-1"
                        value={doc.number}
                        onChange={(e) => updateDoc(doc.id, "number", e.target.value)}
                        placeholder={doc.type === "nid" ? "Enter NID number" : "e.g. AB1234567"}
                        maxLength={doc.type === "nid" ? 17 : 20}
                      />
                    </div>

                    {/* Issuing country */}
                    <div>
                      <Label className="text-xs text-muted-foreground">Issuing Country*</Label>
                      <Select
                        value={doc.country}
                        onValueChange={(v) => updateDoc(doc.id, "country", v)}
                      >
                        <SelectTrigger className="mt-1">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="bd">Bangladesh</SelectItem>
                          <SelectItem value="in">India</SelectItem>
                          <SelectItem value="us">United States</SelectItem>
                          <SelectItem value="gb">United Kingdom</SelectItem>
                          <SelectItem value="ae">UAE</SelectItem>
                          <SelectItem value="sg">Singapore</SelectItem>
                          <SelectItem value="my">Malaysia</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>

                    {/* Expiry date (passport only) */}
                    <div>
                      <Label className="text-xs text-muted-foreground">
                        {doc.type === "nid" ? "Issue Date" : "Expiry Date*"}
                      </Label>
                      <Input
                        type="date"
                        className="mt-1"
                        value={doc.expiry}
                        onChange={(e) => updateDoc(doc.id, "expiry", e.target.value)}
                      />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>


        <Card className="border-border/50 mb-8">
          <CardContent className="p-6">
            <h2 className="text-lg font-display font-bold text-accent mb-4">Preferred Communication</h2>
            <div className="grid md:grid-cols-2 gap-4">
              <div>
                <Label className="text-xs text-muted-foreground">Preferred Address</Label>
                <Select defaultValue="home">
                  <SelectTrigger className="mt-1"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="home">Home</SelectItem>
                    <SelectItem value="office">Office</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label className="text-xs text-muted-foreground">Preferred Phone Number</Label>
                <Select defaultValue="mobile">
                  <SelectTrigger className="mt-1"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="mobile">Mobile</SelectItem>
                    <SelectItem value="home">Home</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
          </CardContent>
        </Card>

        <div className="flex justify-end gap-3 mb-10">
          <Button variant="outline" onClick={() => toast({ title: "Cancelled", description: "No changes were made." })}>Cancel</Button>
          <Button disabled={loading} onClick={handleUpdate} className="bg-accent text-accent-foreground hover:bg-gold-light">
            {loading ? "Saving..." : "Update"}
          </Button>
        </div>
      </main>

      <Footer />
    </div>
  );
}
