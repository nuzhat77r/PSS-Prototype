// Programme reference data shared by the original FFP pages (App.jsx) and the admin pages (admin/*).
// One copy only: edit here and every page sees the same tiers, awards and partners.

export const TIERS = ["Blue","Silver","Gold","Platinum","Titanium"];

export const TIER_COLORS = {
  Blue:     { bg:"#dbeafe", text:"#1d4ed8", border:"#3b82f6" },
  Silver:   { bg:"#f1f5f9", text:"#475569", border:"#94a3b8" },
  Gold:     { bg:"#fef9c3", text:"#854d0e", border:"#eab308" },
  Platinum: { bg:"#f0fdf4", text:"#166534", border:"#22c55e" },
  Titanium: { bg:"#faf5ff", text:"#6b21a8", border:"#a855f7" },
};

export const AWARDS_DATA = [
  { id:"AWD001", name:"Free Economy Ticket (Domestic)", miles:15000, category:"Flight",   status:"Active",   redemptions:2140, validDays:365, eligibleTiers:["Blue","Silver","Gold","Platinum","Titanium"] },
  { id:"AWD002", name:"Free Economy Ticket (Regional)", miles:25000, category:"Flight",   status:"Active",   redemptions:1240, validDays:365, eligibleTiers:["Silver","Gold","Platinum","Titanium"] },
  { id:"AWD003", name:"Business Class Upgrade",          miles:15000, category:"Upgrade",  status:"Active",   redemptions:890,  validDays:180, eligibleTiers:["Gold","Platinum","Titanium"] },
  { id:"AWD004", name:"Airport Lounge Access (1 day)",   miles:5000,  category:"Lounge",   status:"Active",   redemptions:3450, validDays:90,  eligibleTiers:["Silver","Gold","Platinum","Titanium"] },
  { id:"AWD005", name:"Partner Hotel Night",             miles:20000, category:"Hotel",    status:"Active",   redemptions:620,  validDays:365, eligibleTiers:["Gold","Platinum","Titanium"] },
  { id:"AWD006", name:"Car Rental Day",                  miles:8000,  category:"Car",      status:"Inactive", redemptions:210,  validDays:180, eligibleTiers:["Gold","Platinum","Titanium"] },
  { id:"AWD007", name:"Free Intercontinental Ticket",    miles:60000, category:"Flight",   status:"Active",   redemptions:180,  validDays:365, eligibleTiers:["Platinum","Titanium"] },
  { id:"AWD008", name:"Extra Baggage Allowance",         miles:3000,  category:"Baggage",  status:"Active",   redemptions:980,  validDays:90,  eligibleTiers:["Blue","Silver","Gold","Platinum","Titanium"] },
];

export const LEVELS_DATA = [
  { name:"Blue",     minMiles:0,      maxMiles:24999,  bonus:"0%",   lounge:false, priority:false, upgrades:0, extraBaggage:"0kg",  companions:0  },
  { name:"Silver",   minMiles:25000,  maxMiles:49999,  bonus:"25%",  lounge:false, priority:true,  upgrades:1, extraBaggage:"5kg",  companions:1  },
  { name:"Gold",     minMiles:50000,  maxMiles:99999,  bonus:"50%",  lounge:true,  priority:true,  upgrades:2, extraBaggage:"10kg", companions:2  },
  { name:"Platinum", minMiles:100000, maxMiles:199999, bonus:"75%",  lounge:true,  priority:true,  upgrades:4, extraBaggage:"15kg", companions:3  },
  { name:"Titanium", minMiles:200000, maxMiles:999999, bonus:"100%", lounge:true,  priority:true,  upgrades:8, extraBaggage:"20kg", companions:4  },
];

export const PARTNERS_DATA = [
  { id:"PRT001", name:"Sonali Bank",         type:"Banking",  country:"Bangladesh", earnRate:"1 mile / BDT 50",  redeemRate:"1000 miles = BDT 200", status:"Active",   since:"2018-01-01" },
  { id:"PRT002", name:"Pan Pacific Hotel",   type:"Hotel",    country:"Bangladesh", earnRate:"5 miles / USD 1",  redeemRate:"10000 miles = 1 night", status:"Active",   since:"2019-06-15" },
  { id:"PRT003", name:"Hertz Car Rental",    type:"Car",      country:"Global",     earnRate:"3 miles / USD 1",  redeemRate:"8000 miles = 1 day",    status:"Active",   since:"2020-03-01" },
  { id:"PRT004", name:"Dhaka Regency Hotel", type:"Hotel",    country:"Bangladesh", earnRate:"4 miles / USD 1",  redeemRate:"8000 miles = 1 night",  status:"Inactive", since:"2021-08-10" },
  { id:"PRT005", name:"Grameenphone",        type:"Telecom",  country:"Bangladesh", earnRate:"1 mile / BDT 100", redeemRate:"500 miles = BDT 50",    status:"Active",   since:"2022-02-28" },
];
