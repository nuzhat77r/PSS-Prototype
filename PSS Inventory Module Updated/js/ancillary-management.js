// ═══════════════════════════════════════════
//  DATA
// ═══════════════════════════════════════════
const CAT_META = {
  seat:      { label:'Seat Selection',        icon:'fa-chair',             eyebrow:'Seating Options',       sub:'Preferred seats with extra comfort and legroom' },
  baggage:   { label:'Additional Prepaid Baggage', icon:'fa-suitcase-rolling',  eyebrow:'Baggage Services',      sub:'Extra weight allowances per passenger, per route' },
  food:      { label:'In-Flight Food',        icon:'fa-utensils',          eyebrow:'Catering Services',     sub:'Pre-order meals and beverages for your journey' },
  gift:      { label:'Gifts & Retail',        icon:'fa-gift',              eyebrow:'Sky Retail',            sub:'Curated gifts, duty-free and in-flight retail' },
  priority:  { label:'Priority Services',     icon:'fa-crown',             eyebrow:'Priority & Fast-Track', sub:'Skip queues at check-in, boarding & immigration' },
};

const FOOD_SUBCATS = [
  { code:'ALL',  label:'All Meals',        icon:'fa-bowl-food' },
  { code:'STD',  label:'Standard Meal',    icon:'fa-utensils' },
  { code:'SPML', label:'Special Meal',     icon:'fa-star' },
  { code:'VGML', label:'Vegetarian',       icon:'fa-leaf' },
  { code:'NVML', label:'Non-Vegetarian',   icon:'fa-drumstick-bite' },
  { code:'CHML', label:'Child Meal',       icon:'fa-baby' },
  { code:'INML', label:'Infant Meal',      icon:'fa-baby-carriage' },
  { code:'MDML', label:'Medical Meal',     icon:'fa-heart-pulse' },
  { code:'RLML', label:'Religious Meal',   icon:'fa-mosque' },
  { code:'DTML', label:'Diet Meal',        icon:'fa-apple-whole' },
];

const GIFT_SUBCATS = [
  { code:'ALL',      label:'All Gifts',            icon:'fa-gift' },
  { code:'DUTYFREE', label:'Duty-Free',             icon:'fa-tag' },
  { code:'CONFECT',  label:'Chocolates & Sweets',   icon:'fa-cookie-bite' },
  { code:'PERFUME',  label:'Perfumes',              icon:'fa-spray-can-sparkles' },
  { code:'FLOWERS',  label:'Flowers',               icon:'fa-seedling' },
  { code:'CELEBRATE',label:'Celebrations',          icon:'fa-cake-candles' },
  { code:'SOUVENIR', label:'Souvenirs',              icon:'fa-plane' },
  { code:'BOOKENT',  label:'Books & Entertainment', icon:'fa-book-open' },
  { code:'WELLNESS', label:'Wellness & Comfort',    icon:'fa-spa' },
];

// ── TAG OPTIONS ───────────────────────────────────────────────────────────────
const TAG_OPTIONS = {
  'General': ['Popular','Best Value','New','Seasonal','Exclusive','Bundle','Featured'],
  'Passenger Type': ['Economy','Business','First Class','Children','Infant','Family'],
  'Route': ['Domestic','International','All Routes','Short Haul','Long Haul'],
  'Meal Type': ['Hot Meal','Cold Meal','Snack','Breakfast','Beverage'],
  'Diet / Allergen': ['Halal','Kosher','Vegetarian','Vegan','Gluten-Free','Dairy-Free','Low Sodium','Low Fat','Low Sugar','High Protein'],
  'Meal Code': ['STD','SPML','VGML','NVML','CHML','INML','MDML','RLML','DTML'],
  'Baggage': ['Economy','International','5kg','10kg','20kg','25kg'],
  'Comfort': ['Legroom','Window','Quiet','Aisle','Sleep','Wellness'],
  'Service': ['Wi-Fi','Priority','Fast Track','Boarding','Check-in','Immigration'],
  'Retail': ['Duty-Free','Luxury','Branded','Gift','Artisan','Souvenir'],
};

