// SSR catalogue and groups from Ancillary & SSR Groups/SSR_Management.html.
// Fixed: UMNIR -> UMNR (the real AIRIMP unaccompanied-minor code) and two description typos.
// The prototype's static "usage" counters are dropped: nothing ever updated them.
export const SSR_CATALOG: { code: string; description: string }[] = [
  {"code":"OTHS","description":"Requires action or provides reservations related information"},
  {"code":"MAAS","description":"Meet and Assist"},
  {"code":"WCHR","description":"Passenger requires wheelchair for distance to/from a destination"},
  {"code":"SEMN","description":"Ship's crew - Seamen"},
  {"code":"XBAG","description":"Excess baggage"},
  {"code":"UMNR","description":"Unaccompanied minor"},
  {"code":"CHLD","description":"Child"},
  {"code":"INFT","description":"Infant"},
  {"code":"SMSB","description":"Smoking Bulkhead Seat"},
  {"code":"TKNE","description":"Ticket Number for Electronic Tickets"},
  {"code":"ADTK","description":"Advise if ticketed"},
  {"code":"TKNX","description":"AIRIMP back-up code for EDIFACT cancel electronic messages"},
  {"code":"AOXY","description":"Airline Supplied Oxygen"},
  {"code":"PETC","description":"Animal in Cabin"},
  {"code":"AVIH","description":"Animal In Hold"},
  {"code":"AVML","description":"Asian Vegetarian Meal"},
  {"code":"TKNC","description":"Automatically generated paper TCNs"},
  {"code":"BSCT","description":"Bassinet / Carrycot / Baby Basket"},
  {"code":"SLPR","description":"Berth/Bed in the cabin (but excludes stretcher)"},
  {"code":"BIKE","description":"Bicycle"},
  {"code":"BLML","description":"Bland/Soft Meal"},
  {"code":"BULK","description":"Bulky Baggage"},
  {"code":"CHML","description":"Child Meal"},
  {"code":"CLID","description":"Client identification"},
  {"code":"CVIP","description":"Corporate VIP"},
  {"code":"COUR","description":"Courier"},
  {"code":"CRUZ","description":"Cruise Passenger"},
  {"code":"DEAF","description":"Deaf passenger (accompanied by hearing dog)"},
  {"code":"DEPA","description":"Deportee - accompanied by an escort"},
  {"code":"DEPU","description":"Deportee - unaccompanied"},
  {"code":"DBML","description":"Diabetic meal"},
  {"code":"DPNA","description":"Disabled passenger with intellectual or developmental disability"},
  {"code":"EXST","description":"Extra Seat"},
  {"code":"CBBG","description":"Extra seat for cabin baggage"},
  {"code":"FRAV","description":"First Available"},
  {"code":"FOID","description":"Form of Identification"},
  {"code":"FRAG","description":"Fragile Baggage"},
  {"code":"FQTR","description":"Frequent traveller award redemption journey"},
  {"code":"FQTV","description":"Frequent traveller mileage program information"},
  {"code":"FQTU","description":"Frequent traveller requesting redemption for upgrade"},
  {"code":"FQTS","description":"Frequent traveller service benefit information"},
  {"code":"FPML","description":"Fruit platter"},
  {"code":"GFML","description":"Gluten free Meal"},
  {"code":"GRPF","description":"Group Fare data"},
  {"code":"GPST","description":"Group Seat Request"},
  {"code":"GRPK","description":"Group space passive notification"},
  {"code":"HNML","description":"Hindu Meal"},
  {"code":"BBML","description":"Infant/Baby Food"},
  {"code":"KSML","description":"Kosher Meal"},
  {"code":"LCML","description":"Low calories meal"},
  {"code":"LFML","description":"Low cholesterol, low fat Meal"},
  {"code":"LSML","description":"Low sodium Meal, no salt added Meal"},
  {"code":"TKNM","description":"Manually entered ticket number(s) to report handwritten"},
  {"code":"MEDA","description":"Medical Case"},
  {"code":"MEQT","description":"Medical Equipment"},
  {"code":"UNZZ","description":"Minor over 12 years travelling alone"},
  {"code":"MOML","description":"Muslim Meal"},
  {"code":"NAME","description":"Name change caused segments status change"},
  {"code":"NOML","description":"No meal"},
  {"code":"NSSA","description":"No Smoking Aisle Seat"},
  {"code":"NSSB","description":"No Smoking Bulkhead Seat"},
  {"code":"NSSR","description":"No Smoking Rear-Facing Seat"},
  {"code":"NSST","description":"No Smoking Seat"},
  {"code":"NSSW","description":"No Smoking Window Seat"},
  {"code":"NLML","description":"Non lactose meal"},
  {"code":"TKNR","description":"Notification that an electronically ticketed reservation"},
  {"code":"WCOB","description":"On-board wheelchair - provided by airline (by bilateral agreement)"},
]