let data = [
  // ── BAGGAGE ────────────────────────────────────────────────────────────────
  { id:1,  cat:'baggage', name:'5 kg Additional Baggage',  code:'XBAG05', status:'active',  featured:false, tags:['Economy','Domestic'],
    desc:'Add an extra 5 kg to your checked baggage allowance. Ideal for short domestic trips.',
    specs:[{i:'fa-weight-hanging',v:'5 kg'},{i:'fa-plane',v:'Domestic'}],
    image:'https://images.unsplash.com/photo-1553062407-98eeb64c6a62?w=600&q=80' },
  { id:2,  cat:'baggage', name:'10 kg Additional Baggage', code:'XBAG10', status:'active',  featured:false, tags:['Economy'],
    desc:'Add an extra 10 kg to your checked baggage allowance. Suitable for weekend travelers.',
    specs:[{i:'fa-weight-hanging',v:'10 kg'},{i:'fa-plane',v:'All Routes'}],
    image:'https://images.unsplash.com/photo-1565026057447-bc90a3dceb87?w=600&q=80' },
  { id:5,  cat:'baggage', name:'15 kg Additional Baggage', code:'XBAG15', status:'active',  featured:false, tags:['Economy','All Routes'],
    desc:'Add an extra 15 kg to your checked baggage allowance. Great for medium-haul and family trips.',
    specs:[{i:'fa-weight-hanging',v:'15 kg'},{i:'fa-plane',v:'All Routes'}],
    image:'https://images.unsplash.com/photo-1547949003-9792a18a2601?w=600&q=80' },
  { id:3,  cat:'baggage', name:'20 kg Additional Baggage', code:'XBAG20', status:'active',  featured:true,  tags:['Popular','Economy','Business'],
    desc:'Add an extra 20 kg to your checked baggage allowance. Valid on all US-Bangla operated routes.',
    specs:[{i:'fa-weight-hanging',v:'20 kg'},{i:'fa-plane',v:'All Routes'}],
    image:'https://images.unsplash.com/photo-1622260614153-03223fb72052?w=600&q=80' },
  { id:4,  cat:'baggage', name:'25 kg Additional Baggage', code:'XBAG25', status:'active',  featured:false, tags:['International'],
    desc:'Add an extra 25 kg allowance. Ideal for extended travel on international routes.',
    specs:[{i:'fa-weight-hanging',v:'25 kg'},{i:'fa-plane',v:'Intl Routes'}],
    image:'https://images.unsplash.com/photo-1530521954074-e64f6810b32d?w=600&q=80' },

  // ── FOOD — STD ─────────────────────────────────────────────────────────────
  { id:10, cat:'food', name:'Classic Chicken Meal',        code:'STD-CHK', status:'active',  featured:true,  tags:['STD','Hot Meal','Popular'], foodSub:'STD',
    desc:'Tender grilled chicken with steamed rice, mixed vegetables and a rich gravy. A timeless classic.',
    specs:[{i:'fa-drumstick-bite',v:'Chicken'},{i:'fa-fire',v:'Hot Meal'}],
    image:'https://images.unsplash.com/photo-1604908176997-125f25cc6f3d?w=600&q=80' },
  { id:11, cat:'food', name:'Beef Rice Plate',             code:'STD-BEF', status:'active',  featured:false, tags:['STD','Hot Meal'], foodSub:'STD',
    desc:'Slow-cooked beef with fragrant basmati rice, roasted potatoes and seasonal salad.',
    specs:[{i:'fa-utensils',v:'Beef'},{i:'fa-fire',v:'Hot Meal'}],
    image:'https://images.unsplash.com/photo-1603360946369-dc9bb6258143?w=600&q=80' },
  { id:12, cat:'food', name:'Fish & Pasta',                code:'STD-FSH', status:'active',  featured:false, tags:['STD','Pasta'], foodSub:'STD',
    desc:'Grilled white fish fillet served with penne pasta in a light tomato herb sauce.',
    specs:[{i:'fa-fish',v:'Fish'},{i:'fa-fire',v:'Hot Meal'}],
    image:'https://images.unsplash.com/photo-1467003909585-2f8a72700288?w=600&q=80' },
  { id:13, cat:'food', name:'Prawn Pad Thai',              code:'STD-PAD', status:'active',  featured:false, tags:['STD','Noodles'], foodSub:'STD',
    desc:'Stir-fried rice noodles with succulent prawns, bean sprouts, peanuts and a tangy tamarind sauce.',
    specs:[{i:'fa-shrimp',v:'Prawns'},{i:'fa-fire',v:'Hot Meal'}],
    image:'https://images.unsplash.com/photo-1559314809-0d155014e29e?w=600&q=80' },
  { id:14, cat:'food', name:'Seafood Paella',              code:'STD-PAE', status:'active',  featured:true,  tags:['STD','Hot Meal','Popular'], foodSub:'STD',
    desc:'Saffron-infused rice cooked with mixed seafood, peppers and herbs, finished with a wedge of lemon.',
    specs:[{i:'fa-bowl-rice',v:'Seafood Rice'},{i:'fa-fire',v:'Hot Meal'}],
    image:'https://images.unsplash.com/photo-1512058564366-18510be2db19?w=600&q=80' },

  // ── FOOD — SPML ─────────────────────────────────────────────────────────────
  { id:20, cat:'food', name:'Gluten-Free Meal',            code:'SPML-GLF', status:'active',  featured:false, tags:['SPML','Gluten-Free'], foodSub:'SPML',
    desc:'Specially prepared gluten-free meal using certified ingredients. Available on all routes.',
    specs:[{i:'fa-wheat-awn-circle-exclamation',v:'Gluten-Free'},{i:'fa-fire',v:'Hot Meal'}],
    image:'https://images.unsplash.com/photo-1546069901-ba9599a7e63c?w=600&q=80' },
  { id:21, cat:'food', name:'Low-Sodium Meal',             code:'SPML-LSO', status:'active',  featured:false, tags:['SPML','Low Sodium'], foodSub:'SPML',
    desc:'Heart-healthy low-sodium meal for passengers requiring a salt-restricted diet.',
    specs:[{i:'fa-heart',v:'Low Sodium'},{i:'fa-fire',v:'Hot Meal'}],
    image:'https://images.unsplash.com/photo-1512621776951-a57141f2eefd?w=600&q=80' },
  { id:22, cat:'food', name:'Dairy-Free Meal',             code:'SPML-DRF', status:'active',  featured:false, tags:['SPML','Dairy-Free'], foodSub:'SPML',
    desc:'No dairy ingredients — suitable for lactose-intolerant passengers and dairy allergies.',
    specs:[{i:'fa-droplet-slash',v:'Dairy-Free'},{i:'fa-fire',v:'Hot Meal'}],
    image:'https://images.unsplash.com/photo-1498837167922-ddd27525d352?w=600&q=80' },

  // ── FOOD — VGML ─────────────────────────────────────────────────────────────
  { id:30, cat:'food', name:'Vegetable Khichuri',          code:'VGML-KHI', status:'active',  featured:false, tags:['VGML','Hot Meal'], foodSub:'VGML',
    desc:'Comforting lentil and rice porridge with seasonal vegetables, cumin and turmeric.',
    specs:[{i:'fa-leaf',v:'Vegetarian'},{i:'fa-fire',v:'Hot Meal'}],
    image:'https://images.unsplash.com/photo-1585937421612-70a008356fbe?w=600&q=80' },
  { id:31, cat:'food', name:'Paneer Tikka Masala',         code:'VGML-PNR', status:'active',  featured:true,  tags:['VGML','Popular'], foodSub:'VGML',
    desc:'Soft paneer cubes in a rich spiced tomato-cream gravy, served with naan and steamed rice.',
    specs:[{i:'fa-leaf',v:'Vegetarian'},{i:'fa-fire',v:'Hot Meal'}],
    image:'https://images.unsplash.com/photo-1565557623262-b51c2513a641?w=600&q=80' },
  { id:32, cat:'food', name:'Veg Pasta Primavera',         code:'VGML-PST', status:'active',  featured:false, tags:['VGML','Pasta'], foodSub:'VGML',
    desc:'Penne pasta tossed with seasonal garden vegetables in a fresh herb tomato sauce.',
    specs:[{i:'fa-leaf',v:'Vegetarian'},{i:'fa-fire',v:'Hot Meal'}],
    image:'https://images.unsplash.com/photo-1473093295043-cdd812d0e601?w=600&q=80' },

  // ── FOOD — NVML ─────────────────────────────────────────────────────────────
  { id:40, cat:'food', name:'Chicken Biryani',             code:'NVML-BRY', status:'active',  featured:true,  tags:['NVML','Hot Meal','Popular'], foodSub:'NVML',
    desc:'Aromatic basmati rice slow-cooked with tender chicken, herbs, and fragrant spices. A classic South Asian delight.',
    specs:[{i:'fa-drumstick-bite',v:'Non-Veg'},{i:'fa-fire',v:'Hot Meal'}],
    image:'https://images.unsplash.com/photo-1633945274405-b6c8069047b0?w=600&q=80' },
  { id:41, cat:'food', name:'Mutton Curry & Rice',         code:'NVML-MUT', status:'active',  featured:false, tags:['NVML','Hot Meal'], foodSub:'NVML',
    desc:'Slow-cooked mutton in a rich spice gravy, paired with steamed basmati rice.',
    specs:[{i:'fa-drumstick-bite',v:'Non-Veg'},{i:'fa-fire',v:'Hot Meal'}],
    image:'https://images.unsplash.com/photo-1574484284002-952d92456975?w=600&q=80' },
  { id:42, cat:'food', name:'Grilled Chicken Sandwich',    code:'NVML-SND', status:'active',  featured:false, tags:['NVML','Cold Meal','Sandwich'], foodSub:'NVML',
    desc:'Grilled chicken breast with lettuce, tomato and mustard on wholegrain bread.',
    specs:[{i:'fa-drumstick-bite',v:'Non-Veg'},{i:'fa-bowl-food',v:'Cold Meal'}],
    image:'https://images.unsplash.com/photo-1521390188846-e2a3a97453a0?w=600&q=80' },

  // ── FOOD — CHML ─────────────────────────────────────────────────────────────
  { id:50, cat:'food', name:'Child Snack Box',             code:'CHML-SNK', status:'active',  featured:false, tags:['CHML','Kids'], foodSub:'CHML',
    desc:'A fun and nutritious snack box for young travelers — sandwiches, fruit, juice and a surprise.',
    specs:[{i:'fa-baby',v:'Children'},{i:'fa-box',v:'Snack Box'}],
    image:'https://images.unsplash.com/photo-1590301157890-4810ed352733?w=600&q=80' },
  { id:51, cat:'food', name:'Kids Chicken Nuggets',        code:'CHML-NGT', status:'active',  featured:false, tags:['CHML','Kids','Hot'], foodSub:'CHML',
    desc:'Golden chicken nuggets with sweet potato mash, peas and a small fruit juice.',
    specs:[{i:'fa-baby',v:'Children'},{i:'fa-fire',v:'Hot Meal'}],
    image:'https://images.unsplash.com/photo-1562967914-608f82629710?w=600&q=80' },
  { id:52, cat:'food', name:'Mini Pancake Breakfast',      code:'CHML-PNC', status:'active',  featured:false, tags:['CHML','Breakfast'], foodSub:'CHML',
    desc:'Fluffy mini pancakes with maple syrup, fresh fruit and a glass of warm milk for little ones.',
    specs:[{i:'fa-baby',v:'Children'},{i:'fa-sun',v:'Breakfast'}],
    image:'https://images.unsplash.com/photo-1528207776546-365bb710ee93?w=600&q=80' },

  // ── FOOD — INML ─────────────────────────────────────────────────────────────
  { id:60, cat:'food', name:'Infant Puréed Vegetables',    code:'INML-VGP', status:'active',  featured:false, tags:['INML','Infant'], foodSub:'INML',
    desc:'Smooth puréed seasonal vegetables, appropriate for infants 6 months and older.',
    specs:[{i:'fa-baby-carriage',v:'Infant'},{i:'fa-leaf',v:'Purée'}],
    image:'https://images.unsplash.com/photo-1555243896-c709bfa0b564?w=600&q=80' },
  { id:61, cat:'food', name:'Infant Rice Cereal',          code:'INML-RCE', status:'active',  featured:false, tags:['INML','Infant','Cereal'], foodSub:'INML',
    desc:'Iron-fortified smooth rice cereal for infants, prepared with warm water or formula.',
    specs:[{i:'fa-baby-carriage',v:'Infant'},{i:'fa-bowl-food',v:'Cereal'}],
    image:'https://images.unsplash.com/photo-1609167830220-7164aa360951?w=600&q=80' },
  { id:62, cat:'food', name:'Infant Fruit Purée',          code:'INML-FRP', status:'active',  featured:false, tags:['INML','Infant','Fruit'], foodSub:'INML',
    desc:'Sweet and smooth apple-banana purée, naturally prepared with no added sugar or preservatives.',
    specs:[{i:'fa-baby-carriage',v:'Infant'},{i:'fa-apple-whole',v:'Fruit'}],
    image:'https://images.unsplash.com/photo-1582284540020-8acbe03f4924?w=600&q=80' },

  // ── FOOD — MDML ─────────────────────────────────────────────────────────────
  { id:70, cat:'food', name:'Diabetic Meal',               code:'MDML-DIA', status:'active',  featured:false, tags:['MDML','Low Sugar'], foodSub:'MDML',
    desc:'Low-sugar, nutritionally balanced meal designed for passengers with diabetes. Doctor-approved.',
    specs:[{i:'fa-heart-pulse',v:'Medical'},{i:'fa-fire',v:'Hot Meal'}],
    image:'https://images.unsplash.com/photo-1490645935967-10de6ba17061?w=600&q=80' },
  { id:71, cat:'food', name:'Low-Fat Cardiac Meal',        code:'MDML-LFC', status:'active',  featured:false, tags:['MDML','Low Fat'], foodSub:'MDML',
    desc:'Low-fat, low-cholesterol meal recommended for passengers with cardiovascular conditions.',
    specs:[{i:'fa-heart-pulse',v:'Cardiac'},{i:'fa-fire',v:'Hot Meal'}],
    image:'https://images.unsplash.com/photo-1547592180-85f173990554?w=600&q=80' },
  { id:72, cat:'food', name:'Bland Soft Meal',             code:'MDML-BSM', status:'active',  featured:false, tags:['MDML','Bland'], foodSub:'MDML',
    desc:'Easy-to-digest, lightly seasoned soft meal for passengers with gastrointestinal conditions.',
    specs:[{i:'fa-heart-pulse',v:'Medical'},{i:'fa-bowl-food',v:'Soft Meal'}],
    image:'https://images.unsplash.com/photo-1540189549336-e6e99c3679fe?w=600&q=80' },

  // ── FOOD — RLML ─────────────────────────────────────────────────────────────
  { id:80, cat:'food', name:'Halal Meal',                  code:'RLML-HLL', status:'active',  featured:false, tags:['RLML','Halal'], foodSub:'RLML',
    desc:'Certified Halal meal prepared according to Islamic dietary requirements, available on all routes.',
    specs:[{i:'fa-mosque',v:'Halal'},{i:'fa-fire',v:'Hot Meal'}],
    image:'https://images.unsplash.com/photo-1563379926898-05f4575a45d8?w=600&q=80' },
  { id:81, cat:'food', name:'Kosher Meal',                 code:'RLML-KSH', status:'active',  featured:false, tags:['RLML','Kosher'], foodSub:'RLML',
    desc:'Strictly prepared Kosher-certified meal conforming to Jewish dietary laws.',
    specs:[{i:'fa-star-of-david',v:'Kosher'},{i:'fa-fire',v:'Hot Meal'}],
    image:'https://images.unsplash.com/photo-1555939594-58d7cb561ad1?w=600&q=80' },
  { id:82, cat:'food', name:'Hindu Meal',                  code:'RLML-HND', status:'active',  featured:false, tags:['RLML','Hindu'], foodSub:'RLML',
    desc:'Vegetarian meal prepared in accordance with Hindu dietary traditions — no beef or pork.',
    specs:[{i:'fa-om',v:'Hindu'},{i:'fa-leaf',v:'Veg'}],
    image:'https://images.unsplash.com/photo-1606491956689-2ea866880c84?w=600&q=80' },

  // ── FOOD — DTML ─────────────────────────────────────────────────────────────
  { id:90, cat:'food', name:'Calorie-Controlled Meal',     code:'DTML-CAL', status:'active',  featured:false, tags:['DTML','Diet'], foodSub:'DTML',
    desc:'Nutritionally balanced meal under 600 kcal, ideal for calorie-conscious passengers.',
    specs:[{i:'fa-apple-whole',v:'Diet'},{i:'fa-fire',v:'Hot Meal'}],
    image:'https://images.unsplash.com/photo-1567306226416-28f0efdc88ce?w=600&q=80' },
  { id:91, cat:'food', name:'High-Protein Meal',           code:'DTML-HIP', status:'active',  featured:false, tags:['DTML','High Protein'], foodSub:'DTML',
    desc:'Protein-rich meal with grilled chicken or fish, quinoa and roasted vegetables.',
    specs:[{i:'fa-dumbbell',v:'High Protein'},{i:'fa-fire',v:'Hot Meal'}],
    image:'https://images.unsplash.com/photo-1532550907401-a500c9a57435?w=600&q=80' },
  { id:92, cat:'food', name:'Vegan Raw Salad Bowl',        code:'DTML-VSB', status:'active',  featured:false, tags:['DTML','Vegan','Low Cal'], foodSub:'DTML',
    desc:'Fresh mixed greens, chickpeas, avocado and a lemon-tahini dressing. Entirely plant-based.',
    specs:[{i:'fa-leaf',v:'Vegan'},{i:'fa-apple-whole',v:'Raw'}],
    image:'https://images.unsplash.com/photo-1512621776951-a57141f2eefd?w=600&q=80' },

  // ── SEAT ────────────────────────────────────────────────────────────────────
  { id:100, cat:'seat', name:'Extra Legroom Seat',         code:'SEAT-LEG', status:'active',  featured:true,  tags:['Legroom','Economy','Popular'],
    desc:'Exit row and front-of-cabin seats offering significantly more legroom than standard seating.',
    specs:[{i:'fa-arrows-up-down',v:'36" Pitch'},{i:'fa-location-pin',v:'Exit Rows'}],
    image:'https://images.unsplash.com/photo-1540555700478-4be289fbecef?w=600&q=80' },
  { id:101, cat:'seat', name:'Quiet Zone Seat',            code:'SEAT-QZN', status:'active',  featured:false, tags:['Quiet','Front Cabin'],
    desc:'Front cabin quiet zone seats away from galleys and lavatories for a peaceful flight.',
    specs:[{i:'fa-volume-xmark',v:'Low Noise'},{i:'fa-location-pin',v:'Front Cabin'}],
    image:'https://images.unsplash.com/photo-1569154941061-e231b4725ef1?w=600&q=80' },
  { id:102, cat:'seat', name:'Window Seat',                code:'SEAT-WIN', status:'active',  featured:false, tags:['Window','Scenic'],
    desc:'Guaranteed window seat for scenic views and a wall to lean on during long flights.',
    specs:[{i:'fa-eye',v:'Window View'},{i:'fa-location-pin',v:'All Rows'}],
    image:'https://images.unsplash.com/photo-1474302770737-173ee21bab63?w=600&q=80' },

  // ── PRIORITY ────────────────────────────────────────────────────────────────
  { id:110, cat:'priority', name:'Priority Check-in',      code:'PRI-CHK', status:'active',  featured:false, tags:['Check-in','Fast Track'],
    desc:'Dedicated priority check-in counter — bypass standard queues and check in within 3 minutes.',
    specs:[{i:'fa-clipboard-check',v:'Dedicated'},{i:'fa-clock',v:'< 3 min'}],
    image:'https://images.unsplash.com/photo-1556742049-0cfed4f6a45d?w=600&q=80' },
  { id:111, cat:'priority', name:'Priority Boarding',      code:'PRI-BRD', status:'active',  featured:true,  tags:['Boarding','Zone 1'],
    desc:'Zone 1 priority boarding — be among the first passengers on board every flight.',
    specs:[{i:'fa-door-open',v:'Zone 1'},{i:'fa-plane-up',v:'All Flights'}],
    image:'https://images.unsplash.com/photo-1436491865332-7a61a109cc05?w=600&q=80' },
  { id:112, cat:'priority', name:'Fast-Track Immigration', code:'PRI-IMM', status:'active',  featured:false, tags:['Immigration','International'],
    desc:'Exclusive fast-track immigration lane at participating international airports. Under 5 minutes.',
    specs:[{i:'fa-passport',v:'Express Lane'},{i:'fa-clock',v:'< 5 min'}],
    image:'https://images.unsplash.com/photo-1569154941061-e231b4725ef1?w=600&q=80' },
  { id:113, cat:'priority', name:'Full Priority Bundle',   code:'PRI-BND', status:'active',  featured:true,  tags:['Bundle','Best Value'],
    desc:'Complete priority package: dedicated check-in, Zone 1 boarding, and fast-track immigration.',
    specs:[{i:'fa-crown',v:'Full Bundle'},{i:'fa-percent',v:'Best Value'}],
    image:'https://images.unsplash.com/photo-1542296332-2e4473faf563?w=600&q=80' },

  // ── WI-FI ────────────────────────────────────────────────────────────────────
  { id:120, cat:'wifi', name:'1-Hour Wi-Fi Pass',          code:'WIFI-1H', status:'active',  featured:false, tags:['Wi-Fi','1 Hour'],
    desc:'Stay connected for one hour with high-speed internet. Ideal for quick messages and browsing.',
    specs:[{i:'fa-wifi',v:'High Speed'},{i:'fa-clock',v:'1 Hour'}],
    image:'https://images.unsplash.com/photo-1558618666-fcd25c85cd64?w=600&q=80' },
  { id:121, cat:'wifi', name:'Full-Flight Wi-Fi',          code:'WIFI-FF', status:'active',  featured:true,  tags:['Wi-Fi','Unlimited','Streaming'],
    desc:'Unlimited high-speed internet for the entire duration of your flight. Stream, work and connect.',
    specs:[{i:'fa-wifi',v:'Unlimited'},{i:'fa-video',v:'Streaming'}],
    image:'https://images.unsplash.com/photo-1544197150-b99a580bb7a8?w=600&q=80' },

  // ── INSURANCE ────────────────────────────────────────────────────────────────
  { id:130, cat:'insurance', name:'Basic Travel Cover',    code:'INS-BSC', status:'active',  featured:false, tags:['Basic','Medical'],
    desc:'Essential travel protection including trip delay, lost baggage and emergency medical coverage.',
    specs:[{i:'fa-shield-halved',v:'Basic Cover'},{i:'fa-heart',v:'Medical'}],
    image:'https://images.unsplash.com/photo-1450101499163-c8848c66ca85?w=600&q=80' },
  { id:131, cat:'insurance', name:'Comprehensive Cover',   code:'INS-COM', status:'active',  featured:true,  tags:['Comprehensive','Best Cover'],
    desc:'Full insurance: cancellation protection, medical evacuation, lost items and 24/7 assistance.',
    specs:[{i:'fa-shield-halved',v:'Full Cover'},{i:'fa-phone',v:'24/7 Support'}],
    image:'https://images.unsplash.com/photo-1563013544-824ae1b704d3?w=600&q=80' },

  // ── GIFTS & RETAIL — DUTY FREE ────────────────────────────────────────────────
  { id:140, cat:'gift', name:'Designer Sunglasses',        code:'GFT-SNG', status:'active',  featured:false, tags:['Duty-Free','Fashion'], giftSub:'DUTYFREE',
    desc:'Premium designer sunglasses from top global brands, available at exclusive duty-free prices onboard.',
    specs:[{i:'fa-glasses',v:'Duty-Free'},{i:'fa-star',v:'Branded'}],
    image:'https://images.unsplash.com/photo-1572635196237-14b3f281503f?w=600&q=80' },
  { id:143, cat:'gift', name:'Premium Skincare Set',       code:'GFT-SKN', status:'active',  featured:false, tags:['Duty-Free','Beauty'], giftSub:'DUTYFREE',
    desc:'Travel-sized luxury skincare collection — moisturiser, serum and eye cream, all duty-free.',
    specs:[{i:'fa-droplet',v:'Beauty'},{i:'fa-plane',v:'Onboard'}],
    image:'https://images.unsplash.com/photo-1556228578-8c89e6adf883?w=600&q=80' },
  { id:144, cat:'gift', name:'Premium Swiss Watch',        code:'GFT-WTC', status:'active',  featured:true,  tags:['Duty-Free','Luxury','Watch'], giftSub:'DUTYFREE',
    desc:'Exclusive Swiss and international timepieces from prestigious brands at duty-free prices.',
    specs:[{i:'fa-clock',v:'Luxury'},{i:'fa-award',v:'Premium'}],
    image:'https://images.unsplash.com/photo-1523275335684-37898b6baf30?w=600&q=80' },
  { id:145, cat:'gift', name:'Luxury Handbag',             code:'GFT-HBG', status:'active',  featured:false, tags:['Duty-Free','Fashion','Luxury'], giftSub:'DUTYFREE',
    desc:'Curated selection of designer handbags and clutches available at exclusive duty-free prices.',
    specs:[{i:'fa-bag-shopping',v:'Luxury'},{i:'fa-tag',v:'Duty-Free'}],
    image:'https://images.unsplash.com/photo-1548036328-c9fa89d128fa?w=600&q=80' },
  { id:146, cat:'gift', name:'Premium Silk Scarf',         code:'GFT-SCF', status:'active',  featured:false, tags:['Duty-Free','Fashion','Silk'], giftSub:'DUTYFREE',
    desc:'Elegant hand-crafted silk scarves from renowned fashion houses — a timeless duty-free gift.',
    specs:[{i:'fa-vest',v:'Silk'},{i:'fa-tag',v:'Duty-Free'}],
    image:'https://images.unsplash.com/photo-1601924994987-69e26d50dc26?w=600&q=80' },

  // ── GIFTS & RETAIL — CHOCOLATE & CONFECTIONERY ────────────────────────────────
  { id:150, cat:'gift', name:'Premium Chocolate Box',      code:'GFT-CHC', status:'active',  featured:false, tags:['Chocolate','Gift','Duty-Free'], giftSub:'CONFECT',
    desc:'Premium assorted chocolates from world-renowned confectioners, beautifully gift-wrapped.',
    specs:[{i:'fa-gift',v:'Duty-Free'},{i:'fa-plane',v:'Onboard'}],
    image:'https://images.unsplash.com/photo-1549007994-cb92caebd54b?w=600&q=80' },
  { id:151, cat:'gift', name:'Belgian Truffle Collection', code:'GFT-TRF', status:'active',  featured:false, tags:['Chocolate','Belgian'], giftSub:'CONFECT',
    desc:'Hand-crafted Belgian truffles in an elegant keepsake box — dark, milk and white varieties.',
    specs:[{i:'fa-cookie-bite',v:'Belgian'},{i:'fa-gift',v:'Gift Box'}],
    image:'https://images.unsplash.com/photo-1481391319762-47dff72954d9?w=600&q=80' },
  { id:152, cat:'gift', name:'Mixed Nuts & Dried Fruits',  code:'GFT-NUT', status:'active',  featured:false, tags:['Snack','Healthy','Gift'], giftSub:'CONFECT',
    desc:'Artisanal mixed nuts, seeds and premium dried fruits in a beautifully packaged tin.',
    specs:[{i:'fa-seedling',v:'Healthy'},{i:'fa-plane',v:'Onboard'}],
    image:'https://images.unsplash.com/photo-1599599810694-b5b37304c041?w=600&q=80' },
  { id:153, cat:'gift', name:'Artisan Cookie Selection',   code:'GFT-CKI', status:'active',  featured:false, tags:['Cookies','Artisan','Gift'], giftSub:'CONFECT',
    desc:'Selection of handmade artisan cookies — buttery shortbread, chocolate chip and almond varieties.',
    specs:[{i:'fa-cookie',v:'Artisan'},{i:'fa-gift',v:'Gift Box'}],
    image:'https://images.unsplash.com/photo-1558961363-fa8fdf82db35?w=600&q=80' },

  // ── GIFTS & RETAIL — PERFUMES ────────────────────────────────────────────────
  { id:200, cat:'gift', name:'Chanel No.5 EDP',            code:'GFT-CN5', status:'active',  featured:true,  tags:['Perfume','Luxury','Classic'], giftSub:'PERFUME',
    desc:'The world-famous Chanel No.5 Eau de Parfum — an iconic floral aldehyde fragrance for women.',
    specs:[{i:'fa-spray-can-sparkles',v:'EDP'},{i:'fa-star',v:'Iconic'}],
    image:'https://images.unsplash.com/photo-1543422655-ac1c6ca993ed?w=600&q=80' },
  { id:201, cat:'gift', name:'Dior Sauvage EDT',           code:'GFT-DSV', status:'active',  featured:false, tags:['Perfume','Men','Fresh'], giftSub:'PERFUME',
    desc:'Dior Sauvage — a powerful, fresh and woody fragrance for men with notes of bergamot and ambroxan.',
    specs:[{i:'fa-spray-can-sparkles',v:'EDT'},{i:'fa-mars',v:'For Men'}],
    image:'https://images.unsplash.com/photo-1587017539504-67cfbddac569?w=600&q=80' },
  { id:202, cat:'gift', name:'Versace Eros EDP',           code:'GFT-VER', status:'active',  featured:false, tags:['Perfume','Men','Bold'], giftSub:'PERFUME',
    desc:'Versace Eros — a bold, intense fragrance for men featuring mint, green apple and tonka bean.',
    specs:[{i:'fa-spray-can-sparkles',v:'EDP'},{i:'fa-bolt',v:'Bold'}],
    image:'https://images.unsplash.com/photo-1592945403244-b3fbafd7f539?w=600&q=80' },
  { id:203, cat:'gift', name:'Jo Malone London Set',       code:'GFT-JML', status:'active',  featured:false, tags:['Perfume','Unisex','Luxury'], giftSub:'PERFUME',
    desc:'Elegant Jo Malone London fragrance collection — combining, layering and discovering new scents.',
    specs:[{i:'fa-spray-can-sparkles',v:'Cologne'},{i:'fa-venus-mars',v:'Unisex'}],
    image:'https://images.unsplash.com/photo-1563170351-be82bc888aa4?w=600&q=80' },
  { id:204, cat:'gift', name:'Gucci Bloom EDP',            code:'GFT-GCB', status:'active',  featured:false, tags:['Perfume','Women','Floral'], giftSub:'PERFUME',
    desc:'Gucci Bloom — a rich and enveloping floral fragrance for women with white floral tuberose notes.',
    specs:[{i:'fa-spray-can-sparkles',v:'EDP'},{i:'fa-venus',v:'For Women'}],
    image:'https://images.unsplash.com/photo-1615634260167-c8cdede054de?w=600&q=80' },

  // ── GIFTS & RETAIL — FLOWERS ─────────────────────────────────────────────────
  { id:210, cat:'gift', name:'Premium Rose Bouquet',       code:'GFT-RSB', status:'active',  featured:true,  tags:['Flowers','Roses','Romance'], giftSub:'FLOWERS',
    desc:'A stunning bouquet of premium red and pink roses, elegantly wrapped and delivered to your seat.',
    specs:[{i:'fa-seedling',v:'Fresh Roses'},{i:'fa-heart',v:'Romance'}],
    image:'https://images.unsplash.com/photo-1494972308805-463bc619d34e?w=600&q=80' },
  { id:211, cat:'gift', name:'Mixed Floral Arrangement',   code:'GFT-MFA', status:'active',  featured:false, tags:['Flowers','Mixed','Colorful'], giftSub:'FLOWERS',
    desc:'A vibrant mixed arrangement of seasonal flowers — lilies, gerberas and tulips, beautifully presented.',
    specs:[{i:'fa-seedling',v:'Mixed Blooms'},{i:'fa-star',v:'Seasonal'}],
    image:'https://images.unsplash.com/photo-1561181286-d3fee7d55364?w=600&q=80' },
  { id:212, cat:'gift', name:'White Lily Bouquet',         code:'GFT-WLB', status:'active',  featured:false, tags:['Flowers','Lily','Elegant'], giftSub:'FLOWERS',
    desc:'Pure white lilies symbolising elegance and purity — perfect for celebrations or condolences.',
    specs:[{i:'fa-seedling',v:'White Lily'},{i:'fa-award',v:'Elegant'}],
    image:'https://images.unsplash.com/photo-1542768651-5d7354d0b782?w=600&q=80' },
  { id:213, cat:'gift', name:'Sunflower Surprise Box',     code:'GFT-SFB', status:'active',  featured:false, tags:['Flowers','Sunflower','Cheerful'], giftSub:'FLOWERS',
    desc:'Bright and cheerful sunflowers in a keepsake box — bring sunshine to someone special onboard.',
    specs:[{i:'fa-sun',v:'Sunflowers'},{i:'fa-gift',v:'Gift Box'}],
    image:'https://images.unsplash.com/photo-1597848212624-a19eb35e2651?w=600&q=80' },
  { id:214, cat:'gift', name:'Orchid Luxury Gift',         code:'GFT-ORC', status:'active',  featured:false, tags:['Flowers','Orchid','Luxury'], giftSub:'FLOWERS',
    desc:'Exotic orchids in a premium presentation box — a long-lasting, luxurious floral gift.',
    specs:[{i:'fa-seedling',v:'Orchid'},{i:'fa-star',v:'Luxury'}],
    image:'https://images.unsplash.com/photo-1534885320675-b08aa131cc5e?w=600&q=80' },

  // ── GIFTS & RETAIL — CELEBRATIONS ────────────────────────────────────────────
  { id:160, cat:'gift', name:'Birthday Hamper',            code:'GFT-BDY', status:'active',  featured:true,  tags:['Birthday','Celebration'], giftSub:'CELEBRATE',
    desc:'A surprise birthday treat — cake, chocolates, a card and special ribbon for your loved ones.',
    specs:[{i:'fa-cake-candles',v:'Birthday'},{i:'fa-heart',v:'Special Occasion'}],
    image:'https://images.unsplash.com/photo-1549465220-1a8b9238cd48?w=600&q=80' },
  { id:161, cat:'gift', name:'Anniversary Surprise Box',   code:'GFT-ANN', status:'active',  featured:false, tags:['Anniversary','Romance'], giftSub:'CELEBRATE',
    desc:'Roses, chocolates and a personalised card — make your anniversary unforgettable at altitude.',
    specs:[{i:'fa-heart',v:'Romance'},{i:'fa-plane',v:'Onboard'}],
    image:'https://images.unsplash.com/photo-1516589091380-5d8e87df6999?w=600&q=80' },
  { id:162, cat:'gift', name:'Honeymoon Special Package',  code:'GFT-HON', status:'active',  featured:false, tags:['Honeymoon','Romance'], giftSub:'CELEBRATE',
    desc:'Sparkling wine, macarons and rose petals — celebrate the start of your journey together.',
    specs:[{i:'fa-champagne-glasses',v:'Honeymoon'},{i:'fa-heart',v:'Celebration'}],
    image:'https://images.unsplash.com/photo-1519225421980-715cb0215aed?w=600&q=80' },
  { id:163, cat:'gift', name:'Baby Welcome Set',           code:'GFT-BBY', status:'active',  featured:false, tags:['Baby','Newborn','Gift'], giftSub:'CELEBRATE',
    desc:'A warm welcome set for newborns — soft toy, baby blanket, congratulations card and treats.',
    specs:[{i:'fa-baby',v:'Newborn'},{i:'fa-gift',v:'Gift Set'}],
    image:'https://images.unsplash.com/photo-1555252333-9f8e92e65df9?w=600&q=80' },

  // ── GIFTS & RETAIL — SOUVENIRS ────────────────────────────────────────────────
  { id:170, cat:'gift', name:'Airlines Branded Keychain',  code:'GFT-KCH', status:'active',  featured:false, tags:['Souvenir','Branded'], giftSub:'SOUVENIR',
    desc:'Collectable airline-branded metal keychain — a perfect memory of your flight.',
    specs:[{i:'fa-plane',v:'Branded'},{i:'fa-star',v:'Collectible'}],
    image:'https://images.unsplash.com/photo-1491553895911-0055eca6402d?w=600&q=80' },
  { id:171, cat:'gift', name:'Model Aircraft',             code:'GFT-MDL', status:'active',  featured:true,  tags:['Souvenir','Model','Aviation'], giftSub:'SOUVENIR',
    desc:'Die-cast model aircraft in airline livery — a premium collectible for aviation enthusiasts.',
    specs:[{i:'fa-plane',v:'Die-Cast'},{i:'fa-award',v:'Collector'}],
    image:'https://images.unsplash.com/photo-1436491865332-7a61a109cc05?w=600&q=80' },
  { id:172, cat:'gift', name:'Travel Mug & Tumbler',       code:'GFT-MUG', status:'active',  featured:false, tags:['Souvenir','Drinkware'], giftSub:'SOUVENIR',
    desc:'Branded stainless steel travel mug — keeps drinks hot or cold for 12 hours.',
    specs:[{i:'fa-mug-hot',v:'Branded'},{i:'fa-star',v:'Premium'}],
    image:'https://images.unsplash.com/photo-1514228742587-6b1558fcca3d?w=600&q=80' },
  { id:173, cat:'gift', name:'Branded Tote Bag',           code:'GFT-TOT', status:'active',  featured:false, tags:['Souvenir','Bag','Eco'], giftSub:'SOUVENIR',
    desc:'Eco-friendly canvas tote bag with airline branding. Stylish, spacious and sustainable.',
    specs:[{i:'fa-bag-shopping',v:'Eco-Friendly'},{i:'fa-leaf',v:'Sustainable'}],
    image:'https://images.unsplash.com/photo-1544816155-12df9643f363?w=600&q=80' },

  // ── GIFTS & RETAIL — BOOKS & ENTERTAINMENT ──────────────────────────────────
  { id:180, cat:'gift', name:'Bestseller Novel',           code:'GFT-BKN', status:'active',  featured:false, tags:['Book','Fiction','Reading'], giftSub:'BOOKENT',
    desc:'Curated bestselling fiction novels from top international authors for your reading pleasure.',
    specs:[{i:'fa-book-open',v:'Fiction'},{i:'fa-star',v:'Bestseller'}],
    image:'https://images.unsplash.com/photo-1512820790803-83ca734da794?w=600&q=80' },
  { id:181, cat:'gift', name:'Travel & Culture Guide',     code:'GFT-BKT', status:'active',  featured:false, tags:['Book','Travel','Guide'], giftSub:'BOOKENT',
    desc:'Illustrated travel guides for top destinations — history, culture, food and hidden gems.',
    specs:[{i:'fa-map',v:'Travel Guide'},{i:'fa-book',v:'Illustrated'}],
    image:'https://images.unsplash.com/photo-1476514525535-07fb3b4ae5f1?w=600&q=80' },
  { id:182, cat:'gift', name:'Kids Activity Book',  code:'GFT-BKC', status:'active',  featured:false, tags:['Book','Kids','Activity'], giftSub:'BOOKENT',
    desc:'Fun-filled activity books with colouring pages, puzzles and games for young passengers.',
    specs:[{i:'fa-book',v:'Kids'},{i:'fa-puzzle-piece',v:'Activity'}],
    image:'https://images.unsplash.com/photo-1503676260728-1c00da094a0b?w=600&q=80' },
  { id:183, cat:'gift', name:'Puzzle & Brain Teasers Set', code:'GFT-PZL', status:'active',  featured:false, tags:['Puzzle','Games','Gift'], giftSub:'BOOKENT',
    desc:'Premium travel puzzle and brain teaser set — Sudoku, crosswords and logic challenges.',
    specs:[{i:'fa-puzzle-piece',v:'Brain Teaser'},{i:'fa-plane',v:'Travel'}],
    image:'https://images.unsplash.com/photo-1611996575749-79a3a250f948?w=600&q=80' },

  // ── GIFTS & RETAIL — WELLNESS & COMFORT ──────────────────────────────────────
  { id:190, cat:'gift', name:'Premium Sleep Kit',          code:'GFT-SLP', status:'active',  featured:true,  tags:['Comfort','Sleep','Wellness'], giftSub:'WELLNESS',
    desc:'Luxury sleep kit with memory foam eye mask, ear plugs, lavender mist and lip balm.',
    specs:[{i:'fa-moon',v:'Sleep'},{i:'fa-spa',v:'Wellness'}],
    image:'https://images.unsplash.com/photo-1540555700478-4be289fbecef?w=600&q=80' },
  { id:191, cat:'gift', name:'Aromatherapy Travel Set',    code:'GFT-ARO', status:'active',  featured:false, tags:['Wellness','Aromatherapy'], giftSub:'WELLNESS',
    desc:'Essential oil roller, lavender mist spray and calming balm for a relaxing flight experience.',
    specs:[{i:'fa-spa',v:'Aromatherapy'},{i:'fa-leaf',v:'Natural'}],
    image:'https://images.unsplash.com/photo-1596755389378-c31d21fd1273?w=600&q=80' },
  { id:192, cat:'gift', name:'Vitamin & Supplement Pack',  code:'GFT-VIT', status:'active',  featured:false, tags:['Health','Vitamins','Wellness'], giftSub:'WELLNESS',
    desc:'Immunity booster, vitamin C and melatonin tablets to keep you healthy and rested on long hauls.',
    specs:[{i:'fa-pills',v:'Health'},{i:'fa-heart-pulse',v:'Immunity'}],
    image:'https://images.unsplash.com/photo-1584308666744-24d5c474f2ae?w=600&q=80' },
  { id:193, cat:'gift', name:'Compression Socks Set',      code:'GFT-CMP', status:'active',  featured:false, tags:['Comfort','Medical','Wellness'], giftSub:'WELLNESS',
    desc:'Medical-grade graduated compression socks for long-haul flights — prevent swelling and DVT.',
    specs:[{i:'fa-socks',v:'Medical Grade'},{i:'fa-plane',v:'Long Haul'}],
    image:'https://images.unsplash.com/photo-1556909172-54557c7e4fb7?w=600&q=80' },
];

// ═══════════════════════════════════════════
//  STORAGE HELPERS
// ═══════════════════════════════════════════
const STORAGE_KEY = 'ancillary_pss_data_v17';

function loadData() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved) {
      const parsed = JSON.parse(saved);
      if (Array.isArray(parsed) && parsed.length > 0) return parsed;
    }
  } catch(e) {}
  return null;
}

function saveData() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch(e) {}
}

// Load persisted data or fall back to default
const _saved = loadData();
if (_saved) data = _saved;

// ═══════════════════════════════════════════
//  STATE
// ═══════════════════════════════════════════
let activeCat    = 'all';
let activeFoodSub = 'ALL';
let activeGiftSub = 'ALL';
let isListView   = false;
let searchQ      = '';
let statusFilter = 'all';
let editingId    = null;
let tags         = [];
let uploadedImgs = [];

// ═══════════════════════════════════════════
//  BOOT
// ═══════════════════════════════════════════
document.addEventListener('DOMContentLoaded', () => {
  rebuildAll();
  bindUI();
});

function rebuildAll() {
  updateCounts();
  renderGrid();
}

// ═══════════════════════════════════════════
//  COUNTS
// ═══════════════════════════════════════════
function updateCounts() {
  document.getElementById('cc-all').textContent = data.length;
  Object.keys(CAT_META).forEach(c => {
    const el = document.getElementById('cc-'+c);
    if (el) el.textContent = data.filter(d=>d.cat===c).length;
  });
}

// ═══════════════════════════════════════════
//  FILTERED DATA
// ═══════════════════════════════════════════
function filtered() {
  let r = [...data];
  if (activeCat !== 'all') r = r.filter(d => d.cat === activeCat);
  if (activeCat === 'food' && activeFoodSub !== 'ALL') r = r.filter(d => d.foodSub === activeFoodSub);
  if (activeCat === 'gift' && activeGiftSub !== 'ALL') r = r.filter(d => d.giftSub === activeGiftSub);
  if (statusFilter === 'active')   r = r.filter(d => d.status === 'active' && !d.featured);
  if (statusFilter === 'featured') r = r.filter(d => d.featured === true);
  if (searchQ) {
    const q = searchQ.toLowerCase();
    r = r.filter(d =>
      d.name.toLowerCase().includes(q) ||
      d.code.toLowerCase().includes(q) ||
      (d.desc||'').toLowerCase().includes(q) ||
      (d.tags||[]).some(t=>t.toLowerCase().includes(q))
    );
  }
  return r;
}

// ═══════════════════════════════════════════
//  PAGE HEADER
// ═══════════════════════════════════════════
function updateHeader() {
  const m = CAT_META[activeCat];
  if (!m) {
    document.getElementById('pgEyebrow').textContent = 'All Services';
    document.getElementById('pgTitle').textContent   = 'Ancillary Services';
    document.getElementById('pgSub').textContent     = 'Manage and configure all ancillary products for pricing';
  } else {
    document.getElementById('pgEyebrow').textContent = m.eyebrow;
    document.getElementById('pgTitle').textContent   = m.label;
    document.getElementById('pgSub').textContent     = m.sub;
  }

  // Food subcategory chips
  const row = document.getElementById('subcatRow');
  if (activeCat === 'food') {
    row.style.display = 'flex';
    row.innerHTML = FOOD_SUBCATS.map(s => `
      <button class="subcat-chip ${activeFoodSub===s.code?'active':''}" data-fsub="${s.code}">
        <i class="fa-solid ${s.icon}"></i>${s.label}
      </button>`).join('');
    row.querySelectorAll('[data-fsub]').forEach(b => b.addEventListener('click', () => {
      activeFoodSub = b.dataset.fsub;
      renderGrid();
      row.querySelectorAll('[data-fsub]').forEach(x=>x.classList.remove('active'));
      b.classList.add('active');
    }));
  } else if (activeCat === 'gift') {
    row.style.display = 'flex';
    row.innerHTML = GIFT_SUBCATS.map(s => `
      <button class="subcat-chip ${activeGiftSub===s.code?'active':''}" data-gsub="${s.code}">
        <i class="fa-solid ${s.icon}"></i>${s.label}
      </button>`).join('');
    row.querySelectorAll('[data-gsub]').forEach(b => b.addEventListener('click', () => {
      activeGiftSub = b.dataset.gsub;
      renderGrid();
      row.querySelectorAll('[data-gsub]').forEach(x=>x.classList.remove('active'));
      b.classList.add('active');
    }));
  } else {
    row.style.display = 'none';
    activeFoodSub = 'ALL';
    activeGiftSub = 'ALL';
  }
}

// ═══════════════════════════════════════════
//  RENDER GRID
// ═══════════════════════════════════════════
function renderGrid() {
  updateHeader();

  // Seat Selection: hide stats, hide all products/controls, show blank seat map area
  const isSeat = activeCat === 'seat';
  document.getElementById('mainContentArea').style.display = isSeat ? 'none' : '';
  document.getElementById('seatMapArea').style.display     = isSeat ? 'block' : 'none';
  if (isSeat) {
    setTimeout(() => { setSeatView('horizontal'); renderSeatMap(); renderCityPairs(); }, 0);
    return;
  }

  const grid = document.getElementById('productGrid');
  grid.className = 'product-grid' + (isListView ? ' list-mode' : '');

  const items = filtered();

  if (!items.length) {
    grid.innerHTML = `
      <div class="empty-state">
        <i class="fa-regular fa-folder-open"></i>
        <h3>No ancillaries found</h3>
        <p>Adjust your search or add a new ancillary product to get started.</p>
      </div>`;
    return;
  }

  grid.innerHTML = items.map((item, i) => buildCard(item, i)).join('');

  // Bind card events
  grid.querySelectorAll('[data-edit]').forEach(b => b.addEventListener('click', e => {
    e.stopPropagation(); openEdit(+b.dataset.edit);
  }));
  grid.querySelectorAll('[data-del]').forEach(b => b.addEventListener('click', e => {
    e.stopPropagation();
    if (confirm(`Delete "${data.find(d=>d.id===+b.dataset.del)?.name}"?`)) {
      data = data.filter(d=>d.id!==+b.dataset.del);
      rebuildAll(); saveData(); toast('Ancillary removed', 'err');
    }
  }));
  grid.querySelectorAll('[data-toggle]').forEach(b => b.addEventListener('click', e => {
    e.stopPropagation();
    const item = data.find(d=>d.id===+b.dataset.toggle);
    if (item) { item.status = item.status==='active'?'draft':'active'; rebuildAll(); saveData(); }
  }));
  grid.querySelectorAll('.card-img-upload').forEach(btn => btn.addEventListener('click', e => {
    e.stopPropagation();
    btn.closest('.card-img-zone').querySelector('.card-file-input').click();
  }));
  grid.querySelectorAll('.card-file-input').forEach(inp => inp.addEventListener('change', function() {
    const id = +this.dataset.id;
    const file = this.files[0]; if (!file) return;
    const reader = new FileReader();
    reader.onload = ev => {
      const item = data.find(d=>d.id===id);
      if (item) {
        item.image = ev.target.result;
        item.imagePath = 'images/' + file.name;
        renderGrid(); saveData(); toast('Image updated');
      }
    };
    reader.readAsDataURL(file);
  }));
}

// ═══════════════════════════════════════════
//  BUILD CARD HTML
// ═══════════════════════════════════════════
function buildCard(item, idx) {
  const m = CAT_META[item.cat] || {};
  const isActive = item.status === 'active';
  const badgeCls = item.featured ? 'badge-featured' : isActive ? 'badge-active' : 'badge-draft';
  const badgeTxt = item.featured ? 'Featured' : isActive ? 'Active' : 'Draft';

  const imgContent = item.image
    ? `<img src="${item.image}" alt="${item.name}">`
    : `<div class="card-no-img"><i class="fa-solid ${m.icon||'fa-box'}"></i><span>No Image</span></div>`;

  // Halal badge overlay — shown on all genuinely halal food items:
  // • Explicitly tagged/named Halal
  // • All NVML (non-veg: chicken, mutton, beef — must be halal-slaughtered)
  // • STD meals containing meat (chicken/beef/fish items)
  // • Chicken Biryani and other meat-based dishes
  const halalFoodCodes = ['NVML-BRY','NVML-MUT','NVML-SND','STD-CHK','STD-BEF','STD-FSH','RLML-HLL'];
  const isHalal = item.cat === 'food' && (
    (item.tags  && item.tags.some(t => t.toLowerCase() === 'halal')) ||
    (item.name  && item.name.toLowerCase().includes('halal')) ||
    (item.foodSub === 'NVML') ||
    halalFoodCodes.includes(item.code)
  );
  const halalBadge = isHalal ? `
    <div class="halal-badge-overlay" title="Halal Certified">
      <div class="halal-icon-circle">
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
          <circle cx="12" cy="12" r="10" stroke="#1a6b1a" stroke-width="2"/>
          <path d="M12 4.5C12 4.5 7 7.5 7 12.5C7 15.5 9 18 12 18.5C15 18 17 15.5 17 12.5C17 7.5 12 4.5 12 4.5Z" fill="#1a6b1a"/>
          <path d="M14.5 8C15.5 9 16 10.2 16 11.5" stroke="#fff" stroke-width="1.2" stroke-linecap="round"/>
          <circle cx="16.5" cy="7.5" r="1.2" fill="#1a6b1a"/>
        </svg>
      </div>
      <div class="halal-label">
        <span class="halal-text-main">Halal</span>
        <span class="halal-text-sub">Certified</span>
      </div>
    </div>` : '';

  // Calorie badge for food items
  const calorieBadge = (item.cat === 'food' && item.calories)
    ? `<span class="card-calorie"><i class="fa-solid fa-fire-flame-curved" style="font-size:9px;margin-right:2px;"></i>${item.calories} Cal</span>`
    : '';

  const listInfo = isListView ? `
    <div class="list-info">
      <div class="card-title">${item.name}</div>
      <div class="card-desc">${item.desc||''}</div>
    </div>` : '';

  return `
    <article class="p-card" style="animation-delay:${idx*0.04}s">
      <div class="card-img-zone">
        ${imgContent}
        ${halalBadge}
        <span class="card-badge ${badgeCls}">${badgeTxt}</span>
        <button class="card-img-upload" type="button">
          <i class="fa-solid fa-camera"></i> Change Image
        </button>
        <input type="file" class="card-file-input" data-id="${item.id}" accept="image/*">
      </div>
      <div class="card-body">
        ${isListView ? listInfo : `
          <div class="card-cat-row">
            <div class="card-cat-tag">${m.label||item.cat}</div>
            ${calorieBadge}
          </div>
          <div class="card-title">${item.name}</div>
          <div class="card-desc">${item.desc||''}</div>
        `}
        <div class="card-footer">
          <div style="display:flex;flex-direction:column;gap:4px;">
            ${(item.price && item.currency) ? `
              <div class="card-price-badge">
                <i class="fa-solid fa-tag" style="font-size:9px;opacity:0.7;"></i>
                <span>${(CURRENCIES[item.currency]?.symbol || '') + parseFloat(item.price).toFixed(2)}</span>
                <span style="font-size:9px;opacity:0.75;">${item.currency}</span>
              </div>` : `<div class="card-price-badge card-price-unset"><i class="fa-solid fa-tag" style="font-size:9px;opacity:0.7;"></i> Set Price</div>`}
            ${item.bookingPeriod ? `<div style="font-size:10px;color:var(--amber);font-weight:600;display:flex;align-items:center;gap:3px;"><i class="fa-solid fa-clock" style="font-size:9px;"></i>${item.bookingPeriod}h before dep.</div>` : ''}
          </div>
          <div class="card-actions">
            <button class="c-action" data-toggle="${item.id}" title="${isActive?'Set Draft':'Set Active'}">
              <i class="fa-solid ${isActive?'fa-eye-slash':'fa-eye'}"></i>
            </button>
            <button class="c-action" data-edit="${item.id}" title="Edit">
              <i class="fa-solid fa-pen-to-square"></i>
            </button>
            <button class="c-action del" data-del="${item.id}" title="Delete">
              <i class="fa-solid fa-trash"></i>
            </button>
          </div>
        </div>
      </div>
    </article>`;
}

// ═══════════════════════════════════════════
//  DYNAMIC FIELDS
// ═══════════════════════════════════════════
function getDynFields(cat) {
  const cityPairsGrid = `
    <div class="modal-section">
      <div class="m-sec-title"><i class="fa-solid fa-routes"></i> Applicable City Pairs</div>
      <div style="display:flex;gap:8px;margin-bottom:12px;align-items:center;">
        <input type="text" id="d-cp-search" class="f-input" placeholder="Search city pairs..." style="flex:1;margin:0;" oninput="filterCityPairsModal()">
        <span class="cp_select_all" onclick="toggleAllCityPairsModal()" style="white-space:nowrap;">Select / Deselect All</span>
      </div>
      <div id="d-city-pairs-grid" style="display:grid;grid-template-columns:repeat(auto-fill,minmax(180px,1fr));gap:8px;max-height:200px;overflow-y:auto;border:1.5px solid #e2e8f0;border-radius:8px;padding:12px;background:#f8fafc;">
        ${CITY_PAIRS.map(cp => `
          <label style="display:flex;align-items:center;gap:8px;padding:8px;border:1.5px solid #e2e8f0;border-radius:6px;background:#fff;cursor:pointer;transition:all 0.15s;" class="d-cp-item" data-cp-id="${cp.id}">
            <input type="checkbox" class="d-cp-check" value="${cp.id}" style="accent-color:#1a5276;" />
            <div style="font-size:12px;">
              <div style="font-weight:600;color:#1a5276;">${cp.route}</div>
              <div style="font-size:11px;color:#64748b;">${cp.name}</div>
            </div>
          </label>
        `).join('')}
      </div>
    </div>`;

  const passengerTypesSection = `
    <div class="modal-section">
      <div class="m-sec-title"><i class="fa-solid fa-person"></i> Passenger Types</div>
      <div class="f-field">
        <label class="f-label">Applicable Passenger Type</label>
        <select class="f-select" id="d-passenger-type">
          <option value="">All Passengers</option>
          <option value="Adult">Adult</option>
          <option value="Child">Child</option>
          <option value="Infant">Infant</option>
          <option value="Hajj">Hajj Passenger</option>
          <option value="Maldivian">Maldivian Citizen</option>
        </select>
      </div>
    </div>`;

  const tierDiscountSection = `
    <div class="modal-section">
      <div class="m-sec-title"><i class="fa-solid fa-layer-group"></i> Tier Discount</div>
      <div class="fg-2">
        <div class="f-field">
          <label class="f-label">Loyalty Tier</label>
          <select class="f-select" id="d-tier">
            <option value="">None</option>
            <option value="Silver">Silver</option>
            <option value="Gold">Gold</option>
            <option value="Platinum">Platinum</option>
            <option value="Titanium">Titanium</option>
          </select>
        </div>
        <div class="f-field">
          <label class="f-label">Discount %</label>
          <input class="f-input" id="d-discount-pct" type="number" placeholder="e.g. 10" min="0" max="100" step="1">
        </div>
      </div>
    </div>`;

  if (cat==='baggage') return `
    <div class="modal-section">
      <div class="m-sec-title"><i class="fa-solid fa-suitcase-rolling"></i> Baggage Configuration</div>
      <div class="fg-3">
        <div class="f-field">
          <label class="f-label">Weight (kg) <span class="req">*</span></label>
          <select class="f-select" id="d-weight">
            <option value="">Select</option>
            ${[5,10,15,20,25].map(w=>`<option>${w} kg</option>`).join('')}
          </select>
        </div>
        <div class="f-field">
          <label class="f-label">Max Pieces / Pax</label>
          <select class="f-select" id="d-pieces">
            ${[1,2,3,4,5].map(p=>`<option>${p} piece${p>1?'s':''}</option>`).join('')}
          </select>
        </div>
        <div class="f-field">
          <label class="f-label">Route Type</label>
          <select class="f-select" id="d-route">
            <option>All Routes</option><option>Domestic</option><option>International</option>
          </select>
        </div>
      </div>
      <div style="margin-top:12px;">
        <div class="f-field">
          <label class="f-label"><i class="fa-solid fa-clock" style="color:var(--gold);margin-right:4px;"></i> Booking Period Before Departure (hours) <span class="req">*</span></label>
          <div>
            <input class="f-input" id="d-booking-period" type="number" placeholder="e.g. 24" min="1" step="1" style="max-width:160px;">
          </div>
          <div style="font-size:11px;color:var(--navy-muted);margin-top:4px;"><i class="fa-solid fa-circle-info" style="margin-right:3px;"></i>Number of hours before departure within which this product can be booked.</div>
        </div>
      </div>
    </div>
    ${cityPairsGrid}
    ${passengerTypesSection}
    ${tierDiscountSection}`;

  if (cat==='food') return `
    <div class="modal-section">
      <div class="m-sec-title"><i class="fa-solid fa-utensils"></i> Meal Configuration</div>
      <div class="fg-2">
        <div class="f-field">
          <label class="f-label">Meal Category <span class="req">*</span></label>
          <select class="f-select" id="d-mcat">
            <option value="">Select Category</option>
            ${FOOD_SUBCATS.filter(f=>f.code!=='ALL').map(f=>`<option value="${f.code}">${f.code} — ${f.label}</option>`).join('')}
          </select>
        </div>
        <div class="f-field">
          <label class="f-label">Meal Type</label>
          <select class="f-select" id="d-mtype">
            <option>Hot Meal</option><option>Cold Meal</option><option>Snack</option><option>Beverage</option>
          </select>
        </div>
      </div>
      <div class="fg-2" style="margin-top:12px;">
        <div class="f-field">
          <label class="f-label">Allergens</label>
          <input class="f-input" id="d-allerg" type="text" placeholder="e.g. Gluten, Nuts">
        </div>
        <div class="f-field">
          <label class="f-label">Calories (kcal)</label>
          <input class="f-input" id="d-cal" type="number" placeholder="e.g. 650">
        </div>
      </div>
      <div style="margin-top:12px;">
        <div class="f-field">
          <label class="f-label"><i class="fa-solid fa-clock" style="color:var(--gold);margin-right:4px;"></i> Booking Period Before Departure (hours) <span class="req">*</span></label>
          <div>
            <input class="f-input" id="d-booking-period" type="number" placeholder="e.g. 24" min="1" step="1" style="max-width:160px;">
          </div>
          <div style="font-size:11px;color:var(--navy-muted);margin-top:4px;"><i class="fa-solid fa-circle-info" style="margin-right:3px;"></i>Number of hours before departure within which this meal can be pre-ordered.</div>
        </div>
      </div>
    </div>
    ${cityPairsGrid}
    ${passengerTypesSection}
    ${tierDiscountSection}`;

  if (cat==='seat') return ``;

  if (cat==='gift') return `
    <div class="modal-section">
      <div class="m-sec-title"><i class="fa-solid fa-gift"></i> Gift Sub-Category</div>
      <div class="fg-2">
        <div class="f-field">
          <label class="f-label">Sub-Category <span class="req">*</span></label>
          <select class="f-select" id="d-gsub">
            <option value="">Select Sub-Category</option>
            ${GIFT_SUBCATS.filter(g=>g.code!=='ALL').map(g=>`<option value="${g.code}">${g.label}</option>`).join('')}
          </select>
        </div>
        <div class="f-field">
          <label class="f-label">Delivery Type</label>
          <select class="f-select" id="d-gdel">
            <option>Onboard Delivery</option><option>Pre-order</option><option>Counter Pick-up</option>
          </select>
        </div>
      </div>
      <div style="margin-top:12px;">
        <div class="f-field">
          <label class="f-label"><i class="fa-solid fa-clock" style="color:var(--gold);margin-right:4px;"></i> Booking Period Before Departure (hours) <span class="req">*</span></label>
          <div>
            <input class="f-input" id="d-booking-period" type="number" placeholder="e.g. 24" min="1" step="1" style="max-width:160px;">
          </div>
          <div style="font-size:11px;color:var(--navy-muted);margin-top:4px;"><i class="fa-solid fa-circle-info" style="margin-right:3px;"></i>Number of hours before departure within which this gift/retail item can be ordered.</div>
        </div>
      </div>
    </div>
    ${cityPairsGrid}
    ${passengerTypesSection}
    ${tierDiscountSection}`;

  if (cat==='priority') return `
    <div class="modal-section">
      <div class="m-sec-title"><i class="fa-solid fa-crown"></i> Priority Service Type</div>
      <div class="fg-2">
        <div class="f-field">
          <label class="f-label">Service Type <span class="req">*</span></label>
          <select class="f-select" id="d-pritype">
            <option>Priority Check-in</option><option>Priority Boarding</option>
            <option>Fast-Track Immigration</option><option>Fast-Track Security</option><option>Full Bundle</option>
          </select>
        </div>
        <div class="f-field">
          <label class="f-label">Applicable Airports</label>
          <input class="f-input" id="d-airports" type="text" placeholder="e.g. DAC, CGP, DXB">
        </div>
      </div>
      <div style="margin-top:12px;">
        <div class="f-field">
          <label class="f-label"><i class="fa-solid fa-clock" style="color:var(--gold);margin-right:4px;"></i> Booking Period Before Departure (hours) <span class="req">*</span></label>
          <div>
            <input class="f-input" id="d-booking-period" type="number" placeholder="e.g. 24" min="1" step="1" style="max-width:160px;">
          </div>
          <div style="font-size:11px;color:var(--navy-muted);margin-top:4px;"><i class="fa-solid fa-circle-info" style="margin-right:3px;"></i>Number of hours before departure within which this priority service can be purchased.</div>
        </div>
      </div>
    </div>`;

  if (cat==='wifi') return `
    <div class="modal-section">
      <div class="m-sec-title"><i class="fa-solid fa-wifi"></i> Wi-Fi Plan</div>
      <div class="fg-3">
        <div class="f-field">
          <label class="f-label">Duration</label>
          <select class="f-select" id="d-wdur"><option>1 Hour</option><option>3 Hours</option><option>Full Flight</option></select>
        </div>
        <div class="f-field">
          <label class="f-label">Data Limit</label>
          <input class="f-input" id="d-wdata" type="text" placeholder="e.g. 500MB or Unlimited">
        </div>
        <div class="f-field">
          <label class="f-label">Speed Tier</label>
          <select class="f-select" id="d-wspeed"><option>Basic Browsing</option><option>Standard</option><option>Premium / Streaming</option></select>
        </div>
      </div>
    </div>`;

  if (cat==='lounge') return `
    <div class="modal-section">
      <div class="m-sec-title"><i class="fa-solid fa-martini-glass"></i> Lounge Configuration</div>
      <div class="fg-2">
        <div class="f-field">
          <label class="f-label">Lounge Class</label>
          <select class="f-select" id="d-lclass"><option>Economy Lounge</option><option>Business Lounge</option><option>First Class</option><option>VIP Exclusive</option></select>
        </div>
        <div class="f-field">
          <label class="f-label">Access Duration</label>
          <select class="f-select" id="d-ldur"><option>Up to 3 Hours</option><option>Until Departure</option><option>Full Day</option></select>
        </div>
      </div>
    </div>`;

  if (cat==='insurance') return `
    <div class="modal-section">
      <div class="m-sec-title"><i class="fa-solid fa-shield-halved"></i> Insurance Plan</div>
      <div class="fg-2">
        <div class="f-field">
          <label class="f-label">Coverage Type</label>
          <select class="f-select" id="d-itype"><option>Basic</option><option>Standard</option><option>Comprehensive</option><option>Premium</option></select>
        </div>
        <div class="f-field">
          <label class="f-label">Coverage Scope</label>
          <select class="f-select" id="d-iscope"><option>Domestic</option><option>Regional</option><option>Worldwide</option></select>
        </div>
      </div>
    </div>`;

  return '';
}