export const SSR_GROUP_SEED: { name: string; description: string; codes: string[] }[] = [
  {
    "name": "food",
    "description": "Food related services",
    "codes": [
      "BBML",
      "AVML",
      "HNML",
      "KSML",
      "MOML"
    ]
  },
  {
    "name": "general",
    "description": "General services",
    "codes": [
      "CHLD",
      "INFT",
      "UMNR",
      "WCHR"
    ]
  },
  {
    "name": "special",
    "description": "Special handling",
    "codes": [
      "MAAS",
      "WCHR",
      "DEAF",
      "DPNA"
    ]
  },
  {
    "name": "minors",
    "description": "Minor services",
    "codes": [
      "UMNR",
      "CHLD",
      "INFT",
      "UNZZ"
    ]
  },
  {
    "name": "meals",
    "description": "Special meal requests",
    "codes": [
      "AVML",
      "BLML",
      "CHML",
      "DBML",
      "GFML",
      "FPML"
    ]
  },
  {
    "name": "medical",
    "description": "Medical assistance",
    "codes": [
      "MEDA",
      "MEQT",
      "AOXY",
      "DEAF",
      "DPNA"
    ]
  },
  {
    "name": "baggage",
    "description": "Baggage handling",
    "codes": [
      "XBAG",
      "BULK",
      "FRAG",
      "CBBG",
      "BIKE"
    ]
  },
  {
    "name": "wheelchair",
    "description": "Mobility assistance",
    "codes": [
      "WCHR",
      "WCOB",
      "MAAS"
    ]
  },
  {
    "name": "dietary",
    "description": "Dietary restrictions",
    "codes": [
      "DBML",
      "GFML",
      "LCML",
      "LFML",
      "LSML",
      "NLML"
    ]
  },
  {
    "name": "frequent flyer",
    "description": "Loyalty program services",
    "codes": [
      "FQTV",
      "FQTR",
      "FQTU",
      "FQTS"
    ]
  },
  {
    "name": "seating",
    "description": "Seat preferences",
    "codes": [
      "NSSA",
      "NSSB",
      "NSST",
      "NSSW",
      "EXST",
      "SMSB"
    ]
  },
  {
    "name": "infants",
    "description": "Infant care",
    "codes": [
      "INFT",
      "BBML",
      "BSCT"
    ]
  },
  {
    "name": "deportees",
    "description": "Deportee handling",
    "codes": [
      "DEPA",
      "DEPU"
    ]
  },
  {
    "name": "animals",
    "description": "Animal transport",
    "codes": [
      "PETC",
      "AVIH"
    ]
  },
  {
    "name": "ticketing",
    "description": "Ticketing & documentation",
    "codes": [
      "TKNE",
      "TKNM",
      "TKNR",
      "TKNC",
      "ADTK"
    ]
  },
  {
    "name": "corporate",
    "description": "Corporate & courier services",
    "codes": [
      "CVIP",
      "CLID",
      "COUR",
      "CRUZ"
    ]
  }
]