// ═══════════════════════════════════════════
//  BIND UI
// ═══════════════════════════════════════════
function bindUI() {
  // Category nav
  document.querySelectorAll('#catNav .cat-btn').forEach(btn => btn.addEventListener('click', () => {
    document.querySelectorAll('#catNav .cat-btn').forEach(b=>b.classList.remove('active'));
    btn.classList.add('active');
    activeCat = btn.dataset.cat;
    activeFoodSub = 'ALL';
    activeGiftSub = 'ALL';
    renderGrid();
  }));

  // Search
  document.getElementById('searchInput').addEventListener('input', e => {
    searchQ = e.target.value; renderGrid();
  });

  // Status filter
  document.getElementById('statusFilter').addEventListener('change', e => {
    statusFilter = e.target.value; renderGrid();
  });

  // View toggle
  document.getElementById('vGrid').addEventListener('click', () => {
    isListView = false;
    document.getElementById('vGrid').classList.add('active');
    document.getElementById('vList').classList.remove('active');
    renderGrid();
  });
  document.getElementById('vList').addEventListener('click', () => {
    isListView = true;
    document.getElementById('vList').classList.add('active');
    document.getElementById('vGrid').classList.remove('active');
    renderGrid();
  });

  // ── Add Category ──
  const addCatModal = document.getElementById('addCatModal');
  const openAddCat = () => {
    document.getElementById('cat-name').value = '';
    document.getElementById('cat-icon').value = '';
    document.getElementById('cat-eyebrow').value = '';
    document.getElementById('cat-desc').value = '';
    addCatModal.classList.add('show');
    document.getElementById('cat-name').focus();
  };
  const closeAddCat = () => addCatModal.classList.remove('show');
  document.getElementById('addCategoryBtn').addEventListener('click', openAddCat);
  document.getElementById('closeAddCatModal').addEventListener('click', closeAddCat);
  document.getElementById('cancelAddCatBtn').addEventListener('click', closeAddCat);
  addCatModal.addEventListener('click', e => { if (e.target === addCatModal) closeAddCat(); });

  document.getElementById('saveAddCatBtn').addEventListener('click', () => {
    const name = document.getElementById('cat-name').value.trim();
    if (!name) { document.getElementById('cat-name').focus(); return; }
    let icon = document.getElementById('cat-icon').value.trim().replace(/^fa-solid\s+/, '');
    if (!icon) icon = 'fa-tag';
    if (!icon.startsWith('fa-')) icon = 'fa-' + icon;
    const eyebrow = document.getElementById('cat-eyebrow').value.trim() || name;
    const desc = document.getElementById('cat-desc').value.trim();

    // unique key derived from the name
    let base = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'category';
    let key = base, n = 2;
    while (CAT_META[key]) { key = base + '-' + n; n++; }

    CAT_META[key] = { label: name, icon: icon, eyebrow: eyebrow, sub: desc };

    // build and append the nav button
    const btn = document.createElement('button');
    btn.className = 'cat-btn';
    btn.dataset.cat = key;
    btn.innerHTML = `<span class="cat-ic"><i class="fa-solid ${icon}"></i></span> ${name} <span class="cat-count" id="cc-${key}">0</span>`;
    btn.addEventListener('click', () => {
      document.querySelectorAll('#catNav .cat-btn').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      activeCat = key;
      activeFoodSub = 'ALL';
      activeGiftSub = 'ALL';
      renderGrid();
    });
    document.getElementById('catNav').appendChild(btn);

    updateCounts();
    closeAddCat();
    toast(`Category "${name}" added`);
  });


  // Sidebar toggle
  const sidebarToggle = document.getElementById('sidebarToggle');
  if (sidebarToggle) {
    sidebarToggle.addEventListener('click', (e) => {
      e.preventDefault(); e.stopPropagation();
      const sidebar = document.getElementById('sidebar');
      const collapsed = sidebar.classList.toggle('collapsed');
      const icon = sidebarToggle.querySelector('i');
      icon.classList.toggle('fa-chevron-left', !collapsed);
      icon.classList.toggle('fa-chevron-right', collapsed);
      localStorage.setItem('sidebarCollapsed', collapsed);
    });
    if (localStorage.getItem('sidebarCollapsed') === 'true') {
      document.getElementById('sidebar').classList.add('collapsed');
      const icon = sidebarToggle.querySelector('i');
      icon.classList.replace('fa-chevron-left', 'fa-chevron-right');
    }
  }

  // Ancillary submenu toggle
  const ancillaryTrigger = document.getElementById('ancillaryTrigger');
  const expandIconBtn = document.getElementById('expandIconBtn');
  const ancillarySubmenuItems = document.getElementById('ancillarySubmenuItems');
  if (ancillaryTrigger && expandIconBtn) {
    expandIconBtn.addEventListener('click', function(e) {
      e.preventDefault(); e.stopPropagation();
      const expanded = ancillaryTrigger.getAttribute('aria-expanded') === 'true';
      ancillaryTrigger.setAttribute('aria-expanded', !expanded);
      ancillarySubmenuItems.classList.toggle('expanded', !expanded);
    });
  }

  // Admin button
  const adminButton = document.getElementById('adminButton');
  if (adminButton) {
    adminButton.addEventListener('click', function() {
      window.location.href = '../PSS Admin Module/homepage.html';
    });
  }

  // Open modal
  document.getElementById('openAddBtn').addEventListener('click', openAdd);
  const resetBtn = document.getElementById('resetDataBtn');
  if (resetBtn) resetBtn.addEventListener('click', () => {
    if (confirm('Reset all data to factory defaults? This will remove all your saved changes.')) {
      localStorage.removeItem(STORAGE_KEY);
      location.reload();
    }
  });
  document.getElementById('closeModal').addEventListener('click', closeModalFn);
  document.getElementById('cancelBtn').addEventListener('click', closeModalFn);
  document.getElementById('addModal').addEventListener('click', e => {
    if (e.target===document.getElementById('addModal')) closeModalFn();
  });

  // Category picker
  document.querySelectorAll('#modalCatGrid .m-cat-opt').forEach(opt => opt.addEventListener('click', () => {
    document.querySelectorAll('#modalCatGrid .m-cat-opt').forEach(o=>o.classList.remove('sel'));
    opt.classList.add('sel');
    document.getElementById('f-cat').value = opt.dataset.cat;
    document.getElementById('dynFields').innerHTML = getDynFields(opt.dataset.cat);
  }));

  // Tags dropdown toggle
  document.getElementById('tagsDropTrigger').addEventListener('click', e => {
    const menu = document.getElementById('tagsDropMenu');
    const trigger = document.getElementById('tagsDropTrigger');
    const isOpen = menu.classList.contains('open');
    if (!isOpen) { buildTagsDropdown(); }
    menu.classList.toggle('open', !isOpen);
    trigger.classList.toggle('open', !isOpen);
  });
  document.addEventListener('click', e => {
    const wrap = document.getElementById('tagsDropWrap');
    if (wrap && !wrap.contains(e.target)) {
      document.getElementById('tagsDropMenu').classList.remove('open');
      document.getElementById('tagsDropTrigger').classList.remove('open');
    }
  });

  // File upload
  document.getElementById('fileIn').addEventListener('change', e => {
    handleFiles(Array.from(e.target.files));
  });
  document.getElementById('uploadZone').addEventListener('dragover', e => {
    e.preventDefault();
    document.getElementById('uploadZone').style.borderColor = 'var(--gold)';
  });
  document.getElementById('uploadZone').addEventListener('dragleave', () => {
    document.getElementById('uploadZone').style.borderColor = '';
  });
  document.getElementById('uploadZone').addEventListener('drop', e => {
    e.preventDefault();
    document.getElementById('uploadZone').style.borderColor = '';
    handleFiles(Array.from(e.dataTransfer.files).filter(f=>f.type.startsWith('image/')));
  });

  // Save
  document.getElementById('saveBtn').addEventListener('click', () => saveItem('active'));
  document.getElementById('draftBtn').addEventListener('click', () => saveItem('draft'));
}

// ═══════════════════════════════════════════
//  MODAL OPEN / CLOSE
// ═══════════════════════════════════════════
function openAdd() {
  editingId = null; tags = []; uploadedImgs = [];
  document.getElementById('f-name').value = '';
  document.getElementById('f-code').value = '';
  document.getElementById('f-desc').value = '';
  document.getElementById('f-cat').value = '';
  document.getElementById('f-price').value = '';
  document.getElementById('f-currency').value = '';
  document.getElementById('dynFields').innerHTML = '';
  document.querySelectorAll('#modalCatGrid .m-cat-opt').forEach(o=>o.classList.remove('sel'));
  document.getElementById('sw-active').classList.add('on');
  document.getElementById('sw-featured').classList.remove('on');
  document.getElementById('sw-partial').classList.remove('on');
  renderTags(); renderImgPrev();
  document.getElementById('tagsDropMenu').classList.remove('open');
  document.getElementById('tagsDropTrigger').classList.remove('open');
  document.getElementById('modalTitle').textContent = 'Add New Ancillary';
  document.getElementById('addModal').classList.add('show');
  document.body.style.overflow = 'hidden';
}

function openEdit(id) {
  const item = data.find(d=>d.id===id); if (!item) return;
  editingId = id;
  tags = [...(item.tags||[])];
  uploadedImgs = [];
  document.getElementById('f-name').value = item.name;
  document.getElementById('f-code').value = item.code;
  document.getElementById('f-desc').value = item.desc||'';
  document.getElementById('f-cat').value  = item.cat;
  document.querySelectorAll('#modalCatGrid .m-cat-opt').forEach(o => {
    o.classList.toggle('sel', o.dataset.cat===item.cat);
  });
  document.getElementById('dynFields').innerHTML = getDynFields(item.cat);
  document.getElementById('f-price').value = item.price || '';
  document.getElementById('f-currency').value = item.currency || '';
  if (['baggage', 'food', 'gift', 'priority'].includes(item.cat)) {
    setTimeout(() => {
      loadApplicableCityPairs(item.applicableCityPairs);
      if (item.passengerType) {
        const ptEl = document.getElementById('d-passenger-type');
        if (ptEl) ptEl.value = item.passengerType;
      }
      if (item.tierDiscount) {
        const tierEl = document.getElementById('d-tier');
        const discEl = document.getElementById('d-discount-pct');
        if (tierEl) tierEl.value = item.tierDiscount.tier;
        if (discEl) discEl.value = item.tierDiscount.discount;
      }
      if (item.bookingPeriod) {
        const bpEl = document.getElementById('d-booking-period');
        if (bpEl) bpEl.value = item.bookingPeriod;
      }
    }, 100);
  }
  document.getElementById('sw-active').classList.toggle('on', item.status==='active');
  document.getElementById('sw-featured').classList.toggle('on', !!item.featured);
  document.getElementById('sw-partial').classList.remove('on');
  renderTags(); renderImgPrev();
  document.getElementById('tagsDropMenu').classList.remove('open');
  document.getElementById('tagsDropTrigger').classList.remove('open');
  document.getElementById('modalTitle').textContent = 'Edit Ancillary';
  document.getElementById('addModal').classList.add('show');
  document.body.style.overflow = 'hidden';
}

function closeModalFn() {
  document.getElementById('addModal').classList.remove('show');
  document.body.style.overflow = '';
}

// ═══════════════════════════════════════════
//  SAVE
// ═══════════════════════════════════════════
function saveItem(status) {
  const name = document.getElementById('f-name').value.trim();
  const code = document.getElementById('f-code').value.trim();
  const cat  = document.getElementById('f-cat').value;
  const desc = document.getElementById('f-desc').value.trim();
  const feat = document.getElementById('sw-featured').classList.contains('on');

  if (!name) { toast('Please enter a product name', 'err'); return; }
  if (!cat)  { toast('Please select a category',    'err'); return; }

  const m = CAT_META[cat] || {};
  const specs = buildSpecsFromDyn(cat);
  const existImg = editingId ? (data.find(d=>d.id===editingId)?.image||null) : null;
  const image = uploadedImgs.length > 0 ? uploadedImgs[0].src : existImg;

  let foodSub = undefined;
  let calories = undefined;
  if (cat==='food') {
    const el=document.getElementById('d-mcat'); if(el) foodSub=el.value;
    const calEl=document.getElementById('d-cal'); if(calEl && calEl.value) calories=calEl.value+'';
  }
  let giftSub = undefined;
  if (cat==='gift') { const el=document.getElementById('d-gsub'); if(el) giftSub=el.value; }

  let applicableCityPairs = undefined;
  let passengerType = undefined;
  let tierDiscount = undefined;
  if (['baggage', 'food', 'gift'].includes(cat)) {
    const selected = getSelectedCityPairs();
    if (selected.length > 0) applicableCityPairs = selected;
    const ptEl = document.getElementById('d-passenger-type');
    if (ptEl && ptEl.value) passengerType = ptEl.value;
    const tierEl = document.getElementById('d-tier');
    const discEl = document.getElementById('d-discount-pct');
    if (tierEl && tierEl.value && discEl && discEl.value) {
      tierDiscount = { tier: tierEl.value, discount: parseFloat(discEl.value) };
    }
  }

  let price = undefined;
  let currency = undefined;
  const priceEl = document.getElementById('f-price');
  const currEl = document.getElementById('f-currency');
  if (priceEl && priceEl.value) price = parseFloat(priceEl.value);
  if (currEl && currEl.value) currency = currEl.value;

  let bookingPeriod = undefined;
  const bpEl = document.getElementById('d-booking-period');
  if (bpEl && bpEl.value) bookingPeriod = parseInt(bpEl.value);

  const base = { cat, name, code:code||(cat.slice(0,3).toUpperCase()+'-'+Date.now().toString().slice(-4)),
    status, desc, tags:[...tags], featured:feat, specs, image, foodSub, giftSub, calories, applicableCityPairs, passengerType, tierDiscount, price, currency, bookingPeriod };

  if (editingId) {
    const i = data.findIndex(d=>d.id===editingId);
    if (i!==-1) data[i] = {...data[i], ...base};
    closeModalFn(); rebuildAll(); saveData(); toast(`"${name}" updated`);
  } else {
    data.push({id:Date.now(), ...base});
    closeModalFn(); rebuildAll(); saveData(); toast(`"${name}" added`);
  }
}

function buildSpecsFromDyn(cat) {
  const specs = [];
  const g = id => document.getElementById(id)?.value || '';
  if (cat==='baggage') {
    if (g('d-weight')) specs.push({i:'fa-weight-hanging', v:g('d-weight')});
    if (g('d-route'))  specs.push({i:'fa-plane', v:g('d-route')});
  } else if (cat==='food') {
    if (g('d-mcat'))  specs.push({i:'fa-utensils', v:g('d-mcat')});
    if (g('d-mtype')) specs.push({i:'fa-fire', v:g('d-mtype')});
  } else if (cat==='seat') {
    if (g('d-zone'))  specs.push({i:'fa-location-pin', v:g('d-zone')});
    if (g('d-pitch')) specs.push({i:'fa-arrows-up-down', v:g('d-pitch')+'″'});
  } else if (cat==='priority') {
    if (g('d-pritype')) specs.push({i:'fa-crown', v:g('d-pritype')});
  } else if (cat==='wifi') {
    if (g('d-wdur'))  specs.push({i:'fa-clock', v:g('d-wdur')});
    if (g('d-wdata')) specs.push({i:'fa-database', v:g('d-wdata')});
  }
  return specs.length ? specs : [{i:'fa-circle-check', v:'Available'}];
}

// ═══════════════════════════════════════════
//  APPLICABLE CITY PAIRS (MODAL)
// ═══════════════════════════════════════════
function getSelectedCityPairs() {
  const checks = document.querySelectorAll('.d-cp-check:checked');
  return Array.from(checks).map(c => c.value);
}

function filterCityPairsModal() {
  const search = document.getElementById('d-cp-search')?.value.toLowerCase() || '';
  const items = document.querySelectorAll('.d-cp-item');
  items.forEach(item => {
    const text = item.textContent.toLowerCase();
    item.style.display = search === '' || text.includes(search) ? '' : 'none';
  });
}

function toggleAllCityPairsModal() {
  const checks = document.querySelectorAll('.d-cp-check');
  const allChecked = Array.from(checks).every(c => c.checked);
  checks.forEach(c => c.checked = !allChecked);
}

function loadApplicableCityPairs(cityPairIds) {
  if (!cityPairIds) return;
  const checks = document.querySelectorAll('.d-cp-check');
  checks.forEach(c => {
    c.checked = cityPairIds.includes(c.value);
  });
}

// ═══════════════════════════════════════════
//  TAGS DROPDOWN
// ═══════════════════════════════════════════
function buildTagsDropdown() {
  const menu = document.getElementById('tagsDropMenu');
  if (!menu) return;
  menu.innerHTML = Object.entries(TAG_OPTIONS).map(([group, opts]) => `
    <div class="tag-opt-group">${group}</div>
    ${opts.map(t => `
      <label class="tag-opt ${tags.includes(t)?'selected':''}" data-tag="${t}">
        <input type="checkbox" ${tags.includes(t)?'checked':''} data-tag="${t}"> ${t}
      </label>`).join('')}
  `).join('');

  menu.querySelectorAll('input[type=checkbox]').forEach(cb => {
    cb.addEventListener('change', e => {
      e.stopPropagation();
      const t = cb.dataset.tag;
      if (cb.checked) { if (!tags.includes(t)) tags.push(t); }
      else { tags = tags.filter(x=>x!==t); }
      renderTags();
    });
  });
}

function renderTags() {
  const box = document.getElementById('tagsBox');
  const ph  = document.getElementById('tagsPlaceholder');
  if (!box) return;
  box.innerHTML = tags.map((t,i) => `
    <span class="tag-pill">${t}<button class="tag-pill-x" data-i="${i}">✕</button></span>`
  ).join('');
  box.querySelectorAll('.tag-pill-x').forEach(b => b.addEventListener('click', e => {
    e.stopPropagation();
    tags.splice(+b.dataset.i,1);
    renderTags();
    buildTagsDropdown();
  }));
  if (ph) ph.style.display = tags.length ? 'none' : '';
  // sync checkboxes
  document.querySelectorAll('#tagsDropMenu input[type=checkbox]').forEach(cb => {
    cb.checked = tags.includes(cb.dataset.tag);
    cb.closest('.tag-opt').classList.toggle('selected', cb.checked);
  });
}

// ═══════════════════════════════════════════
//  IMAGES
// ═══════════════════════════════════════════
function handleFiles(files) {
  files.forEach(f => {
    const r = new FileReader();
    r.onload = e => {
      // Store as data URL (represents file from Ancillary/images/ folder)
      uploadedImgs.push({ src: e.target.result, name: f.name, path: 'images/' + f.name });
      renderImgPrev();
    };
    r.readAsDataURL(f);
  });
}

function renderImgPrev() {
  const row = document.getElementById('imgPrevRow');
  row.innerHTML = uploadedImgs.map((img,i) => `
    <div class="img-prev-item">
      <img src="${img.src}" alt="${img.name}">
      <button class="img-prev-del" data-i="${i}">✕</button>
    </div>`).join('');
  row.querySelectorAll('.img-prev-del').forEach(b => b.addEventListener('click', () => {
    uploadedImgs.splice(+b.dataset.i,1); renderImgPrev();
  }));
}

// ═══════════════════════════════════════════
//  TOAST
// ═══════════════════════════════════════════
function toast(msg, type='ok') {
  const root = document.getElementById('toastRoot');
  const t = document.createElement('div');
  t.className = `toast ${type}`;
  t.innerHTML = `<i class="fa-solid ${type==='ok'?'fa-circle-check':'fa-circle-xmark'}"></i>${msg}`;
  root.appendChild(t);
  setTimeout(()=>{ t.style.transition='all .3s'; t.style.opacity='0'; t.style.transform='translateX(20px)'; setTimeout(()=>t.remove(),300); }, 3000);
}

// ══════════════════════════════════════════════════════════════
// SEAT MAP PRICING ENGINE (from Seat_Selection.html)
// ══════════════════════════════════════════════════════════════

const CITY_PAIRS = [
  {id:'DAC-DXB', route:'DAC → DXB', name:'Dhaka – Dubai',           active:true},
  {id:'DAC-KUL', route:'DAC → KUL', name:'Dhaka – Kuala Lumpur',    active:true},
  {id:'DAC-DOH', route:'DAC → DOH', name:'Dhaka – Doha',            active:true},
  {id:'DAC-MCT', route:'DAC → MCT', name:'Dhaka – Muscat',          active:false},
  {id:'DAC-KWI', route:'DAC → KWI', name:'Dhaka – Kuwait',          active:true},
  {id:'DAC-BAH', route:'DAC → BAH', name:'Dhaka – Bahrain',         active:false},
  {id:'DAC-SIN', route:'DAC → SIN', name:'Dhaka – Singapore',       active:true},
  {id:'DAC-BKK', route:'DAC → BKK', name:'Dhaka – Bangkok',         active:false},
  {id:'DAC-CGP', route:'DAC → CGP', name:'Dhaka – Chittagong',      active:true},
  {id:'DAC-CXB', route:'DAC → CXB', name:'Dhaka – Cox\'s Bazar',   active:true},
  {id:'DAC-ZYL', route:'DAC → ZYL', name:'Dhaka – Sylhet',          active:true},
  {id:'DAC-JSR', route:'DAC → JSR', name:'Dhaka – Jashore',         active:false},
];

const CURRENCIES = {
  USD: { symbol: '$', rate: 1.0, name: 'US Dollar' },
  BDT: { symbol: '৳', rate: 84.0, name: 'Bangladeshi Taka' },
  AED: { symbol: 'د.إ', rate: 3.67, name: 'UAE Dirham' },
  SAR: { symbol: '﷼', rate: 3.75, name: 'Saudi Riyal' },
  KWD: { symbol: 'd.ك', rate: 0.307, name: 'Kuwaiti Dinar' },
  QAR: { symbol: '﷼', rate: 3.64, name: 'Qatari Riyal' },
  THB: { symbol: '฿', rate: 35.5, name: 'Thai Baht' },
  MYR: { symbol: 'RM', rate: 4.42, name: 'Malaysian Ringgit' },
  INR: { symbol: '₹', rate: 83.2, name: 'Indian Rupee' },
  PKR: { symbol: '₨', rate: 278.0, name: 'Pakistani Rupee' },
  GBP: { symbol: '£', rate: 0.79, name: 'British Pound' },
  TRY: { symbol: '₺', rate: 32.5, name: 'Turkish Lira' },
};

let seatPrices    = {};
let selectedSeats = new Set();
const CURR_SYMBOLS = { BDT:'৳', USD:'$', AED:'AED ', MYR:'RM ' };

function getCurrSymbol() {
  return CURR_SYMBOLS[document.getElementById('seat_currency')?.value || 'BDT'] || '৳';
}
function updateCurrSymbol() {
  const el = document.querySelector('.price_pfx_big');
  if (el) el.textContent = getCurrSymbol();
}
function getTier(price) {
  if (price === 0)  return { cls:'tier_free', label:'Free',    labelBg:'#dcfce7', labelCol:'#166534' };
  if (price < 500)  return { cls:'tier_low',  label:'Low',     labelBg:'#dbeafe', labelCol:'#1d4ed8' };
  if (price < 1500) return { cls:'tier_mid',  label:'Mid',     labelBg:'#fef9c3', labelCol:'#854d0e' };
  if (price < 3000) return { cls:'tier_high', label:'High',    labelBg:'#ffedd5', labelCol:'#c2410c' };
  return               { cls:'tier_prem', label:'Premium', labelBg:'#f5f3ff', labelCol:'#6d28d9' };
}
function formatPriceLabel(price, currency) {
  const sym = CURR_SYMBOLS[currency] || '';
  if (price === 0) return '0';
  return price >= 1000 ? sym + (price/1000).toFixed(price%1000===0?0:1) + 'k' : sym + price;
}

function seatNotify(msg, type) {
  const m = {success:['#dcfce7','#86efac','#22543d','mdi-check-circle'],info:['#dbeafe','#93c5fd','#1e3a8a','mdi-information'],error:['#fee2e2','#fca5a5','#742a2a','mdi-alert-circle']}[type];
  const n = document.createElement('div');
  n.style.cssText=`position:fixed;top:75px;right:20px;background:${m[0]};border:1px solid ${m[1]};color:${m[2]};padding:12px 20px;border-radius:6px;font-size:12px;font-weight:600;z-index:9999;box-shadow:0 4px 14px rgba(0,0,0,0.12);animation:seat_slideIn 0.3s ease;display:flex;align-items:center;gap:8px;`;
  n.innerHTML=`<span class="mdi ${m[3]}"></span>${msg}`;
  document.body.appendChild(n);
  setTimeout(()=>{n.style.animation='seat_slideOut 0.3s ease';setTimeout(()=>n.remove(),300);},3500);
}

// ─── SEAT BUTTON BUILDER ──────────────────────────────────────
function makeSeat(seatId, isBiz, isExit) {
  const priceData  = seatPrices[seatId];
  const isSelected = selectedSeats.has(seatId);
  const tier       = priceData ? getTier(priceData.price) : null;
  const tierCls    = tier ? tier.cls : '';
  const sizeClass  = isBiz ? 'biz' : 'eco';

  const btn = document.createElement('button');
  btn.className = `seatb ${sizeClass} ${tierCls} ${isSelected ? 'selected' : ''} ${isExit ? 'exit_r' : ''}`;
  btn.dataset.seat = seatId;
  const passengerType = priceData?.passengerType || 'All';

  btn.onclick = () => toggleSeat(seatId);

  if (priceData) {
    const idSpan = document.createElement('span');
    idSpan.className = 'seat_lbl small';
    idSpan.textContent = seatId;
    btn.appendChild(idSpan);
    const priceSpan = document.createElement('span');
    priceSpan.className = 'seat_price_lbl';
    priceSpan.textContent = formatPriceLabel(priceData.price, priceData.currency);
    btn.appendChild(priceSpan);
  } else {
    const idSpan = document.createElement('span');
    idSpan.className = 'seat_lbl';
    idSpan.textContent = seatId;
    btn.appendChild(idSpan);
  }

  btn.addEventListener('mouseenter', (e) => showSeatTooltip(e, seatId, priceData));
  btn.addEventListener('mouseleave', hideSeatTooltip);
  return btn;
}

// ─── TOOLTIP ─────────────────────────────────────────────────
let tooltipEl = null;

/* Determine seat type info — returns label for header + surcharge details */
function getSeatTypeInfo(seatId) {
  const rowNum = parseInt(seatId);
  const col    = seatId.replace(/[0-9]/g, '').toUpperCase();

  // Business class: rows 1–6 on aircraft with biz cabin
  const isBizClass  = rowNum <= 6 && ['A','C','D','F','H','K'].includes(col);
  // Front economy rows (7–10 on 737, after biz galley)
  const isFrontRows = !isBizClass && rowNum >= 7 && rowNum <= 10;
  // Exit rows
  const isExitRow   = [11,12,13,19,20,35,36].includes(rowNum);
  // Bulkhead
  const isBulkhead  = (rowNum === 7 || rowNum === 8) && !isBizClass;
  // Window: A and last col of each group (F or K depending on aircraft config)
  const isWindow    = ['A','F','K'].includes(col);
  // Aisle: middle columns between seat groups
  const isAisle     = ['C','D','G','H'].includes(col);

  if (isBizClass) return {
    label: 'Business Class Seat',
    icon: '✦',
    color: '#1d4ed8', bg: '#eff6ff',
    chargeReason: 'VIP cabin — wider seat, premium dining & dedicated crew'
  };
  if (isExitRow && isWindow) return {
    label: 'Exit Row Window Seat',
    icon: '🚪',
    color: '#c2410c', bg: '#ffedd5',
    chargeReason: 'Extra legroom (38" pitch) + scenic window view'
  };
  if (isExitRow && isAisle) return {
    label: 'Exit Row Aisle Seat',
    icon: '🚪',
    color: '#c2410c', bg: '#ffedd5',
    chargeReason: 'Extra legroom (38" pitch) + easy aisle access'
  };
  if (isExitRow) return {
    label: 'Extra Legroom Seat',
    icon: '🚪',
    color: '#c2410c', bg: '#ffedd5',
    chargeReason: 'Exit row — up to 38" seat pitch, ideal for tall passengers'
  };
  if (isBulkhead && isWindow) return {
    label: 'Bulkhead Window Seat',
    icon: '🪑',
    color: '#d97706', bg: '#fffbeb',
    chargeReason: 'Bulkhead extra legroom + window view'
  };
  if (isBulkhead) return {
    label: 'Bulkhead Seat',
    icon: '🪑',
    color: '#d97706', bg: '#fffbeb',
    chargeReason: 'No seat in front — extra legroom, ideal for families'
  };
  if (isFrontRows && isWindow) return {
    label: 'Front Window Seat',
    icon: '⬆',
    color: '#7c3aed', bg: '#f5f3ff',
    chargeReason: 'Front cabin — board first, quieter zone + window view'
  };
  if (isFrontRows && isAisle) return {
    label: 'Front Aisle Seat',
    icon: '⬆',
    color: '#7c3aed', bg: '#f5f3ff',
    chargeReason: 'Front cabin — board first, easy aisle access'
  };
  if (isFrontRows) return {
    label: 'Front Cabin Seat',
    icon: '⬆',
    color: '#7c3aed', bg: '#f5f3ff',
    chargeReason: 'Front cabin — board & deplane first, quieter zone'
  };
  if (isWindow) return {
    label: 'Window Seat',
    icon: '🪟',
    color: '#059669', bg: '#f0fdf4',
    chargeReason: 'Guaranteed window view + wall to lean against'
  };
  if (isAisle) return {
    label: 'Aisle Seat',
    icon: '↔',
    color: '#0369a1', bg: '#f0f9ff',
    chargeReason: 'Easy aisle access — no climbing over other passengers'
  };
  return {
    label: 'Standard Seat',
    icon: '○',
    color: '#64748b', bg: '#f1f5f9',
    chargeReason: null  // null = no extra charge
  };
}

function showSeatTooltip(e, seatId, priceData) {
  if (!tooltipEl) {
    tooltipEl = document.createElement('div');
    tooltipEl.className = 'seat_tooltip';
    document.body.appendChild(tooltipEl);
  }
  
  // Collect all prices + remarks for this seat
  const allPricesForSeat = [];
  let seatRemarks = '';
  Object.entries(seatPrices).forEach(([sid, data]) => {
    if (sid === seatId) {
      allPricesForSeat.push({ type: data.passengerType || 'All', price: data.price, currency: data.currency });
      if (data.remarks) seatRemarks = data.remarks;
    }
  });

  const seatInfo = getSeatTypeInfo(seatId);

  // ── Header: seatId + seat type label ──────────────────────────
  const headerHtml = `
    <div style="display:flex;align-items:center;gap:8px;margin-bottom:9px;padding-bottom:9px;border-bottom:1px solid #e2e8f0;">
      <div class="seat_tooltip_id">${seatId}</div>
      <div>
        <div style="font-size:12px;font-weight:800;color:#1e293b;line-height:1.2;">${seatId} — ${seatInfo.label}</div>
        <div style="display:inline-flex;align-items:center;gap:3px;margin-top:3px;background:${seatInfo.bg};color:${seatInfo.color};border-radius:4px;padding:1px 7px;font-size:9.5px;font-weight:700;">${seatInfo.icon}&nbsp;${seatInfo.label}</div>
      </div>
    </div>`;

  // ── Pricing rows ──────────────────────────────────────────────
  let priceContent = '';
  if (allPricesForSeat.length > 0) {
    priceContent = `<div style="font-weight:700;font-size:10px;color:#64748b;text-transform:uppercase;letter-spacing:0.5px;margin-bottom:5px;">Pricing</div>`;
    allPricesForSeat.forEach(p => {
      const pSym = CURR_SYMBOLS[p.currency] || '';
      const isExtraCharge = p.price > 0;
      priceContent += `<div style="font-size:11px;color:${isExtraCharge?'#c2410c':'#059669'};margin-bottom:3px;display:flex;align-items:center;gap:4px;">
        <span style="font-size:8px;">${isExtraCharge?'●':'○'}</span>
        <strong>${p.type}:</strong>&nbsp;${isExtraCharge ? pSym+p.price.toLocaleString() : '<span style="font-weight:700;">FREE</span>'}
      </div>`;
    });
  } else {
    priceContent = `<div style="font-size:10px;color:#94a3b8;font-style:italic;">No price assigned yet</div>`;
  }

  // ── Remarks — ONLY show when admin has entered a remark ───────
  let remarksHtml = '';
  if (seatRemarks) {
    remarksHtml = `
      <div style="margin-top:8px;padding-top:8px;border-top:1px solid #e2e8f0;">
        <div style="font-weight:700;font-size:10px;color:#64748b;text-transform:uppercase;letter-spacing:0.5px;margin-bottom:4px;">Remarks</div>
        <div style="display:flex;align-items:flex-start;gap:5px;background:#fff7ed;border:1px solid #fed7aa;border-radius:6px;padding:6px 8px;">
          <span style="color:#ea580c;font-size:11px;flex-shrink:0;margin-top:1px;">💬</span>
          <div style="font-size:10.5px;color:#7c2d12;font-weight:600;line-height:1.5;">${seatRemarks}</div>
        </div>
      </div>`;
  }

  tooltipEl.innerHTML = `${headerHtml}${priceContent}${remarksHtml}`;
  tooltipEl.style.display = 'block';
  moveSeatTooltip(e);
}
function hideSeatTooltip() { if (tooltipEl) tooltipEl.style.display = 'none'; }
function moveSeatTooltip(e) {
  if (!tooltipEl) return;
  const pw = 280, ph = 160;
  const vw = window.innerWidth, vh = window.innerHeight;
  let x = e.clientX + 14, y = e.clientY - 40;
  if (x + pw > vw - 8) x = e.clientX - pw - 14;
  if (y + ph > vh - 8) y = vh - ph - 8;
  if (y < 8) y = 8;
  tooltipEl.style.left = x + 'px';
  tooltipEl.style.top  = y + 'px';
}

// ─── AIRCRAFT CONFIG ──────────────────────────────────────────
const AIRCRAFT_CONFIG = {
  b738:      { label:'Boeing 737-800',           seats:'189 seats · 2 cabins', zones:[{bg:'#eff6ff',col:'#1d4ed8',label:'Z1 Biz'},{bg:'#f0fdf4',col:'#059669',label:'Z2'},{bg:'#fffbeb',col:'#d97706',label:'Z3'},{bg:'#f5f3ff',col:'#7c3aed',label:'Z4'}] },
  dh8q:      { label:'De Havilland Dash 8-Q400', seats:'78 seats · 1 cabin',   zones:[{bg:'#f0fdf4',col:'#059669',label:'Z1 Front'},{bg:'#fffbeb',col:'#d97706',label:'Z2 Rear'}] },
  atr726:    { label:'ATR 72-600',               seats:'70 seats · 1 cabin',   zones:[{bg:'#f0fdf4',col:'#059669',label:'Z1 Front'},{bg:'#fffbeb',col:'#d97706',label:'Z2 Rear'}] },
  a330s2ala: { label:'Airbus A330-300 S2 ALA',   seats:'290 seats · 2 cabins', zones:[{bg:'#eff6ff',col:'#1d4ed8',label:'Z1 Biz'},{bg:'#f0fdf4',col:'#059669',label:'Z2'},{bg:'#fffbeb',col:'#d97706',label:'Z3'},{bg:'#f5f3ff',col:'#7c3aed',label:'Z4'}] }
};
const allSeatPrices = { b738:{}, dh8q:{}, atr726:{}, a330s2ala:{} };
let currentAircraft = 'b738';

function onAircraftChange(type) {
  allSeatPrices[currentAircraft] = Object.assign({}, seatPrices);
  currentAircraft = type;
  Object.keys(seatPrices).forEach(k => delete seatPrices[k]);
  Object.assign(seatPrices, allSeatPrices[type] || {});
  selectedSeats.clear();
  const cfg = AIRCRAFT_CONFIG[type];
  document.getElementById('aircraft_title_label').textContent = cfg.label;
  document.getElementById('aircraft_seats_label').textContent = cfg.seats;
  const zb = document.getElementById('zone_badges');
  zb.innerHTML = '<span style="font-size:11px;font-weight:600;color:#64748b;">Zone:</span>' +
    cfg.zones.map(z=>`<span style="background:${z.bg};color:${z.col};border-radius:4px;padding:2px 8px;font-size:11px;font-weight:700;">${z.label}</span>`).join('');
  
  // Adjust zoom level for larger aircraft in horizontal mode
  const inner = document.getElementById('seat_map_inner');
  if (inner && currentSeatView === 'horizontal') {
    if (type === 'a330s2ala') {
      inner.classList.add('scale-normal');
    } else {
      inner.classList.remove('scale-normal');
    }
  }
  
  updateSelectedUI(); updateSummaryTable(); renderSeatMap();
}

// ─── B737 LAYOUT ──────────────────────────────────────────────
function renderSeatMap() {
  const wrap = document.getElementById('seat_map_inner');
  if (!wrap) return;
  wrap.innerHTML = '';

  // Both vertical and horizontal modes use the same vertical layout
  // CSS rotation is applied for horizontal mode
  wrap.classList.remove('horiz_mode');
  if (currentSeatView === 'horizontal') {
    wrap.classList.add('horiz_mode');
  }

  // Render vertical layout for all aircraft types
  if (currentAircraft === 'dh8q')      { renderDH8QMap(wrap); return; }
  if (currentAircraft === 'atr726')    { renderATR726Map(wrap); return; }
  if (currentAircraft === 'a330s2ala') { renderA330Map(wrap); return; }

  // Default: B737 layout
  const fuselage = document.createElement('div');
  fuselage.className = 'fuselage';
  fuselage.innerHTML = `
    <div class="cockpit_windows">
      <svg width="188" height="116" viewBox="0 0 125 77" fill="none" xmlns="http://www.w3.org/2000/svg">
        <path d="M63.6313 21.9184V0.918373L96.1313 21.9184L91.6313 36.9184L63.6313 21.9184Z" fill="#1E293B"/>
        <path d="M93.6313 38.9184L98.6313 23.4184C104.231 29.0184 111.631 43.7517 114.631 50.4184H98.6313L93.6313 38.9184Z" fill="#334155"/>
        <path d="M114.631 53.9184H101.631C103.298 58.7517 107.031 68.9184 108.631 70.9184C110.231 72.9184 113.298 75.085 114.631 75.9184H124.131C122.531 69.1184 117.131 58.4184 114.631 53.9184Z" fill="#475569"/>
        <path d="M61.1313 21.9184V0.918373L28.6313 21.9184L33.1313 36.9184L61.1313 21.9184Z" fill="#1E293B"/>
        <path d="M31.1313 38.9184L26.1313 23.4184C20.5313 29.0184 13.1313 43.7517 10.1313 50.4184H26.1313L31.1313 38.9184Z" fill="#334155"/>
        <path d="M10.1313 53.9184H23.1313C21.4646 58.7517 17.7313 68.9184 16.1313 70.9184C14.5313 72.9184 11.4646 75.085 10.1313 75.9184H0.631302C2.2313 69.1184 7.6313 58.4184 10.1313 53.9184Z" fill="#475569"/>
      </svg>
    </div>

    <!-- Front exits -->
    <div class="exit_marker exit_top_l">
      <div class="exit_btn"><svg width="10" height="10" viewBox="0 0 10 10"><path d="M8 5H2M2 5L5 2M2 5L5 8" stroke="white" stroke-width="2" stroke-linecap="round"/></svg></div>
      <span class="exit_label">EXIT</span>
    </div>
    <div class="exit_marker exit_top_r">
      <div class="exit_btn"><svg width="10" height="10" viewBox="0 0 10 10"><path d="M2 5H8M8 5L5 2M8 5L5 8" stroke="white" stroke-width="2" stroke-linecap="round"/></svg></div>
      <span class="exit_label">EXIT</span>
    </div>`;

  const bizSection = document.createElement('div');
  bizSection.className = 'cabin_section';
  bizSection.innerHTML = `<div class="cabin_header biz">
    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>
    Business Class
  </div>`;

  const bizZoneWrap = document.createElement('div');
  bizZoneWrap.className = 'zone_wrap';
  bizZoneWrap.style.cssText = 'padding-right:24px;';
  const bizStripe = document.createElement('div');
  bizStripe.className = 'zone_stripe';
  bizStripe.style.cssText = 'background:#60a5fa;';
  const bizZLabel = document.createElement('div');
  bizZLabel.className = 'zone_label';
  bizZLabel.style.cssText = 'background:#2563eb;';
  bizZLabel.textContent = 'Z1';
  bizZoneWrap.appendChild(bizStripe);
  bizZoneWrap.appendChild(bizZLabel);

  [1, 2].forEach(rowNum => {
    const row = document.createElement('div');
    row.className = 'seat_row biz_row';
    const grpLeft = document.createElement('div');
    grpLeft.className = 'seat_group biz';
    grpLeft.appendChild(makeSeat(`${rowNum}A`, true, false));
    grpLeft.appendChild(makeSeat(`${rowNum}C`, true, false));
    const rowLbl = document.createElement('div');
    rowLbl.className = 'row_num';
    rowLbl.textContent = rowNum;
    const grpRight = document.createElement('div');
    grpRight.className = 'seat_group biz';
    grpRight.appendChild(makeSeat(`${rowNum}D`, true, false));
    grpRight.appendChild(makeSeat(`${rowNum}F`, true, false));
    row.appendChild(grpLeft); row.appendChild(rowLbl); row.appendChild(grpRight);
    bizZoneWrap.appendChild(row);
  });
  bizSection.appendChild(bizZoneWrap);
  fuselage.appendChild(bizSection);

  const galley = document.createElement('div');
  galley.className = 'galley_bar';
  galley.innerHTML = `<div class="galley_group"><div class="galley_item">GAL</div><div class="galley_item">LAV</div></div><div class="galley_group"><div class="galley_item">LAV</div></div>`;
  fuselage.appendChild(galley);

  const ecoSection = document.createElement('div');
  ecoSection.className = 'cabin_section';
  ecoSection.style.position = 'relative';
  ecoSection.innerHTML = `<div class="cabin_header">
    <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>
    Economy Class
  </div>`;

  const wingL = document.createElement('div');
  wingL.className = 'wing_left';
  wingL.style.cssText = 'top:180px;height:340px;';
  wingL.innerHTML = `<span class="wing_text" style="-webkit-writing-mode:vertical-rl;writing-mode:vertical-rl;transform:rotate(180deg)">WING</span>`;
  const wingR = document.createElement('div');
  wingR.className = 'wing_right';
  wingR.style.cssText = 'top:180px;height:340px;';
  wingR.innerHTML = `<span class="wing_text" style="-webkit-writing-mode:vertical-rl;writing-mode:vertical-rl;">WING</span>`;
  ecoSection.appendChild(wingL);
  ecoSection.appendChild(wingR);

  const ECO_ZONES = [
    { id:'2', start:6,  end:16, color:'#34d399', labelBg:'#059669', bg:'rgba(52,211,153,0.06)' },
    { id:'3', start:17, end:23, color:'#fbbf24', labelBg:'#d97706', bg:'rgba(251,191,36,0.06)'  },
    { id:'4', start:24, end:31, color:'#a78bfa', labelBg:'#7c3aed', bg:'rgba(167,139,250,0.06)' },
  ];
  const EXIT_ROWS = new Set([14, 15]);
  const SKIP_ROW  = 13;

  ECO_ZONES.forEach(zone => {
    const zoneWrap = document.createElement('div');
    zoneWrap.className = 'zone_wrap';
    zoneWrap.style.cssText = 'padding-right:14px;margin-bottom:2px;';
    const bg = document.createElement('div'); bg.className = 'zone_bg'; bg.style.cssText = `background:${zone.bg};`; zoneWrap.appendChild(bg);
    const stripe = document.createElement('div'); stripe.className = 'zone_stripe'; stripe.style.cssText = `background:${zone.color};`; zoneWrap.appendChild(stripe);
    const zlbl = document.createElement('div'); zlbl.className = 'zone_label'; zlbl.style.cssText = `background:${zone.labelBg};`; zlbl.textContent = `Z${zone.id}`; zoneWrap.appendChild(zlbl);

    for (let rowNum = zone.start; rowNum <= zone.end; rowNum++) {
      if (rowNum === SKIP_ROW) continue;
      const isExit = EXIT_ROWS.has(rowNum);
      const hasGapBelow = rowNum === 12 || rowNum === 14;
      const rowCls = isExit ? 'exit_row' : (hasGapBelow ? 'exit_row' : 'eco_row');

      const row = document.createElement('div');
      row.className = `seat_row ${rowCls}`;
      row.style.position = 'relative';

      if (isExit) {
        const el = document.createElement('div');
        el.style.cssText = 'position:absolute;left:-36px;top:50%;transform:translateY(-50%);width:16px;height:16px;background:#dc2626;border-radius:50%;border:2px solid #fff;display:flex;align-items:center;justify-content:center;z-index:40;';
        el.innerHTML = `<svg width="8" height="8" viewBox="0 0 10 10"><path d="M8 5H2M2 5L5 2M2 5L5 8" stroke="white" stroke-width="2.5" stroke-linecap="round"/></svg>`;
        row.appendChild(el);
        const er = document.createElement('div');
        er.style.cssText = 'position:absolute;right:-36px;top:50%;transform:translateY(-50%);width:16px;height:16px;background:#dc2626;border-radius:50%;border:2px solid #fff;display:flex;align-items:center;justify-content:center;z-index:40;';
        er.innerHTML = `<svg width="8" height="8" viewBox="0 0 10 10"><path d="M2 5H8M8 5L5 2M8 5L5 8" stroke="white" stroke-width="2.5" stroke-linecap="round"/></svg>`;
        row.appendChild(er);
      }

      const grpL = document.createElement('div'); grpL.className = 'seat_group';
      ['A','B','C'].forEach(col => grpL.appendChild(makeSeat(`${rowNum}${col}`, false, isExit)));
      const rowLbl = document.createElement('div'); rowLbl.className = 'row_num'; rowLbl.textContent = rowNum;
      const grpR = document.createElement('div'); grpR.className = 'seat_group';
      ['D','E','F'].forEach(col => grpR.appendChild(makeSeat(`${rowNum}${col}`, false, isExit)));

      row.appendChild(grpL); row.appendChild(rowLbl); row.appendChild(grpR);
      zoneWrap.appendChild(row);
    }
    ecoSection.appendChild(zoneWrap);
  });

  fuselage.appendChild(ecoSection);

  const rearExits = document.createElement('div');
  rearExits.style.cssText = 'position:relative;width:100%;height:40px;margin-top:8px;';
  rearExits.innerHTML = `
    <div class="exit_marker exit_bot_l" style="top:8px;"><span class="exit_label">EXIT</span><div class="exit_btn"><svg width="10" height="10" viewBox="0 0 10 10"><path d="M8 5H2M2 5L5 2M2 5L5 8" stroke="white" stroke-width="2" stroke-linecap="round"/></svg></div></div>
    <div class="exit_marker exit_bot_r" style="top:8px;"><span class="exit_label">EXIT</span><div class="exit_btn"><svg width="10" height="10" viewBox="0 0 10 10"><path d="M2 5H8M8 5L5 2M8 5L5 8" stroke="white" stroke-width="2" stroke-linecap="round"/></svg></div></div>`;
  fuselage.appendChild(rearExits);

  const tail = document.createElement('div');
  tail.className = 'tail_section';
  tail.innerHTML = `<div class="galley_group"><div class="galley_item">LAV</div></div><div class="galley_group"><div class="galley_item">GAL</div></div><div class="galley_group"><div class="galley_item">LAV</div></div>`;
  fuselage.appendChild(tail);

  wrap.appendChild(fuselage);
}

// ─── DE HAVILLAND DASH 8-Q400 ─────────────────────────────────
function renderDH8QMap(wrap) {
  const fuselage = document.createElement('div');
  fuselage.className = 'fuselage';
  fuselage.style.cssText = 'width:240px;min-height:700px;padding-top:160px;border-top-left-radius:50% 300px;border-top-right-radius:50% 300px;';
  fuselage.innerHTML = `
    <div class="cockpit_windows" style="top:10px;">
      <svg width="160" height="100" viewBox="0 0 100 62" fill="none" xmlns="http://www.w3.org/2000/svg">
        <path d="M50 3 L76 20 L72 32 L50 20Z" fill="#1E293B"/>
        <path d="M73 33 L78 20C83 26 89 38 91 44H77Z" fill="#334155"/>
        <path d="M91 47H79C80 51 82 55 84 56H93C92 52 91 49 91 47Z" fill="#475569"/>
        <path d="M50 3 L24 20 L28 32 L50 20Z" fill="#1E293B"/>
        <path d="M27 33 L22 20C17 26 11 38 9 44H23Z" fill="#334155"/>
        <path d="M9 47H21C20 51 18 55 16 56H7C8 52 9 49 9 47Z" fill="#475569"/>
      </svg>
    </div>
    <div class="exit_marker exit_top_l" style="top:190px;"><div class="exit_btn"><svg width="10" height="10" viewBox="0 0 10 10"><path d="M8 5H2M2 5L5 2M2 5L5 8" stroke="white" stroke-width="2" stroke-linecap="round"/></svg></div><span class="exit_label">EXIT</span></div>
    <div class="exit_marker exit_top_r" style="top:190px;"><div class="exit_btn"><svg width="10" height="10" viewBox="0 0 10 10"><path d="M2 5H8M8 5L5 2M8 5L5 8" stroke="white" stroke-width="2" stroke-linecap="round"/></svg></div><span class="exit_label">EXIT</span></div>`;

  const ecoSection = document.createElement('div');
  ecoSection.className = 'cabin_section';
  ecoSection.style.position = 'relative';
  ecoSection.innerHTML = `<div class="cabin_header" style="color:#374151;">
    <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/></svg>
    Economy Class (78 Seats)
  </div>`;

  const wingL2 = document.createElement('div'); wingL2.className = 'wing_left'; wingL2.style.cssText = 'top:100px;height:210px;';
  wingL2.innerHTML = `<span class="wing_text" style="-webkit-writing-mode:vertical-rl;writing-mode:vertical-rl;transform:rotate(180deg)">WING</span>`;
  const wingR2 = document.createElement('div'); wingR2.className = 'wing_right'; wingR2.style.cssText = 'top:100px;height:210px;';
  wingR2.innerHTML = `<span class="wing_text" style="-webkit-writing-mode:vertical-rl;writing-mode:vertical-rl;">WING</span>`;
  ecoSection.appendChild(wingL2); ecoSection.appendChild(wingR2);

  const DH8Q_ZONES = [
    { id:'1', start:1,  end:10, color:'#34d399', labelBg:'#059669', bg:'rgba(52,211,153,0.06)' },
    { id:'2', start:11, end:20, color:'#fbbf24', labelBg:'#d97706', bg:'rgba(251,191,36,0.06)' },
  ];
  const DH8Q_EXIT_ROWS = new Set([12, 13]);
  const DH8Q_SKIP_ROW  = 13;

  DH8Q_ZONES.forEach(zone => {
    const zoneWrap = document.createElement('div'); zoneWrap.className = 'zone_wrap'; zoneWrap.style.cssText = 'padding-right:14px;margin-bottom:2px;';
    const bg2 = document.createElement('div'); bg2.className = 'zone_bg'; bg2.style.cssText = `background:${zone.bg};`; zoneWrap.appendChild(bg2);
    const stripe2 = document.createElement('div'); stripe2.className = 'zone_stripe'; stripe2.style.cssText = `background:${zone.color};`; zoneWrap.appendChild(stripe2);
    const zlbl2 = document.createElement('div'); zlbl2.className = 'zone_label'; zlbl2.style.cssText = `background:${zone.labelBg};`; zlbl2.textContent = `Z${zone.id}`; zoneWrap.appendChild(zlbl2);

    for (let rowNum = zone.start; rowNum <= zone.end; rowNum++) {
      if (rowNum === DH8Q_SKIP_ROW) continue;
      const isExit = DH8Q_EXIT_ROWS.has(rowNum);
      const row = document.createElement('div');
      row.className = `seat_row ${isExit ? 'exit_row' : 'eco_row'}`;
      row.style.position = 'relative';
      if (isExit) {
        const el = document.createElement('div'); el.style.cssText = 'position:absolute;left:-36px;top:50%;transform:translateY(-50%);width:16px;height:16px;background:#dc2626;border-radius:50%;border:2px solid #fff;display:flex;align-items:center;justify-content:center;z-index:40;';
        el.innerHTML = `<svg width="8" height="8" viewBox="0 0 10 10"><path d="M8 5H2M2 5L5 2M2 5L5 8" stroke="white" stroke-width="2.5" stroke-linecap="round"/></svg>`; row.appendChild(el);
        const er = document.createElement('div'); er.style.cssText = 'position:absolute;right:-36px;top:50%;transform:translateY(-50%);width:16px;height:16px;background:#dc2626;border-radius:50%;border:2px solid #fff;display:flex;align-items:center;justify-content:center;z-index:40;';
        er.innerHTML = `<svg width="8" height="8" viewBox="0 0 10 10"><path d="M2 5H8M8 5L5 2M8 5L5 8" stroke="white" stroke-width="2.5" stroke-linecap="round"/></svg>`; row.appendChild(er);
      }
      const grpL2 = document.createElement('div'); grpL2.className = 'seat_group';
      grpL2.appendChild(makeSeat(`${rowNum}A`, false, isExit)); grpL2.appendChild(makeSeat(`${rowNum}B`, false, isExit));
      const rowLbl2 = document.createElement('div'); rowLbl2.className = 'row_num'; rowLbl2.textContent = rowNum;
      const grpR2 = document.createElement('div'); grpR2.className = 'seat_group';
      grpR2.appendChild(makeSeat(`${rowNum}C`, false, isExit)); grpR2.appendChild(makeSeat(`${rowNum}D`, false, isExit));
      row.appendChild(grpL2); row.appendChild(rowLbl2); row.appendChild(grpR2);
      zoneWrap.appendChild(row);
    }
    ecoSection.appendChild(zoneWrap);
  });

  fuselage.appendChild(ecoSection);
  const tailGalley2 = document.createElement('div'); tailGalley2.className = 'galley_bar';
  tailGalley2.innerHTML = `<div class="galley_group"><div class="galley_item">LAV</div></div><div class="galley_group"><div class="galley_item">GAL</div></div>`;
  fuselage.appendChild(tailGalley2);
  const rearExits2 = document.createElement('div'); rearExits2.style.cssText = 'position:relative;width:100%;height:40px;margin-top:8px;';
  rearExits2.innerHTML = `<div class="exit_marker exit_bot_l" style="top:8px;"><span class="exit_label">EXIT</span><div class="exit_btn"><svg width="10" height="10" viewBox="0 0 10 10"><path d="M8 5H2M2 5L5 2M2 5L5 8" stroke="white" stroke-width="2" stroke-linecap="round"/></svg></div></div><div class="exit_marker exit_bot_r" style="top:8px;"><span class="exit_label">EXIT</span><div class="exit_btn"><svg width="10" height="10" viewBox="0 0 10 10"><path d="M2 5H8M8 5L5 2M8 5L5 8" stroke="white" stroke-width="2" stroke-linecap="round"/></svg></div></div>`;
  fuselage.appendChild(rearExits2);
  const tail2 = document.createElement('div'); tail2.className = 'tail_section';
  tail2.innerHTML = `<div class="galley_group"><div class="galley_item">LAV</div></div><div class="galley_group"><div class="galley_item">GAL</div></div>`;
  fuselage.appendChild(tail2);
  wrap.appendChild(fuselage);
}

// ─── ATR 72-600 ───────────────────────────────────────────────
function renderATR726Map(wrap) {
  const fuselage = document.createElement('div');
  fuselage.className = 'fuselage';
  fuselage.style.cssText = 'width:240px;min-height:700px;padding-top:160px;border-top-left-radius:50% 300px;border-top-right-radius:50% 300px;';
  fuselage.innerHTML = `
    <div class="cockpit_windows" style="top:10px;">
      <svg width="160" height="100" viewBox="0 0 100 62" fill="none" xmlns="http://www.w3.org/2000/svg">
        <path d="M50 3 L76 20 L72 32 L50 20Z" fill="#1E293B"/>
        <path d="M73 33 L78 20C83 26 89 38 91 44H77Z" fill="#334155"/>
        <path d="M91 47H79C80 51 82 55 84 56H93C92 52 91 49 91 47Z" fill="#475569"/>
        <path d="M50 3 L24 20 L28 32 L50 20Z" fill="#1E293B"/>
        <path d="M27 33 L22 20C17 26 11 38 9 44H23Z" fill="#334155"/>
        <path d="M9 47H21C20 51 18 55 16 56H7C8 52 9 49 9 47Z" fill="#475569"/>
      </svg>
    </div>
    <div class="exit_marker exit_top_l" style="top:190px;"><div class="exit_btn"><svg width="10" height="10" viewBox="0 0 10 10"><path d="M8 5H2M2 5L5 2M2 5L5 8" stroke="white" stroke-width="2" stroke-linecap="round"/></svg></div><span class="exit_label">EXIT</span></div>
    <div class="exit_marker exit_top_r" style="top:190px;"><div class="exit_btn"><svg width="10" height="10" viewBox="0 0 10 10"><path d="M2 5H8M8 5L5 2M8 5L5 8" stroke="white" stroke-width="2" stroke-linecap="round"/></svg></div><span class="exit_label">EXIT</span></div>`;

  const ecoSection3 = document.createElement('div'); ecoSection3.className = 'cabin_section'; ecoSection3.style.position = 'relative';
  ecoSection3.innerHTML = `<div class="cabin_header" style="color:#374151;"><svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/></svg> Economy Class (70 Seats)</div>`;

  const wingL3 = document.createElement('div'); wingL3.className = 'wing_left'; wingL3.style.cssText = 'top:120px;height:210px;';
  wingL3.innerHTML = `<span class="wing_text" style="-webkit-writing-mode:vertical-rl;writing-mode:vertical-rl;transform:rotate(180deg)">WING</span>`;
  const wingR3 = document.createElement('div'); wingR3.className = 'wing_right'; wingR3.style.cssText = 'top:120px;height:210px;';
  wingR3.innerHTML = `<span class="wing_text" style="-webkit-writing-mode:vertical-rl;writing-mode:vertical-rl;">WING</span>`;
  ecoSection3.appendChild(wingL3); ecoSection3.appendChild(wingR3);

  const ATR726_ZONES = [
    { id:'1', start:1,  end:9,  color:'#34d399', labelBg:'#059669', bg:'rgba(52,211,153,0.06)' },
    { id:'2', start:10, end:18, color:'#fbbf24', labelBg:'#d97706', bg:'rgba(251,191,36,0.06)' },
  ];
  const ATR726_EXIT_ROWS = new Set([9, 10]);
  const ATR726_SKIP_ROW  = 13;

  ATR726_ZONES.forEach(zone => {
    const zoneWrap3 = document.createElement('div'); zoneWrap3.className = 'zone_wrap'; zoneWrap3.style.cssText = 'padding-right:14px;margin-bottom:2px;';
    const bg3 = document.createElement('div'); bg3.className = 'zone_bg'; bg3.style.cssText = `background:${zone.bg};`; zoneWrap3.appendChild(bg3);
    const stripe3 = document.createElement('div'); stripe3.className = 'zone_stripe'; stripe3.style.cssText = `background:${zone.color};`; zoneWrap3.appendChild(stripe3);
    const zlbl3 = document.createElement('div'); zlbl3.className = 'zone_label'; zlbl3.style.cssText = `background:${zone.labelBg};`; zlbl3.textContent = `Z${zone.id}`; zoneWrap3.appendChild(zlbl3);
    for (let rowNum = zone.start; rowNum <= zone.end; rowNum++) {
      if (rowNum === ATR726_SKIP_ROW) continue;
      const isExit = ATR726_EXIT_ROWS.has(rowNum);
      const row = document.createElement('div'); row.className = `seat_row ${isExit ? 'exit_row' : 'eco_row'}`; row.style.position = 'relative';
      if (isExit) {
        const el = document.createElement('div'); el.style.cssText = 'position:absolute;left:-36px;top:50%;transform:translateY(-50%);width:16px;height:16px;background:#dc2626;border-radius:50%;border:2px solid #fff;display:flex;align-items:center;justify-content:center;z-index:40;';
        el.innerHTML = `<svg width="8" height="8" viewBox="0 0 10 10"><path d="M8 5H2M2 5L5 2M2 5L5 8" stroke="white" stroke-width="2.5" stroke-linecap="round"/></svg>`; row.appendChild(el);
        const er = document.createElement('div'); er.style.cssText = 'position:absolute;right:-36px;top:50%;transform:translateY(-50%);width:16px;height:16px;background:#dc2626;border-radius:50%;border:2px solid #fff;display:flex;align-items:center;justify-content:center;z-index:40;';
        er.innerHTML = `<svg width="8" height="8" viewBox="0 0 10 10"><path d="M2 5H8M8 5L5 2M8 5L5 8" stroke="white" stroke-width="2.5" stroke-linecap="round"/></svg>`; row.appendChild(er);
      }
      const grpL3 = document.createElement('div'); grpL3.className = 'seat_group';
      grpL3.appendChild(makeSeat(`${rowNum}A`, false, isExit)); grpL3.appendChild(makeSeat(`${rowNum}B`, false, isExit));
      const rowLbl3 = document.createElement('div'); rowLbl3.className = 'row_num'; rowLbl3.textContent = rowNum;
      const grpR3 = document.createElement('div'); grpR3.className = 'seat_group';
      grpR3.appendChild(makeSeat(`${rowNum}C`, false, isExit)); grpR3.appendChild(makeSeat(`${rowNum}D`, false, isExit));
      row.appendChild(grpL3); row.appendChild(rowLbl3); row.appendChild(grpR3);
      zoneWrap3.appendChild(row);
    }
    ecoSection3.appendChild(zoneWrap3);
  });

  fuselage.appendChild(ecoSection3);
  const tailGalley3 = document.createElement('div'); tailGalley3.className = 'galley_bar';
  tailGalley3.innerHTML = `<div class="galley_group"><div class="galley_item">LAV</div></div><div class="galley_group"><div class="galley_item">GAL</div></div>`;
  fuselage.appendChild(tailGalley3);
  const rearExits3 = document.createElement('div'); rearExits3.style.cssText = 'position:relative;width:100%;height:40px;margin-top:8px;';
  rearExits3.innerHTML = `<div class="exit_marker exit_bot_l" style="top:8px;"><span class="exit_label">EXIT</span><div class="exit_btn"><svg width="10" height="10" viewBox="0 0 10 10"><path d="M8 5H2M2 5L5 2M2 5L5 8" stroke="white" stroke-width="2" stroke-linecap="round"/></svg></div></div><div class="exit_marker exit_bot_r" style="top:8px;"><span class="exit_label">EXIT</span><div class="exit_btn"><svg width="10" height="10" viewBox="0 0 10 10"><path d="M2 5H8M8 5L5 2M8 5L5 8" stroke="white" stroke-width="2" stroke-linecap="round"/></svg></div></div>`;
  fuselage.appendChild(rearExits3);
  const tail3 = document.createElement('div'); tail3.className = 'tail_section';
  tail3.innerHTML = `<div class="galley_group"><div class="galley_item">LAV</div></div><div class="galley_group"><div class="galley_item">GAL</div></div>`;
  fuselage.appendChild(tail3);
  wrap.appendChild(fuselage);
}

// ─── AIRBUS A330-300 ──────────────────────────────────────────
function renderA330Map(wrap) {
  const fuselage = document.createElement('div');
  fuselage.className = 'fuselage';
  fuselage.style.cssText = 'width:380px;min-height:1400px;padding-top:200px;border-top-left-radius:50% 400px;border-top-right-radius:50% 400px;';
  fuselage.innerHTML = `
    <div class="cockpit_windows" style="top:12px;">
      <svg width="240" height="120" viewBox="0 0 145 78" fill="none" xmlns="http://www.w3.org/2000/svg">
        <path d="M72.5 4V0L100 22 96 36 72.5 22Z" fill="#1E293B"/>
        <path d="M97 37L102 22C108 28 116 43 119 50H103Z" fill="#334155"/>
        <path d="M119 53H106C108 58 112 68 113 70 115 72 118 75 119 76H129C127 69 122 58 119 53Z" fill="#475569"/>
        <path d="M72.5 4V0L45 22 49 36 72.5 22Z" fill="#1E293B"/>
        <path d="M48 37L43 22C37 28 29 43 26 50H42Z" fill="#334155"/>
        <path d="M26 53H39C37 58 33 68 32 70 30 72 27 75 26 76H16C18 69 23 58 26 53Z" fill="#475569"/>
      </svg>
    </div>
    <div class="exit_marker exit_top_l" style="top:260px;"><div class="exit_btn"><svg width="10" height="10" viewBox="0 0 10 10"><path d="M8 5H2M2 5L5 2M2 5L5 8" stroke="white" stroke-width="2" stroke-linecap="round"/></svg></div><span class="exit_label">EXIT</span></div>
    <div class="exit_marker exit_top_r" style="top:260px;"><div class="exit_btn"><svg width="10" height="10" viewBox="0 0 10 10"><path d="M2 5H8M8 5L5 2M8 5L5 8" stroke="white" stroke-width="2" stroke-linecap="round"/></svg></div><span class="exit_label">EXIT</span></div>`;

  const bizSection4 = document.createElement('div'); bizSection4.className = 'cabin_section';
  bizSection4.innerHTML = `<div class="cabin_header biz"><svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg> Business Class (S2 — 36 Seats)</div>`;

  const bizZoneWrap4 = document.createElement('div'); bizZoneWrap4.className = 'zone_wrap'; bizZoneWrap4.style.cssText = 'padding-right:24px;';
  const bizStripe4 = document.createElement('div'); bizStripe4.className = 'zone_stripe'; bizStripe4.style.cssText = 'background:#60a5fa;'; bizZoneWrap4.appendChild(bizStripe4);
  const bizZLabel4 = document.createElement('div'); bizZLabel4.className = 'zone_label'; bizZLabel4.style.cssText = 'background:#2563eb;'; bizZLabel4.textContent = 'Z1'; bizZoneWrap4.appendChild(bizZLabel4);

  for (let rowNum = 1; rowNum <= 6; rowNum++) {
    const row = document.createElement('div'); row.className = 'seat_row biz_row'; row.style.cssText = 'justify-content:space-between;padding:0 4px;';
    const grpL4 = document.createElement('div'); grpL4.className = 'seat_group biz';
    grpL4.appendChild(makeSeat(`${rowNum}A`, true, false)); grpL4.appendChild(makeSeat(`${rowNum}C`, true, false));
    const rowLbl4 = document.createElement('div'); rowLbl4.className = 'row_num'; rowLbl4.textContent = rowNum;
    const grpM4 = document.createElement('div'); grpM4.className = 'seat_group biz';
    grpM4.appendChild(makeSeat(`${rowNum}D`, true, false)); grpM4.appendChild(makeSeat(`${rowNum}F`, true, false));
    const rowLbl4b = document.createElement('div'); rowLbl4b.className = 'row_num'; rowLbl4b.style.visibility = 'hidden'; rowLbl4b.textContent = rowNum;
    const grpR4 = document.createElement('div'); grpR4.className = 'seat_group biz';
    grpR4.appendChild(makeSeat(`${rowNum}H`, true, false)); grpR4.appendChild(makeSeat(`${rowNum}K`, true, false));
    row.appendChild(grpL4); row.appendChild(rowLbl4); row.appendChild(grpM4); row.appendChild(rowLbl4b); row.appendChild(grpR4);
    bizZoneWrap4.appendChild(row);
  }
  bizSection4.appendChild(bizZoneWrap4);
  fuselage.appendChild(bizSection4);

  const galley4 = document.createElement('div'); galley4.className = 'galley_bar';
  galley4.innerHTML = `<div class="galley_group"><div class="galley_item">GAL</div><div class="galley_item">LAV</div></div><div class="galley_group"><div class="galley_item">LAV</div><div class="galley_item">GAL</div></div>`;
  fuselage.appendChild(galley4);

  const ecoSection4 = document.createElement('div'); ecoSection4.className = 'cabin_section'; ecoSection4.style.position = 'relative';
  ecoSection4.innerHTML = `<div class="cabin_header"><svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg> Economy Class (ALA — 254 Seats)</div>`;

  const wingL4 = document.createElement('div'); wingL4.className = 'wing_left'; wingL4.style.cssText = 'top:200px;height:380px;';
  wingL4.innerHTML = `<span class="wing_text" style="-webkit-writing-mode:vertical-rl;writing-mode:vertical-rl;transform:rotate(180deg)">WING</span>`;
  const wingR4 = document.createElement('div'); wingR4.className = 'wing_right'; wingR4.style.cssText = 'top:200px;height:380px;';
  wingR4.innerHTML = `<span class="wing_text" style="-webkit-writing-mode:vertical-rl;writing-mode:vertical-rl;">WING</span>`;
  ecoSection4.appendChild(wingL4); ecoSection4.appendChild(wingR4);

  const A330_ECO_ZONES = [
    { id:'2', start:10, end:21, color:'#34d399', labelBg:'#059669', bg:'rgba(52,211,153,0.06)' },
    { id:'3', start:22, end:34, color:'#fbbf24', labelBg:'#d97706', bg:'rgba(251,191,36,0.06)'  },
    { id:'4', start:35, end:47, color:'#a78bfa', labelBg:'#7c3aed', bg:'rgba(167,139,250,0.06)' },
  ];
  const A330_EXIT_ROWS = new Set([19, 20, 35, 36]);

  A330_ECO_ZONES.forEach(zone => {
    const zoneWrap4 = document.createElement('div'); zoneWrap4.className = 'zone_wrap'; zoneWrap4.style.cssText = 'padding-right:24px;margin-bottom:2px;';
    const bg4 = document.createElement('div'); bg4.className = 'zone_bg'; bg4.style.cssText = `background:${zone.bg};`; zoneWrap4.appendChild(bg4);
    const stripe4 = document.createElement('div'); stripe4.className = 'zone_stripe'; stripe4.style.cssText = `background:${zone.color};`; zoneWrap4.appendChild(stripe4);
    const zlbl4 = document.createElement('div'); zlbl4.className = 'zone_label'; zlbl4.style.cssText = `background:${zone.labelBg};`; zlbl4.textContent = `Z${zone.id}`; zoneWrap4.appendChild(zlbl4);

    for (let rowNum = zone.start; rowNum <= zone.end; rowNum++) {
      const isExit = A330_EXIT_ROWS.has(rowNum);
      const row = document.createElement('div'); row.className = `seat_row ${isExit ? 'exit_row' : 'eco_row'}`; row.style.cssText = 'position:relative;justify-content:space-between;padding:0 4px;';
      if (isExit) {
        const el = document.createElement('div'); el.style.cssText = 'position:absolute;left:-36px;top:50%;transform:translateY(-50%);width:16px;height:16px;background:#dc2626;border-radius:50%;border:2px solid #fff;display:flex;align-items:center;justify-content:center;z-index:40;';
        el.innerHTML = `<svg width="8" height="8" viewBox="0 0 10 10"><path d="M8 5H2M2 5L5 2M2 5L5 8" stroke="white" stroke-width="2.5" stroke-linecap="round"/></svg>`; row.appendChild(el);
        const er = document.createElement('div'); er.style.cssText = 'position:absolute;right:-36px;top:50%;transform:translateY(-50%);width:16px;height:16px;background:#dc2626;border-radius:50%;border:2px solid #fff;display:flex;align-items:center;justify-content:center;z-index:40;';
        er.innerHTML = `<svg width="8" height="8" viewBox="0 0 10 10"><path d="M2 5H8M8 5L5 2M8 5L5 8" stroke="white" stroke-width="2.5" stroke-linecap="round"/></svg>`; row.appendChild(er);
      }
      const grpL4e = document.createElement('div'); grpL4e.className = 'seat_group';
      ['A','B','C'].forEach(col => grpL4e.appendChild(makeSeat(`${rowNum}${col}`, false, isExit)));
      const rowLbl4e = document.createElement('div'); rowLbl4e.className = 'row_num'; rowLbl4e.style.fontSize='9px'; rowLbl4e.textContent = rowNum;
      const grpM4e = document.createElement('div'); grpM4e.className = 'seat_group';
      ['D','E','F'].forEach(col => grpM4e.appendChild(makeSeat(`${rowNum}${col}`, false, isExit)));
      const rowLbl4e2 = document.createElement('div'); rowLbl4e2.className = 'row_num'; rowLbl4e2.style.visibility='hidden'; rowLbl4e2.style.fontSize='9px'; rowLbl4e2.textContent = rowNum;
      const grpR4e = document.createElement('div'); grpR4e.className = 'seat_group';
      ['G','H','K'].forEach(col => grpR4e.appendChild(makeSeat(`${rowNum}${col}`, false, isExit)));
      row.appendChild(grpL4e); row.appendChild(rowLbl4e); row.appendChild(grpM4e); row.appendChild(rowLbl4e2); row.appendChild(grpR4e);
      zoneWrap4.appendChild(row);
    }
    ecoSection4.appendChild(zoneWrap4);
  });

  fuselage.appendChild(ecoSection4);
  const rearExits4 = document.createElement('div'); rearExits4.style.cssText = 'position:relative;width:100%;height:40px;margin-top:8px;';
  rearExits4.innerHTML = `<div class="exit_marker exit_bot_l" style="top:8px;"><span class="exit_label">EXIT</span><div class="exit_btn"><svg width="10" height="10" viewBox="0 0 10 10"><path d="M8 5H2M2 5L5 2M2 5L5 8" stroke="white" stroke-width="2" stroke-linecap="round"/></svg></div></div><div class="exit_marker exit_bot_r" style="top:8px;"><span class="exit_label">EXIT</span><div class="exit_btn"><svg width="10" height="10" viewBox="0 0 10 10"><path d="M2 5H8M8 5L5 2M8 5L5 8" stroke="white" stroke-width="2" stroke-linecap="round"/></svg></div></div>`;
  fuselage.appendChild(rearExits4);
  const tail4 = document.createElement('div'); tail4.className = 'tail_section';
  tail4.innerHTML = `<div class="galley_group"><div class="galley_item">LAV</div></div><div class="galley_group"><div class="galley_item">GAL</div></div><div class="galley_group"><div class="galley_item">LAV</div></div>`;
  fuselage.appendChild(tail4);
  wrap.appendChild(fuselage);
}

function toggleSeat(seatId) {
  if (selectedSeats.has(seatId)) selectedSeats.delete(seatId);
  else selectedSeats.add(seatId);
  updateSelectedUI();
  renderSeatMap();
}

function updateSelectedUI() {
  const wrap = document.getElementById('selected_seats_wrap');
  const info = document.getElementById('seat_sel_info');
  if (!wrap || !info) return;
  const count = selectedSeats.size;
  if (count === 0) {
    wrap.innerHTML = '<span class="no_seat_hint">No seats selected</span>';
    info.textContent = 'Click seats on the map to assign pricing';
  } else {
    info.textContent = `${count} seat${count > 1 ? 's' : ''} selected`;
    wrap.innerHTML = '';
    [...selectedSeats].sort((a,b) => { const na=parseInt(a),nb=parseInt(b); return na!==nb?na-nb:a.localeCompare(b); }).forEach(sid => {
      const chip = document.createElement('span');
      chip.className = 'seat_chip';
      chip.innerHTML = `${sid}<button class="seat_chip_del" onclick="removeSeat('${sid}')">&#x2715;</button>`;
      wrap.appendChild(chip);
    });
  }
}

function removeSeat(seatId) { selectedSeats.delete(seatId); updateSelectedUI(); renderSeatMap(); }
function clearSelection() { selectedSeats.clear(); updateSelectedUI(); renderSeatMap(); }

function applyPrice() {
  if (selectedSeats.size === 0) { seatNotify('Please select seats first','info'); return; }
  const raw   = document.getElementById('seat_price_input').value;
  const price = raw === '' ? 0 : parseFloat(raw);
  if (isNaN(price) || price < 0) { seatNotify('Enter a valid price (0 or more)','error'); return; }
  const currency = document.getElementById('seat_currency').value;
  const passengerType = document.getElementById('seat_passenger_type').value || '';
  const remarks = (document.getElementById('seat_remarks')?.value || '').trim();
  selectedSeats.forEach(sid => { seatPrices[sid] = { price, currency, passengerType, remarks }; });
  seatNotify(`Price ${getCurrSymbol()}${price.toLocaleString()} applied to ${selectedSeats.size} seat(s)`,'success');
  clearSelection(); updateSummaryTable(); renderSeatMap();
}

function removeSeatGroup(groupKey) {
  const parts = groupKey.split('|');
  const price = parseFloat(parts[0]);
  const currency = parts[1];
  const passengerType = parts[2] || '';
  Object.keys(seatPrices).forEach(sid => { 
    if (seatPrices[sid].price===price && seatPrices[sid].currency===currency && (seatPrices[sid].passengerType||'')===(passengerType)) delete seatPrices[sid]; 
  });
  updateSummaryTable(); renderSeatMap();
}

function updateSummaryTable() {
  const tbody   = document.getElementById('seat_summary_tbody');
  const countEl = document.getElementById('priced_count');
  if (!tbody || !countEl) return;
  const total   = Object.keys(seatPrices).length;
  countEl.textContent = `${total} seat${total !== 1 ? 's' : ''} priced`;
  if (total === 0) { tbody.innerHTML = '<tr><td colspan="5" style="text-align:center;color:#94a3b8;font-style:italic;padding:16px;">No pricing set yet</td></tr>'; return; }
  const groups = {};
  Object.entries(seatPrices).forEach(([sid, data]) => {
    const key = `${data.price}|${data.currency}|${data.passengerType||''}`;
    if (!groups[key]) groups[key] = { price:data.price, currency:data.currency, passengerType:data.passengerType||'All', seats:[] };
    groups[key].seats.push(sid);
  });
  tbody.innerHTML = '';
  Object.entries(groups).sort((a,b) => a[1].price - b[1].price).forEach(([key, g]) => {
    const tier = getTier(g.price);
    const sym  = CURR_SYMBOLS[g.currency] || '';
    const sorted = g.seats.sort((a,b) => parseInt(a)-parseInt(b) || a.localeCompare(b));
    const seatsDisplay = sorted.slice(0,6).join(', ') + (sorted.length > 6 ? ` +${sorted.length-6}` : '');
    const tr = document.createElement('tr');
    tr.innerHTML = `
      <td style="font-size:11px;">${seatsDisplay} <span style="color:#94a3b8;">(${g.seats.length})</span></td>
      <td style="font-weight:700;color:#1a5276;">${sym}${g.price.toLocaleString()}</td>
      <td><span class="tier_badge" style="background:${tier.labelBg};color:${tier.labelCol};">${tier.label}</span></td>
      <td style="font-size:11px;color:#1a5276;font-weight:500;">${g.passengerType}</td>
      <td style="white-space:nowrap;">
        <button class="edit_seat_btn" onclick="editGroup('${key}')" title="Re-select these seats"><span class="mdi mdi-pencil-outline"></span></button>
        <button class="del_seat_btn" onclick="removeSeatGroup('${key}')" title="Remove pricing"><span class="mdi mdi-delete-outline"></span></button>
      </td>`;
    tbody.appendChild(tr);
  });
}

function editGroup(key) {
  const parts = key.split('|');
  const price = parseFloat(parts[0]);
  const currency = parts[1];
  const passengerType = parts[2] || '';
  Object.entries(seatPrices).forEach(([sid, data]) => {
    if (data.price === price && data.currency === currency && (data.passengerType||'')=== passengerType) selectedSeats.add(sid);
  });
  document.getElementById('seat_price_input').value = price;
  document.getElementById('seat_currency').value = currency;
  if (passengerType) document.getElementById('seat_passenger_type').value = passengerType;
  // Restore remarks from the first matching seat
  const firstMatch = Object.values(seatPrices).find(d => d.price===price && d.currency===currency && (d.passengerType||'')=== passengerType);
  const remarksEl = document.getElementById('seat_remarks');
  if (remarksEl && firstMatch) remarksEl.value = firstMatch.remarks || '';
  updateCurrSymbol(); updateSelectedUI(); renderSeatMap();
}

// City Pairs
function renderCityPairs(filter = '') {
  const grid = document.getElementById('city_pair_grid');
  if (!grid) return;
  grid.innerHTML = '';
  const lower = filter.toLowerCase();
  CITY_PAIRS.filter(cp => !lower || cp.route.toLowerCase().includes(lower) || cp.name.toLowerCase().includes(lower))
  .forEach(cp => {
    const div = document.createElement('div');
    div.className = 'city_pair_item' + (cp.active ? ' active' : '');
    div.onclick = () => { cp.active = !cp.active; renderCityPairs(filter); };
    div.innerHTML = `
      <div class="city_pair_check"><span class="mdi mdi-check city_pair_check_icon"></span></div>
      <div>
        <div class="city_pair_route">${cp.route}</div>
        <div class="city_pair_name">${cp.name}</div>
      </div>`;
    grid.appendChild(div);
  });
}
// ─── HORIZONTAL SEAT MAP RENDERER (DH8Q / ATR726 — 2-2 layout) ──
function filterCityPairs() { renderCityPairs(document.getElementById('city_pair_search').value); }
function toggleAllCityPairs() {
  const anyActive = CITY_PAIRS.some(cp => cp.active);
  CITY_PAIRS.forEach(cp => cp.active = !anyActive);
  renderCityPairs(document.getElementById('city_pair_search').value);
}

// ─── HORIZONTAL / VERTICAL VIEW TOGGLE ───────────────────────
let currentSeatView = 'horizontal'; // default: horizontal (map shown)

function setSeatView(view) {
  currentSeatView = view;
  const mapWrap     = document.getElementById('seat_map_wrap');
  const placeholder = document.getElementById('seat_horiz_placeholder');
  const btnH = document.getElementById('svt_horizontal');
  const btnV = document.getElementById('svt_vertical');
  if (!mapWrap || !btnH || !btnV) return;

  if (view === 'vertical') {
    mapWrap.classList.remove('horizontal_view');
    mapWrap.classList.add('vertical_view');
    if (placeholder) placeholder.style.display = 'none';
    btnV.classList.add('svt_active');
    btnH.classList.remove('svt_active');
    const inner = document.getElementById('seat_map_inner');
    if (inner) inner.classList.remove('horiz_mode');
    renderSeatMap();
  } else {
    mapWrap.classList.remove('vertical_view');
    mapWrap.classList.add('horizontal_view');
    if (placeholder) placeholder.style.display = 'none';
    btnH.classList.add('svt_active');
    btnV.classList.remove('svt_active');
    const inner = document.getElementById('seat_map_inner');
    if (inner) {
      inner.classList.add('horiz_mode');
      // Apply zoom-out for larger aircraft
      if (currentAircraft === 'a330s2ala') {
        inner.classList.add('scale-normal');
      } else {
        inner.classList.remove('scale-normal');
      }
    }
    renderSeatMap();
  }
}

// ══════════════════════════════════════════════════════════════
// HORIZONTAL SEAT MAP RENDERER — matches reference image layout
// ══════════════════════════════════════════════════════════════
function renderB738HorizMap(wrap) {
  /* B737-800: Biz rows 1-2 (cols A,C top | D,F bottom)
     Eco zones: Z2 rows 6-16, Z3 rows 17-23, Z4 rows 24-31 (skip row 13)
     Exit rows: 14, 15 */
  const BIZ_ROWS  = [1, 2];
  const ECO_ZONES = [
    { id:'2', rows: range(6,16),  color:'#22c55e', labelBg:'#16a34a', border:'#22c55e' },
    { id:'3', rows: range(17,23), color:'#f59e0b', labelBg:'#d97706', border:'#f59e0b' },
    { id:'4', rows: range(24,31), color:'#a78bfa', labelBg:'#7c3aed', border:'#a78bfa' },
  ];
  const EXIT_ROWS = new Set([14,15]);
  const SKIP_ROW  = 13;
  // filter out skip row from Z2
  ECO_ZONES[0].rows = ECO_ZONES[0].rows.filter(r => r !== SKIP_ROW);

  buildHorizFuselage(wrap, {
    bizRows: BIZ_ROWS,
    bizCols: { top:['A','C'], bot:['D','F'] },
    ecoCols: { top:['A','B','C'], bot:['D','E','F'] },
    ecoZones: ECO_ZONES,
    exitRows: EXIT_ROWS,
    galleyMid: true,
    bizLabel: '★ BUSINESS CLASS',
    ecoLabel: '✦ ECONOMY CLASS',
    wingStart: 6, wingEnd: 16,
    isBiz: true,
  });
}

function renderDH8QHorizMap(wrap) {
  const isDH8Q = currentAircraft === 'dh8q';
  const totalRows = isDH8Q ? 20 : 18;
  const skipRow   = 13;
  const exitRows  = isDH8Q ? new Set([12]) : new Set([9,10]);
  const zones = [
    { id:'1', rows: range(1, isDH8Q?10:9).filter(r=>r!==skipRow),  color:'#22c55e', labelBg:'#16a34a', border:'#22c55e' },
    { id:'2', rows: range(isDH8Q?11:10, totalRows).filter(r=>r!==skipRow), color:'#f59e0b', labelBg:'#d97706', border:'#f59e0b' },
  ];

  buildHorizFuselage(wrap, {
    bizRows: [],
    bizCols: { top:[], bot:[] },
    ecoCols: { top:['A','B'], bot:['C','D'] },
    ecoZones: zones,
    exitRows: exitRows,
    galleyMid: false,
    bizLabel: '',
    ecoLabel: '✦ ECONOMY CLASS',
    wingStart: isDH8Q?8:5, wingEnd: isDH8Q?14:11,
    isBiz: false,
  });
}

/* ── RANGE HELPER ────────────────────────────────────────────── */
function range(start, end) {
  const a = [];
  for (let i = start; i <= end; i++) a.push(i);
  return a;
}

/* ── CORE HORIZONTAL FUSELAGE BUILDER ───────────────────────── */
function buildHorizFuselage(wrap, cfg) {
  const { bizRows, bizCols, ecoCols, ecoZones, exitRows, galleyMid,
          bizLabel, ecoLabel, wingStart, wingEnd, isBiz } = cfg;

  // Measure total columns to size fuselage height
  const topCount = ecoCols.top.length;   // 3 for B737 eco
  const botCount = ecoCols.bot.length;
  const seatH    = 28;  // px per seat
  const seatGap  = 3;   // gap between seats
  const aisleGap = 28;  // aisle between top & bottom groups
  const rowNumH  = 18;  // row number label height
  const seatW    = 30;  // seat width
  const seatGapW = 3;
  const padV     = 44;  // vertical padding top+bottom (for wing/exit)

  // Total content height = topSeats + aisle + botSeats + rowLabel
  const contentH = topCount*(seatH+seatGap) - seatGap + aisleGap + botCount*(seatH+seatGap) - seatGap + rowNumH;
  const totalH   = contentH + padV * 2;

  /* ── Outer wrapper ─────────────────────────────────────────── */
  const outer = document.createElement('div');
  outer.style.cssText = `
    display:inline-flex; flex-direction:row; align-items:center;
    position:relative; padding:${padV}px 0;
    background:transparent;`;

  /* ── SVG Nose (left) ───────────────────────────────────────── */
  const noseH  = contentH + 8;
  const noseW  = 120;
  const cy     = noseH / 2;
  const noseSvg = document.createElementNS('http://www.w3.org/2000/svg','svg');
  noseSvg.setAttribute('width', noseW);
  noseSvg.setAttribute('height', noseH);
  noseSvg.setAttribute('viewBox', `0 0 ${noseW} ${noseH}`);
  noseSvg.style.cssText = 'display:block;flex-shrink:0;overflow:visible;';
  noseSvg.innerHTML = `
    <!-- Fuselage top border from nose -->
    <path d="M${noseW} 0 Q${noseW*0.3} 0 8 ${cy} Q${noseW*0.3} ${noseH} ${noseW} ${noseH}"
          fill="white" stroke="#cbd5e1" stroke-width="3"/>
    <!-- Cockpit windows -->
    <path d="M${noseW*0.55} ${cy*0.38} L${noseW*0.82} ${cy*0.18} L${noseW*0.92} ${cy*0.32} L${noseW*0.68} ${cy*0.52}Z"
          fill="#1e293b"/>
    <path d="M${noseW*0.55} ${noseH-cy*0.38} L${noseW*0.82} ${noseH-cy*0.18} L${noseW*0.92} ${noseH-cy*0.32} L${noseW*0.68} ${noseH-cy*0.52}Z"
          fill="#1e293b"/>
    <path d="M${noseW*0.82} ${cy*0.18} L${noseW*0.96} ${cy*0.28} L${noseW*0.96} ${cy*0.42} L${noseW*0.92} ${cy*0.32}Z"
          fill="#334155"/>
    <path d="M${noseW*0.82} ${noseH-cy*0.18} L${noseW*0.96} ${noseH-cy*0.28} L${noseW*0.96} ${noseH-cy*0.42} L${noseW*0.92} ${noseH-cy*0.32}Z"
          fill="#334155"/>`;
  outer.appendChild(noseSvg);

  /* ── Main body ─────────────────────────────────────────────── */
  const body = document.createElement('div');
  body.style.cssText = `
    display:flex; flex-direction:row; align-items:stretch;
    background:#fff;
    border-top:3px solid #cbd5e1;
    border-bottom:3px solid #cbd5e1;
    position:relative;
    height:${noseH}px;
    overflow:visible;`;

  /* ── WING bar (top + bottom) ─────────────────────────────────
     Positioned absolutely over the body, spanning wingStart..wingEnd rows.
     We calculate left offset after building columns. We'll attach after build. */
  const wingBarT = document.createElement('div');
  wingBarT.id = 'wing_bar_top_h';
  wingBarT.style.cssText = `
    position:absolute; top:-18px; height:10px;
    background:#e2e8f0; border:1px solid #cbd5e1;
    border-radius:4px 4px 0 0; display:flex; align-items:center;
    justify-content:center; z-index:5; pointer-events:none;`;
  wingBarT.innerHTML = `<span style="font-size:6px;font-weight:900;color:#94a3b8;letter-spacing:2px;text-transform:uppercase;">WING</span>`;
  const wingBarB = document.createElement('div');
  wingBarB.id = 'wing_bar_bot_h';
  wingBarB.style.cssText = `
    position:absolute; bottom:-18px; height:10px;
    background:#e2e8f0; border:1px solid #cbd5e1;
    border-radius:0 0 4px 4px; display:flex; align-items:center;
    justify-content:center; z-index:5; pointer-events:none;`;
  wingBarB.innerHTML = `<span style="font-size:6px;font-weight:900;color:#94a3b8;letter-spacing:2px;text-transform:uppercase;">WING</span>`;
  body.appendChild(wingBarT);
  body.appendChild(wingBarB);

  let colOffsetPx = 0;    // tracks x-offset for wing positioning
  let wingLeftPx  = null;
  let wingWidthPx = 0;
  let colX        = 0;    // running x within body

  /* ── Helper: make a seat column (one row in the aircraft) ─── */
  function makeCol(rowNum, isBizRow, isExitRow, topLetters, botLetters, gapV) {
    const W = isBizRow ? 38 : seatW;
    const H = isBizRow ? 36 : seatH;
    const G = isBizRow ? 10 : seatGap;

    const col = document.createElement('div');
    col.style.cssText = `
      display:flex; flex-direction:column; align-items:center;
      justify-content:center; position:relative;
      padding:6px ${isBizRow?5:2}px;
      width:${W + (isBizRow?10:4)}px;
      height:100%; box-sizing:border-box;
      ${isExitRow ? 'border-left:2px solid #fca5a5;border-right:2px solid #fca5a5;' : ''}`;

    // Exit markers
    if (isExitRow) {
      col.innerHTML += `
        <div style="position:absolute;top:-22px;left:50%;transform:translateX(-50%);width:14px;height:14px;background:#dc2626;border-radius:50%;border:2px solid #fff;box-shadow:0 1px 4px rgba(0,0,0,0.2);display:flex;align-items:center;justify-content:center;z-index:20;">
          <svg width="7" height="7" viewBox="0 0 8 8"><path d="M4 7V1M1 4L4 1L7 4" stroke="white" stroke-width="2" stroke-linecap="round"/></svg>
        </div>
        <div style="position:absolute;bottom:-22px;left:50%;transform:translateX(-50%);width:14px;height:14px;background:#dc2626;border-radius:50%;border:2px solid #fff;box-shadow:0 1px 4px rgba(0,0,0,0.2);display:flex;align-items:center;justify-content:center;z-index:20;">
          <svg width="7" height="7" viewBox="0 0 8 8"><path d="M4 1V7M1 4L4 7L7 4" stroke="white" stroke-width="2" stroke-linecap="round"/></svg>
        </div>`;
    }

    // Top seat group
    const grpTop = document.createElement('div');
    grpTop.style.cssText = `display:flex;flex-direction:column;gap:${G}px;`;
    topLetters.forEach(l => grpTop.appendChild(makeSeat(`${rowNum}${l}`, isBizRow, isExitRow)));
    col.appendChild(grpTop);

    // Row number label
    const lbl = document.createElement('div');
    lbl.style.cssText = `font-size:9px;font-weight:700;color:#94a3b8;font-family:monospace;text-align:center;margin:${gapV/2}px 0;line-height:1;`;
    lbl.textContent = rowNum;
    col.appendChild(lbl);

    // Bottom seat group
    const grpBot = document.createElement('div');
    grpBot.style.cssText = `display:flex;flex-direction:column;gap:${G}px;`;
    botLetters.forEach(l => grpBot.appendChild(makeSeat(`${rowNum}${l}`, isBizRow, isExitRow)));
    col.appendChild(grpBot);

    return col;
  }

  /* ── Helper: cabin section label (rotated text) ──────────── */
  function makeCabinLabel(text, color) {
    const lbl = document.createElement('div');
    lbl.style.cssText = `
      display:flex; align-items:center; justify-content:center;
      writing-mode:vertical-rl; text-orientation:mixed; transform:rotate(180deg);
      font-size:8px; font-weight:800; letter-spacing:2px; text-transform:uppercase;
      color:${color}; padding:0 5px; flex-shrink:0;
      border-right:1px solid #e2e8f0; background:#f8fafc; height:100%;`;
    lbl.textContent = text;
    return lbl;
  }

  /* ── Helper: zone stripe bar (colored top line) ──────────── */
  function makeZoneBar(zoneId, color, labelBg, width) {
    const bar = document.createElement('div');
    bar.style.cssText = `
      position:absolute; top:-14px; height:6px; width:${width}px;
      background:${color}; border-radius:3px; z-index:10;`;

    const badge = document.createElement('div');
    badge.style.cssText = `
      position:absolute; top:-26px; left:0;
      background:${labelBg}; color:#fff; font-size:9px;
      font-weight:900; padding:2px 6px; border-radius:3px;
      box-shadow:0 1px 4px rgba(0,0,0,0.2); z-index:11; white-space:nowrap;`;
    badge.textContent = `Z${zoneId}`;
    bar.appendChild(badge);
    return bar;
  }

  /* ── Helper: galley divider ──────────────────────────────── */
  function makeGalleyCol() {
    const g = document.createElement('div');
    g.style.cssText = `
      display:flex; flex-direction:column; gap:3px; align-items:center;
      justify-content:center; width:22px; height:100%; flex-shrink:0;
      border-left:1px solid #e2e8f0; border-right:1px solid #e2e8f0;
      background:#f1f5f9; padding:4px 2px;`;
    ['GAL','LAV','LAV'].forEach(t => {
      const it = document.createElement('div');
      it.style.cssText = `width:14px;height:20px;border:1px solid #94a3b8;border-radius:3px;background:#fff;display:flex;align-items:center;justify-content:center;font-size:4.5px;font-weight:700;color:#94a3b8;writing-mode:vertical-rl;opacity:0.6;`;
      it.textContent = t;
      g.appendChild(it);
    });
    return g;
  }

  /* ── Front exit markers on fuselage border ───────────────── */
  const fExitTop = document.createElement('div');
  fExitTop.style.cssText = 'position:absolute;top:-22px;left:12px;width:16px;height:16px;background:#dc2626;border-radius:4px;border:2px solid #fff;box-shadow:0 1px 4px rgba(0,0,0,0.2);display:flex;align-items:center;justify-content:center;z-index:20;';
  fExitTop.innerHTML = `<svg width="8" height="8" viewBox="0 0 8 8"><path d="M4 7V1M1 4L4 1L7 4" stroke="white" stroke-width="2" stroke-linecap="round"/></svg>`;
  const fExitBot = document.createElement('div');
  fExitBot.style.cssText = 'position:absolute;bottom:-22px;left:12px;width:16px;height:16px;background:#dc2626;border-radius:4px;border:2px solid #fff;box-shadow:0 1px 4px rgba(0,0,0,0.2);display:flex;align-items:center;justify-content:center;z-index:20;';
  fExitBot.innerHTML = `<svg width="8" height="8" viewBox="0 0 8 8"><path d="M4 1V7M1 4L4 7L7 4" stroke="white" stroke-width="2" stroke-linecap="round"/></svg>`;
  body.appendChild(fExitTop);
  body.appendChild(fExitBot);

  /* ── BUSINESS CLASS section ──────────────────────────────── */
  let bodyWidthPx = 0;

  if (isBiz && bizRows.length > 0) {
    body.appendChild(makeCabinLabel(bizLabel, '#1d4ed8'));

    // Z1 zone wrapper
    const bizZoneWrap = document.createElement('div');
    bizZoneWrap.style.cssText = 'display:flex;flex-direction:row;align-items:center;height:100%;position:relative;';

    // Z1 bar
    const bizColW = (38+10) * bizRows.length;
    const bizBar = makeZoneBar('1','#60a5fa','#2563eb', bizColW);
    bizBar.style.left = '0';
    bizZoneWrap.appendChild(bizBar);

    bizRows.forEach(rowNum => {
      const col = makeCol(rowNum, true, false, bizCols.top, bizCols.bot, aisleGap);
      bizZoneWrap.appendChild(col);
      bodyWidthPx += 38+10;
    });
    body.appendChild(bizZoneWrap);
    bodyWidthPx += 14; // cabin label width
  }

  /* ── Galley divider between Biz & Eco ───────────────────── */
  if (isBiz && galleyMid) {
    body.appendChild(makeGalleyCol());
    bodyWidthPx += 22;
  }

  /* ── ECONOMY CLASS section ───────────────────────────────── */
  body.appendChild(makeCabinLabel(ecoLabel, '#475569'));
  bodyWidthPx += 14;

  let zoneOffsetLeft = bodyWidthPx; // track x for zone bars

  ecoZones.forEach((zone, zi) => {
    const zoneWrap = document.createElement('div');
    zoneWrap.style.cssText = `
      display:flex; flex-direction:row; align-items:center;
      height:100%; position:relative;`;

    const zoneColW = zone.rows.length * (seatW + 4 + seatGapW);
    const zBar = makeZoneBar(zone.id, zone.color, zone.labelBg, zoneColW - 4);
    zBar.style.left = '2px';
    zoneWrap.appendChild(zBar);

    // Track wing position
    let localX = 0;
    zone.rows.forEach(rowNum => {
      const isExit = exitRows.has(rowNum);
      const col = makeCol(rowNum, false, isExit, ecoCols.top, ecoCols.bot, aisleGap);
      zoneWrap.appendChild(col);
      const colW = seatW + 4 + seatGapW;
      if (rowNum === wingStart && wingLeftPx === null) wingLeftPx = bodyWidthPx + localX;
      if (rowNum <= wingEnd) wingWidthPx = bodyWidthPx + localX + colW - wingLeftPx;
      localX += colW;
    });
    body.appendChild(zoneWrap);
    bodyWidthPx += zoneColW;
  });

  /* ── Rear exit markers ───────────────────────────────────── */
  const rExitTop = document.createElement('div');
  rExitTop.style.cssText = 'position:absolute;top:-22px;right:12px;width:16px;height:16px;background:#dc2626;border-radius:4px;border:2px solid #fff;box-shadow:0 1px 4px rgba(0,0,0,0.2);display:flex;align-items:center;justify-content:center;z-index:20;';
  rExitTop.innerHTML = `<svg width="8" height="8" viewBox="0 0 8 8"><path d="M4 7V1M1 4L4 1L7 4" stroke="white" stroke-width="2" stroke-linecap="round"/></svg>`;
  const rExitBot = document.createElement('div');
  rExitBot.style.cssText = 'position:absolute;bottom:-22px;right:12px;width:16px;height:16px;background:#dc2626;border-radius:4px;border:2px solid #fff;box-shadow:0 1px 4px rgba(0,0,0,0.2);display:flex;align-items:center;justify-content:center;z-index:20;';
  rExitBot.innerHTML = `<svg width="8" height="8" viewBox="0 0 8 8"><path d="M4 1V7M1 4L4 7L7 4" stroke="white" stroke-width="2" stroke-linecap="round"/></svg>`;
  body.appendChild(rExitTop);
  body.appendChild(rExitBot);

  /* ── Apply wing position now that we know offsets ─────────── */
  if (wingLeftPx !== null) {
    wingBarT.style.left  = (wingLeftPx - (isBiz?14:14)) + 'px';
    wingBarT.style.width = wingWidthPx + 'px';
    wingBarB.style.left  = (wingLeftPx - (isBiz?14:14)) + 'px';
    wingBarB.style.width = wingWidthPx + 'px';
  }

  outer.appendChild(body);

  /* ── SVG Tail (right) ────────────────────────────────────── */
  const tailW = 50;
  const tailSvg = document.createElementNS('http://www.w3.org/2000/svg','svg');
  tailSvg.setAttribute('width', tailW);
  tailSvg.setAttribute('height', noseH);
  tailSvg.setAttribute('viewBox', `0 0 ${tailW} ${noseH}`);
  tailSvg.style.cssText = 'display:block;flex-shrink:0;';
  tailSvg.innerHTML = `
    <path d="M0 0 Q${tailW*0.6} 0 ${tailW} ${noseH/2} Q${tailW*0.6} ${noseH} 0 ${noseH}"
          fill="white" stroke="#cbd5e1" stroke-width="3"/>`;
  outer.appendChild(tailSvg);

  /* ── Scroll container ────────────────────────────────────── */
  const scroller = document.createElement('div');
  scroller.style.cssText = `
    overflow-x:auto; overflow-y:visible; padding:36px 24px 36px 24px;
    width:100%; box-sizing:border-box;`;
  scroller.appendChild(outer);
  wrap.appendChild(scroller);
}
;

    (function() {
        const COLOR_PREFS_KEY = 'colorPreferences';

        const presetThemes = {
            navy:    { sidebar: '#00275e', headerHL: '#1A3C7A', primary: '#00275e', primaryLight: '#1A3C7A', hoverBorder: '#d32f2f', tableHeader: '#00275e', daySelected: '#00275e' },
            teal:    { sidebar: '#0d4d4d', headerHL: '#0d6e6e', primary: '#0d6e6e', primaryLight: '#0d9488', hoverBorder: '#f59e0b', tableHeader: '#0d4d4d', daySelected: '#0d6e6e' },
            slate:   { sidebar: '#0f172a', headerHL: '#1e293b', primary: '#1e293b', primaryLight: '#334155', hoverBorder: '#3b82f6', tableHeader: '#0f172a', daySelected: '#1e293b' },
            emerald: { sidebar: '#052e16', headerHL: '#065f46', primary: '#065f46', primaryLight: '#047857', hoverBorder: '#f59e0b', tableHeader: '#052e16', daySelected: '#065f46' },
            crimson: { sidebar: '#450a0a', headerHL: '#7f1d1d', primary: '#7f1d1d', primaryLight: '#991b1b', hoverBorder: '#f59e0b', tableHeader: '#450a0a', daySelected: '#7f1d1d' },
            purple:  { sidebar: '#2e1065', headerHL: '#4c1d95', primary: '#4c1d95', primaryLight: '#5b21b6', hoverBorder: '#f59e0b', tableHeader: '#2e1065', daySelected: '#4c1d95' },
            indigo:  { sidebar: '#1e1b4b', headerHL: '#312e81', primary: '#312e81', primaryLight: '#3730a3', hoverBorder: '#f59e0b', tableHeader: '#1e1b4b', daySelected: '#312e81' },
            orange:  { sidebar: '#431407', headerHL: '#7c2d12', primary: '#7c2d12', primaryLight: '#9a3412', hoverBorder: '#3b82f6', tableHeader: '#431407', daySelected: '#7c2d12' },
            rose:     { sidebar: '#4c0519', headerHL: '#9f1239', primary: '#9f1239', primaryLight: '#be123c', hoverBorder: '#f59e0b', tableHeader: '#4c0519', daySelected: '#9f1239' }
        };

        function applyCSSVars(prefs) {
            const root = document.documentElement;
            if (prefs.sidebar)      root.style.setProperty('--sidebar-bg', prefs.sidebar);
            if (prefs.headerHL)     root.style.setProperty('--header-highlight-bg', prefs.headerHL);
            if (prefs.primary)      root.style.setProperty('--primary', prefs.primary);
            if (prefs.primaryLight) root.style.setProperty('--primary-light', prefs.primaryLight);
            if (prefs.hoverBorder)  root.style.setProperty('--hover-border', prefs.hoverBorder);
            if (prefs.success)      root.style.setProperty('--success', prefs.success);
            if (prefs.warning)      root.style.setProperty('--warning', prefs.warning);
            if (prefs.danger)       root.style.setProperty('--danger', prefs.danger);
            if (prefs.bgBody)       root.style.setProperty('--bg-body', prefs.bgBody);
            if (prefs.daySelected)  root.style.setProperty('--day-box-selected', prefs.daySelected);
            // Update table header gradient via CSS variable workaround
            if (prefs.tableHeader) {
                document.querySelectorAll('.table-custom thead th').forEach(th => {
                    th.style.background = `linear-gradient(180deg, ${prefs.tableHeader} 0%, ${prefs.primary || prefs.tableHeader} 100%)`;
                });
            }
        }

        function syncInputsToPrefs(prefs) {
            if (prefs.sidebar)      document.getElementById('cc-sidebar-bg').value = prefs.sidebar;
            if (prefs.headerHL)     document.getElementById('cc-header-highlight').value = prefs.headerHL;
            if (prefs.hoverBorder)  document.getElementById('cc-hover-border').value = prefs.hoverBorder;
            if (prefs.primary)      document.getElementById('cc-primary').value = prefs.primary;
            if (prefs.primaryLight) document.getElementById('cc-primary-light').value = prefs.primaryLight;
            if (prefs.tableHeader)  document.getElementById('cc-table-header').value = prefs.tableHeader;
            if (prefs.success)      document.getElementById('cc-success').value = prefs.success;
            if (prefs.warning)      document.getElementById('cc-warning').value = prefs.warning;
            if (prefs.danger)       document.getElementById('cc-danger').value = prefs.danger;
            if (prefs.bgBody)       document.getElementById('cc-bg-body').value = prefs.bgBody;
            if (prefs.daySelected)  document.getElementById('cc-day-selected').value = prefs.daySelected;
        }

        function getInputPrefs() {
            return {
                sidebar:      document.getElementById('cc-sidebar-bg').value,
                headerHL:     document.getElementById('cc-header-highlight').value,
                hoverBorder:  document.getElementById('cc-hover-border').value,
                primary:      document.getElementById('cc-primary').value,
                primaryLight: document.getElementById('cc-primary-light').value,
                tableHeader:  document.getElementById('cc-table-header').value,
                success:      document.getElementById('cc-success').value,
                warning:      document.getElementById('cc-warning').value,
                danger:       document.getElementById('cc-danger').value,
                bgBody:       document.getElementById('cc-bg-body').value,
                daySelected:  document.getElementById('cc-day-selected').value,
            };
        }

        // Load saved color prefs
        try {
            const saved = localStorage.getItem(COLOR_PREFS_KEY);
            if (saved) { const p = JSON.parse(saved); applyCSSVars(p); syncInputsToPrefs(p); }
        } catch(e) {}

        // Make the color customizer toggle draggable anywhere on the page.
        // Docks (vertical tab) when dropped near the left/right edge, otherwise
        // becomes a free-floating horizontal button wherever it's placed.
        (function() {
            const btn = document.getElementById('customizerToggleBtn');
            const DRAG_POS_KEY = 'colorCustomizerTogglePos';
            const EDGE_DOCK_THRESHOLD = 40;
            let dragging = false, moved = false, startX = 0, startY = 0, startLeft = 0, startTop = 0;

            function clamp(value, max) {
                if (typeof value !== 'number' || !isFinite(value)) value = 0;
                if (typeof max !== 'number' || !isFinite(max)) max = 0;
                return Math.max(0, Math.min(value, max));
            }

            function isValidPos(pos) {
                if (!pos || typeof pos !== 'object') return false;
                if (pos.mode !== 'left' && pos.mode !== 'right' && pos.mode !== 'floating') return false;
                if (typeof pos.top !== 'number' || !isFinite(pos.top)) return false;
                if (pos.mode === 'floating' && (typeof pos.left !== 'number' || !isFinite(pos.left))) return false;
                return true;
            }

            function applyPosition(pos) {
                btn.classList.remove('docked-left', 'floating');
                btn.style.transform = 'none';
                const top = clamp(pos.top, window.innerHeight - btn.offsetHeight);
                if (pos.mode === 'left') {
                    btn.style.left = '0px';
                    btn.style.right = 'auto';
                    btn.style.top = top + 'px';
                    btn.classList.add('docked-left');
                } else if (pos.mode === 'right') {
                    btn.style.right = '0px';
                    btn.style.left = 'auto';
                    btn.style.top = top + 'px';
                } else {
                    const left = clamp(pos.left, window.innerWidth - btn.offsetWidth);
                    btn.style.left = left + 'px';
                    btn.style.right = 'auto';
                    btn.style.top = top + 'px';
                    btn.classList.add('floating');
                }
            }

            try {
                const raw = localStorage.getItem(DRAG_POS_KEY);
                if (raw) {
                    const saved = JSON.parse(raw);
                    if (isValidPos(saved)) {
                        applyPosition(saved);
                    } else {
                        localStorage.removeItem(DRAG_POS_KEY);
                    }
                }
            } catch (e) {
                try { localStorage.removeItem(DRAG_POS_KEY); } catch (e2) {}
            }

            btn.addEventListener('mousedown', function(e) {
                dragging = true;
                moved = false;
                const rect = btn.getBoundingClientRect();
                startX = e.clientX;
                startY = e.clientY;
                startLeft = rect.left;
                startTop = rect.top;
                // Switch to free left/top positioning while dragging
                btn.style.left = startLeft + 'px';
                btn.style.right = 'auto';
                btn.style.top = startTop + 'px';
                btn.style.transform = 'none';
                btn.style.transition = 'none';
                btn.style.cursor = 'grabbing';
                document.body.style.userSelect = 'none';
                e.preventDefault();
            });

            document.addEventListener('mousemove', function(e) {
                if (!dragging) return;
                const dx = e.clientX - startX;
                const dy = e.clientY - startY;
                if (Math.abs(dx) > 4 || Math.abs(dy) > 4) moved = true;
                const newLeft = clamp(startLeft + dx, window.innerWidth - btn.offsetWidth);
                const newTop = clamp(startTop + dy, window.innerHeight - btn.offsetHeight);
                btn.style.left = newLeft + 'px';
                btn.style.top = newTop + 'px';
                // Live preview of the mode it will snap to on drop
                if (newLeft <= EDGE_DOCK_THRESHOLD) {
                    btn.classList.add('docked-left');
                    btn.classList.remove('floating');
                } else if (window.innerWidth - (newLeft + btn.offsetWidth) <= EDGE_DOCK_THRESHOLD) {
                    btn.classList.remove('docked-left', 'floating');
                } else {
                    btn.classList.add('floating');
                    btn.classList.remove('docked-left');
                }
            });

            document.addEventListener('mouseup', function() {
                if (!dragging) return;
                dragging = false;
                btn.style.transition = '';
                btn.style.cursor = 'grab';
                document.body.style.userSelect = '';
                if (moved) {
                    const rect = btn.getBoundingClientRect();
                    let pos;
                    if (rect.left <= EDGE_DOCK_THRESHOLD) {
                        pos = { mode: 'left', top: rect.top };
                    } else if (window.innerWidth - rect.right <= EDGE_DOCK_THRESHOLD) {
                        pos = { mode: 'right', top: rect.top };
                    } else {
                        pos = { mode: 'floating', top: rect.top, left: rect.left };
                    }
                    applyPosition(pos);
                    try { localStorage.setItem(DRAG_POS_KEY, JSON.stringify(pos)); } catch (e) {}
                }
            });

            btn.addEventListener('click', function(e) {
                if (moved) {
                    e.preventDefault();
                    e.stopImmediatePropagation();
                    moved = false;
                }
            }, true);
        })();

        document.getElementById('customizerToggleBtn').addEventListener('click', () => {
            document.getElementById('customizerPanel').classList.toggle('open');
        });
        document.getElementById('customizerClose').addEventListener('click', () => {
            document.getElementById('customizerPanel').classList.remove('open');
        });

        // Preset swatches
        document.querySelectorAll('.preset-swatch').forEach(swatch => {
            swatch.addEventListener('click', function() {
                document.querySelectorAll('.preset-swatch').forEach(s => s.classList.remove('active'));
                this.classList.add('active');
                const theme = presetThemes[this.dataset.preset];
                if (theme) { applyCSSVars(theme); syncInputsToPrefs(theme); }
            });
        });

        // Live preview on color input change
        document.querySelectorAll('.customizer-body input[type="color"]').forEach(inp => {
            inp.addEventListener('input', () => applyCSSVars(getInputPrefs()));
        });

        // Apply & Save
        document.getElementById('customizerApply').addEventListener('click', () => {
            const prefs = getInputPrefs();
            applyCSSVars(prefs);
            localStorage.setItem(COLOR_PREFS_KEY, JSON.stringify(prefs));
            document.getElementById('customizerPanel').classList.remove('open');
        });

        // Reset
        document.getElementById('customizerReset').addEventListener('click', () => {
            localStorage.removeItem(COLOR_PREFS_KEY);
            const defaults = presetThemes.navy;
            applyCSSVars({ ...defaults, success: '#10b981', warning: '#f59e0b', danger: '#ef4444', bgBody: '#f4f7fa', daySelected: '#00275e' });
            syncInputsToPrefs({ ...defaults, success: '#10b981', warning: '#f59e0b', danger: '#ef4444', bgBody: '#f4f7fa', daySelected: '#00275e' });
            document.querySelectorAll('.preset-swatch').forEach(s => s.classList.remove('active'));
            document.querySelector('[data-preset="navy"]').classList.add('active');
        });
    })();
