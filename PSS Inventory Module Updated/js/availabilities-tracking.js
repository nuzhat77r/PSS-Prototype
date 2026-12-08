// ─── FLIGHT DATA ──────────────────────────────────────────────────────────
        const ALL_FLIGHTS = [
            {
                id: 1, flightNumber: 'BS101', departure: 'DAC', arrival: 'CGP',
                date: '2025-11-05', timeInfo: '05 Nov 2025 • 07:00 → 07:55',
                capacity: 72, confirmed: 28, ticketed: 34, available: 38, load: '47.2%',
                openForSale: true,
                rbds: [
                    { rbd:'A', cabin:'P- Premium Economy', offer:72, confirmed:10, ticketed:12, available:60, nestGroup:1, nestType:'No Nesting', nestLevel:1, template:'CGP 2025', navs:'LA' },
                    { rbd:'B', cabin:'Y- Economy Flex',    offer:72, confirmed:8,  ticketed:10, available:54, nestGroup:2, nestType:'Horizontal', nestLevel:5, template:'DAC 2025', navs:'L5' },
                    { rbd:'C', cabin:'C- Business',        offer:72, confirmed:6,  ticketed:8,  available:58, nestGroup:3, nestType:'Vertical',   nestLevel:8, template:'CXB 2025', navs:'L8' },
                    { rbd:'D', cabin:'D- Premium',         offer:72, confirmed:4,  ticketed:4,  available:68, nestGroup:1, nestType:'No Nesting', nestLevel:3, template:'CGP 2025', navs:'L7' }
                ]
            },
            {
                id: 2, flightNumber: 'BS102', departure: 'CGP', arrival: 'DAC',
                date: '2025-11-06', timeInfo: '06 Nov 2025 • 09:00 → 09:55',
                capacity: 180, confirmed: 82, ticketed: 95, available: 85, load: '52.8%',
                openForSale: true,
                rbds: [
                    { rbd:'E', cabin:'Y- Economy Light',   offer:180, confirmed:35, ticketed:40, available:140, nestGroup:2, nestType:'No Nesting', nestLevel:4,  template:'DAC 2025',     navs:'LA' },
                    { rbd:'F', cabin:'F- First Class',     offer:180, confirmed:12, ticketed:14, available:166, nestGroup:1, nestType:'Horizontal', nestLevel:7,  template:'DAC 2025',     navs:'L5' },
                    { rbd:'G', cabin:'Y- Economy Light',   offer:180, confirmed:18, ticketed:22, available:158, nestGroup:3, nestType:'Vertical',   nestLevel:9,  template:'CGP 2025',     navs:'L8' },
                    { rbd:'H', cabin:'Y- Economy Value',   offer:180, confirmed:11, ticketed:13, available:167, nestGroup:1, nestType:'No Nesting', nestLevel:2,  template:'CGP 2025',     navs:'L7' },
                    { rbd:'I', cabin:'C- Business',        offer:180, confirmed:6,  ticketed:6,  available:174, nestGroup:4, nestType:'Hybrid',     nestLevel:14, template:'Premium 2025', navs:'LA' }
                ]
            },
            {
                id: 3, flightNumber: 'BS103', departure: 'DAC', arrival: 'JSR',
                date: '2025-11-06', timeInfo: '06 Nov 2025 • 14:30 → 15:40',
                capacity: 72, confirmed: 24, ticketed: 28, available: 44, load: '38.9%',
                openForSale: false,
                rbds: [
                    { rbd:'J', cabin:'F- First Class',     offer:72, confirmed:8,  ticketed:9,  available:63, nestGroup:1, nestType:'No Nesting', nestLevel:2, template:'JSR 2025', navs:'LA' },
                    { rbd:'K', cabin:'Y- Economy Flex',    offer:72, confirmed:10, ticketed:12, available:60, nestGroup:2, nestType:'Horizontal', nestLevel:6, template:'DAC 2025', navs:'L5' },
                    { rbd:'L', cabin:'Y- Economy Value',   offer:72, confirmed:6,  ticketed:7,  available:65, nestGroup:3, nestType:'Vertical',   nestLevel:9, template:'JSR 2025', navs:'L8' }
                ]
            },
            {
                id: 4, flightNumber: 'BS104', departure: 'DAC', arrival: 'CXB',
                date: '2025-11-07', timeInfo: '07 Nov 2025 • 11:00 → 11:45',
                capacity: 320, confirmed: 210, ticketed: 228, available: 92, load: '71.3%',
                openForSale: true,
                rbds: [
                    { rbd:'M', cabin:'Y- Economy',         offer:320, confirmed:80, ticketed:88,  available:232, nestGroup:3, nestType:'No Nesting', nestLevel:6,  template:'CXB 2025',     navs:'LA' },
                    { rbd:'N', cabin:'Y- Economy Basic',   offer:320, confirmed:55, ticketed:60,  available:260, nestGroup:2, nestType:'Horizontal', nestLevel:11, template:'DAC 2025',     navs:'L5' },
                    { rbd:'O', cabin:'Y- Economy Value',   offer:320, confirmed:40, ticketed:45,  available:275, nestGroup:4, nestType:'Vertical',   nestLevel:13, template:'CXB 2025',     navs:'L8' },
                    { rbd:'P', cabin:'P- Premium Economy', offer:320, confirmed:20, ticketed:22,  available:298, nestGroup:1, nestType:'No Nesting', nestLevel:5,  template:'CGP 2025',     navs:'L7' },
                    { rbd:'Q', cabin:'C- Business',        offer:320, confirmed:10, ticketed:10,  available:310, nestGroup:3, nestType:'Hybrid',     nestLevel:15, template:'Premium 2025', navs:'LA' },
                    { rbd:'R', cabin:'Y- Economy Promo',   offer:320, confirmed:5,  ticketed:3,   available:317, nestGroup:2, nestType:'Horizontal', nestLevel:9,  template:'Basic 2025',   navs:'L9' }
                ]
            },
            {
                id: 5, flightNumber: 'BS105', departure: 'DAC', arrival: 'ZYL',
                date: '2025-11-08', timeInfo: '08 Nov 2025 • 13:00 → 14:20',
                capacity: 148, confirmed: 78, ticketed: 88, available: 60, load: '59.5%',
                openForSale: true,
                rbds: [
                    { rbd:'S', cabin:'Y- Economy',         offer:148, confirmed:40, ticketed:45, available:103, nestGroup:2, nestType:'No Nesting', nestLevel:3,  template:'ZYL 2025', navs:'LA' },
                    { rbd:'T', cabin:'C- Business Promo',  offer:148, confirmed:18, ticketed:20, available:128, nestGroup:1, nestType:'Horizontal', nestLevel:6,  template:'DAC 2025', navs:'L5' },
                    { rbd:'U', cabin:'Y- Economy Promo',   offer:148, confirmed:12, ticketed:15, available:133, nestGroup:3, nestType:'Vertical',   nestLevel:10, template:'ZYL 2025', navs:'L8' },
                    { rbd:'V', cabin:'Y- Economy Flex',    offer:148, confirmed:8,  ticketed:8,  available:140, nestGroup:1, nestType:'No Nesting', nestLevel:4,  template:'ZYL 2025', navs:'L7' }
                ]
            },
            {
                id: 6, flightNumber: 'BS106', departure: 'CXB', arrival: 'DAC',
                date: '2025-11-08', timeInfo: '08 Nov 2025 • 14:00 → 14:45',
                capacity: 72, confirmed: 12, ticketed: 15, available: 57, load: '20.8%',
                openForSale: false,
                rbds: [
                    { rbd:'W', cabin:'Y- Economy',         offer:72, confirmed:5, ticketed:6,  available:66, nestGroup:1, nestType:'No Nesting', nestLevel:3,  template:'DAC 2025', navs:'LA' },
                    { rbd:'X', cabin:'Y- Economy Promo',   offer:72, confirmed:4, ticketed:5,  available:67, nestGroup:2, nestType:'Horizontal', nestLevel:8,  template:'DAC 2025', navs:'L5' },
                    { rbd:'Y', cabin:'Y- Economy',         offer:72, confirmed:2, ticketed:3,  available:69, nestGroup:3, nestType:'Vertical',   nestLevel:12, template:'CXB 2025', navs:'L8' },
                    { rbd:'Z', cabin:'Y- Economy Basic',   offer:72, confirmed:1, ticketed:1,  available:71, nestGroup:1, nestType:'No Nesting', nestLevel:4,  template:'CGP 2025', navs:'L7' }
                ]
            },
            {
                id: 7, flightNumber: 'BS107', departure: 'ZYL', arrival: 'DAC',
                date: '2025-11-09', timeInfo: '09 Nov 2025 • 15:00 → 16:20',
                capacity: 96, confirmed: 42, ticketed: 48, available: 48, load: '50.0%',
                openForSale: true,
                rbds: [
                    { rbd:'A', cabin:'P- Premium Economy', offer:96, confirmed:8,  ticketed:10, available:86, nestGroup:2, nestType:'No Nesting', nestLevel:5,  template:'DAC 2025', navs:'LA' },
                    { rbd:'C', cabin:'C- Business',        offer:96, confirmed:14, ticketed:16, available:80, nestGroup:1, nestType:'Horizontal', nestLevel:7,  template:'ZYL 2025', navs:'L5' },
                    { rbd:'E', cabin:'Y- Economy Light',   offer:96, confirmed:20, ticketed:22, available:74, nestGroup:3, nestType:'Vertical',   nestLevel:10, template:'ZYL 2025', navs:'L8' }
                ]
            },
            {
                id: 8, flightNumber: 'BS108', departure: 'DAC', arrival: 'SPD',
                date: '2025-11-09', timeInfo: '09 Nov 2025 • 10:15 → 11:30',
                capacity: 72, confirmed: 18, ticketed: 20, available: 52, load: '27.8%',
                openForSale: false,
                rbds: [
                    { rbd:'G', cabin:'Y- Economy Light',   offer:72, confirmed:8,  ticketed:9,  available:63, nestGroup:1, nestType:'No Nesting', nestLevel:2, template:'SPD 2025', navs:'LA' },
                    { rbd:'I', cabin:'C- Business',        offer:72, confirmed:4,  ticketed:5,  available:67, nestGroup:2, nestType:'Horizontal', nestLevel:5, template:'DAC 2025', navs:'L5' },
                    { rbd:'K', cabin:'Y- Economy Flex',    offer:72, confirmed:4,  ticketed:4,  available:68, nestGroup:3, nestType:'Vertical',   nestLevel:8, template:'SPD 2025', navs:'L8' },
                    { rbd:'M', cabin:'Y- Economy',         offer:72, confirmed:2,  ticketed:2,  available:70, nestGroup:1, nestType:'No Nesting', nestLevel:3, template:'SPD 2025', navs:'L7' }
                ]
            },
            {
                id: 9, flightNumber: 'BS110', departure: 'DAC', arrival: 'BZL',
                date: '2025-11-10', timeInfo: '10 Nov 2025 • 06:30 → 07:20',
                capacity: 240, confirmed: 165, ticketed: 178, available: 62, load: '74.2%',
                openForSale: true,
                rbds: [
                    { rbd:'N', cabin:'Y- Economy Basic',   offer:240, confirmed:70, ticketed:76, available:164, nestGroup:1, nestType:'No Nesting', nestLevel:2, template:'BZL 2025',     navs:'LA' },
                    { rbd:'O', cabin:'Y- Economy Value',   offer:240, confirmed:50, ticketed:55, available:185, nestGroup:2, nestType:'Horizontal', nestLevel:5, template:'DAC 2025',     navs:'L5' },
                    { rbd:'P', cabin:'P- Premium Economy', offer:240, confirmed:30, ticketed:32, available:208, nestGroup:3, nestType:'Vertical',   nestLevel:7, template:'BZL 2025',     navs:'L8' },
                    { rbd:'Q', cabin:'C- Business',        offer:240, confirmed:15, ticketed:15, available:225, nestGroup:4, nestType:'Hybrid',     nestLevel:12, template:'Premium 2025', navs:'LA' }
                ]
            },
            {
                id: 10, flightNumber: 'BS111', departure: 'BZL', arrival: 'DAC',
                date: '2025-11-10', timeInfo: '10 Nov 2025 • 09:00 → 09:50',
                capacity: 96, confirmed: 30, ticketed: 36, available: 60, load: '37.5%',
                openForSale: true,
                rbds: [
                    { rbd:'R', cabin:'Y- Economy Promo',   offer:96, confirmed:15, ticketed:18, available:78, nestGroup:1, nestType:'No Nesting', nestLevel:3, template:'DAC 2025', navs:'LA' },
                    { rbd:'S', cabin:'Y- Economy',         offer:96, confirmed:10, ticketed:12, available:84, nestGroup:2, nestType:'Horizontal', nestLevel:6, template:'DAC 2025', navs:'L5' },
                    { rbd:'T', cabin:'C- Business Promo',  offer:96, confirmed:5,  ticketed:6,  available:90, nestGroup:1, nestType:'No Nesting', nestLevel:4, template:'BZL 2025', navs:'L7' }
                ]
            },
            {
                id: 11, flightNumber: 'BS113', departure: 'DAC', arrival: 'RJH',
                date: '2025-11-11', timeInfo: '11 Nov 2025 • 08:00 → 09:05',
                capacity: 450, confirmed: 300, ticketed: 324, available: 126, load: '72.0%',
                openForSale: true,
                rbds: [
                    { rbd:'U', cabin:'Y- Economy Promo',   offer:450, confirmed:120, ticketed:130, available:320, nestGroup:2, nestType:'No Nesting', nestLevel:4,  template:'RJH 2025',     navs:'LA' },
                    { rbd:'V', cabin:'Y- Economy Flex',    offer:450, confirmed:80,  ticketed:88,  available:362, nestGroup:1, nestType:'Horizontal', nestLevel:8,  template:'DAC 2025',     navs:'L5' },
                    { rbd:'W', cabin:'Y- Economy',         offer:450, confirmed:60,  ticketed:65,  available:385, nestGroup:3, nestType:'Vertical',   nestLevel:11, template:'RJH 2025',     navs:'L8' },
                    { rbd:'X', cabin:'Y- Economy Promo',   offer:450, confirmed:25,  ticketed:28,  available:422, nestGroup:1, nestType:'No Nesting', nestLevel:5,  template:'RJH 2025',     navs:'L7' },
                    { rbd:'Y', cabin:'Y- Economy',         offer:450, confirmed:15,  ticketed:13,  available:437, nestGroup:2, nestType:'Horizontal', nestLevel:9,  template:'Basic 2025',   navs:'L9' }
                ]
            },
            {
                id: 12, flightNumber: 'BS114', departure: 'RJH', arrival: 'DAC',
                date: '2025-11-11', timeInfo: '11 Nov 2025 • 11:30 → 12:35',
                capacity: 72, confirmed: 8, ticketed: 10, available: 62, load: '13.9%',
                openForSale: false,
                rbds: [
                    { rbd:'Z', cabin:'Y- Economy Basic',   offer:72, confirmed:4, ticketed:5, available:67, nestGroup:1, nestType:'No Nesting', nestLevel:2, template:'DAC 2025', navs:'LA' },
                    { rbd:'A', cabin:'P- Premium Economy', offer:72, confirmed:2, ticketed:3, available:69, nestGroup:2, nestType:'Horizontal', nestLevel:5, template:'DAC 2025', navs:'L5' },
                    { rbd:'B', cabin:'Y- Economy Flex',    offer:72, confirmed:2, ticketed:2, available:70, nestGroup:3, nestType:'Vertical',   nestLevel:7, template:'RJH 2025', navs:'L8' }
                ]
            },
            {
                id: 13, flightNumber: 'BS116', departure: 'CGP', arrival: 'CXB',
                date: '2025-11-12', timeInfo: '12 Nov 2025 • 10:45 → 11:30',
                capacity: 180, confirmed: 142, ticketed: 155, available: 25, load: '86.1%',
                openForSale: true,
                rbds: [
                    { rbd:'C', cabin:'C- Business',        offer:180, confirmed:55, ticketed:60, available:120, nestGroup:2, nestType:'No Nesting', nestLevel:3,  template:'CXB 2025',     navs:'LA' },
                    { rbd:'D', cabin:'D- Premium',         offer:180, confirmed:40, ticketed:44, available:136, nestGroup:1, nestType:'Horizontal', nestLevel:6,  template:'CGP 2025',     navs:'L5' },
                    { rbd:'E', cabin:'Y- Economy Light',   offer:180, confirmed:30, ticketed:33, available:147, nestGroup:3, nestType:'Hybrid',     nestLevel:13, template:'Premium 2025', navs:'LA' },
                    { rbd:'F', cabin:'F- First Class',     offer:180, confirmed:17, ticketed:18, available:162, nestGroup:2, nestType:'Horizontal', nestLevel:8,  template:'Basic 2025',   navs:'L9' }
                ]
            },
            {
                id: 14, flightNumber: 'BS118', departure: 'DAC', arrival: 'ZYL',
                date: '2025-11-12', timeInfo: '12 Nov 2025 • 16:00 → 17:15',
                capacity: 320, confirmed: 268, ticketed: 285, available: 35, load: '89.1%',
                openForSale: true,
                rbds: [
                    { rbd:'G', cabin:'Y- Economy Light',   offer:320, confirmed:110, ticketed:118, available:202, nestGroup:3, nestType:'No Nesting', nestLevel:5,  template:'ZYL 2025',     navs:'LA' },
                    { rbd:'H', cabin:'Y- Economy Value',   offer:320, confirmed:80,  ticketed:86,  available:234, nestGroup:2, nestType:'Horizontal', nestLevel:9,  template:'DAC 2025',     navs:'L5' },
                    { rbd:'I', cabin:'C- Business',        offer:320, confirmed:42,  ticketed:45,  available:275, nestGroup:4, nestType:'Vertical',   nestLevel:12, template:'ZYL 2025',     navs:'L8' },
                    { rbd:'J', cabin:'F- First Class',     offer:320, confirmed:22,  ticketed:22,  available:298, nestGroup:1, nestType:'No Nesting', nestLevel:6,  template:'ZYL 2025',     navs:'L7' },
                    { rbd:'K', cabin:'Y- Economy Flex',    offer:320, confirmed:10,  ticketed:10,  available:310, nestGroup:3, nestType:'Hybrid',     nestLevel:14, template:'Premium 2025', navs:'LA' },
                    { rbd:'L', cabin:'Y- Economy Value',   offer:320, confirmed:4,   ticketed:4,   available:316, nestGroup:2, nestType:'Horizontal', nestLevel:10, template:'Basic 2025',   navs:'L9' }
                ]
            },
            {
                id: 15, flightNumber: 'BS120', departure: 'ZYL', arrival: 'CGP',
                date: '2025-11-13', timeInfo: '13 Nov 2025 • 07:30 → 09:10',
                capacity: 96, confirmed: 40, ticketed: 45, available: 51, load: '46.9%',
                openForSale: false,
                rbds: [
                    { rbd:'M', cabin:'Y- Economy',         offer:96, confirmed:22, ticketed:25, available:71, nestGroup:1, nestType:'No Nesting', nestLevel:3, template:'CGP 2025', navs:'LA' },
                    { rbd:'N', cabin:'Y- Economy Basic',   offer:96, confirmed:12, ticketed:14, available:82, nestGroup:2, nestType:'Horizontal', nestLevel:7, template:'ZYL 2025', navs:'L5' },
                    { rbd:'O', cabin:'Y- Economy Value',   offer:96, confirmed:6,  ticketed:6,  available:90, nestGroup:3, nestType:'Vertical',   nestLevel:9, template:'CGP 2025', navs:'L8' }
                ]
            },
            {
                id: 16, flightNumber: 'BS122', departure: 'DAC', arrival: 'JSR',
                date: '2025-11-13', timeInfo: '13 Nov 2025 • 12:00 → 13:10',
                capacity: 148, confirmed: 90, ticketed: 98, available: 50, load: '66.2%',
                openForSale: true,
                rbds: [
                    { rbd:'P', cabin:'P- Premium Economy', offer:148, confirmed:30, ticketed:32, available:116, nestGroup:2, nestType:'No Nesting', nestLevel:4,  template:'JSR 2025',     navs:'LA' },
                    { rbd:'Q', cabin:'C- Business',        offer:148, confirmed:25, ticketed:28, available:120, nestGroup:1, nestType:'Horizontal', nestLevel:7,  template:'DAC 2025',     navs:'L5' },
                    { rbd:'R', cabin:'Y- Economy Promo',   offer:148, confirmed:20, ticketed:22, available:126, nestGroup:3, nestType:'Vertical',   nestLevel:10, template:'JSR 2025',     navs:'L8' },
                    { rbd:'S', cabin:'Y- Economy',         offer:148, confirmed:15, ticketed:16, available:132, nestGroup:4, nestType:'Hybrid',     nestLevel:13, template:'Premium 2025', navs:'LA' }
                ]
            },
            {
                id: 17, flightNumber: 'BS124', departure: 'JSR', arrival: 'DAC',
                date: '2025-11-13', timeInfo: '13 Nov 2025 • 15:30 → 16:40',
                capacity: 72, confirmed: 22, ticketed: 25, available: 47, load: '34.7%',
                openForSale: false,
                rbds: [
                    { rbd:'T', cabin:'C- Business Promo',  offer:72, confirmed:8,  ticketed:9,  available:63, nestGroup:1, nestType:'No Nesting', nestLevel:2, template:'DAC 2025', navs:'LA' },
                    { rbd:'U', cabin:'Y- Economy Promo',   offer:72, confirmed:8,  ticketed:10, available:62, nestGroup:2, nestType:'Horizontal', nestLevel:5, template:'DAC 2025', navs:'L5' },
                    { rbd:'V', cabin:'Y- Economy Flex',    offer:72, confirmed:6,  ticketed:6,  available:66, nestGroup:1, nestType:'No Nesting', nestLevel:3, template:'JSR 2025', navs:'L7' }
                ]
            },
            {
                id: 18, flightNumber: 'BS126', departure: 'DAC', arrival: 'CXB',
                date: '2025-11-14', timeInfo: '14 Nov 2025 • 08:30 → 09:15',
                capacity: 450, confirmed: 362, ticketed: 388, available: 62, load: '86.2%',
                openForSale: true,
                rbds: [
                    { rbd:'W', cabin:'Y- Economy',         offer:450, confirmed:150, ticketed:162, available:288, nestGroup:3, nestType:'No Nesting', nestLevel:6,  template:'CXB 2025',     navs:'LA' },
                    { rbd:'X', cabin:'Y- Economy Promo',   offer:450, confirmed:100, ticketed:108, available:342, nestGroup:2, nestType:'Horizontal', nestLevel:10, template:'DAC 2025',     navs:'L5' },
                    { rbd:'Y', cabin:'Y- Economy',         offer:450, confirmed:60,  ticketed:65,  available:385, nestGroup:4, nestType:'Vertical',   nestLevel:13, template:'CXB 2025',     navs:'L8' },
                    { rbd:'Z', cabin:'Y- Economy Basic',   offer:450, confirmed:30,  ticketed:32,  available:418, nestGroup:1, nestType:'No Nesting', nestLevel:5,  template:'CGP 2025',     navs:'L7' },
                    { rbd:'A', cabin:'P- Premium Economy', offer:450, confirmed:15,  ticketed:16,  available:434, nestGroup:3, nestType:'Hybrid',     nestLevel:15, template:'Premium 2025', navs:'LA' },
                    { rbd:'C', cabin:'C- Business',        offer:450, confirmed:7,   ticketed:5,   available:445, nestGroup:2, nestType:'Horizontal', nestLevel:9,  template:'Basic 2025',   navs:'L9' }
                ]
            },
            {
                id: 19, flightNumber: 'BS128', departure: 'CXB', arrival: 'CGP',
                date: '2025-11-14', timeInfo: '14 Nov 2025 • 11:00 → 11:55',
                capacity: 96, confirmed: 50, ticketed: 56, available: 40, load: '58.3%',
                openForSale: true,
                rbds: [
                    { rbd:'D', cabin:'D- Premium',         offer:96, confirmed:22, ticketed:25, available:71, nestGroup:1, nestType:'No Nesting', nestLevel:3, template:'CGP 2025', navs:'LA' },
                    { rbd:'E', cabin:'Y- Economy Light',   offer:96, confirmed:18, ticketed:20, available:76, nestGroup:2, nestType:'Horizontal', nestLevel:6, template:'CXB 2025', navs:'L5' },
                    { rbd:'F', cabin:'F- First Class',     offer:96, confirmed:10, ticketed:11, available:85, nestGroup:3, nestType:'Vertical',   nestLevel:9, template:'CGP 2025', navs:'L8' }
                ]
            },
            {
                id: 20, flightNumber: 'BS130', departure: 'DAC', arrival: 'SPD',
                date: '2025-11-15', timeInfo: '15 Nov 2025 • 07:00 → 08:20',
                capacity: 240, confirmed: 210, ticketed: 222, available: 18, load: '92.5%',
                openForSale: true,
                rbds: [
                    { rbd:'G', cabin:'Y- Economy Light',   offer:240, confirmed:90,  ticketed:95,  available:145, nestGroup:2, nestType:'No Nesting', nestLevel:4,  template:'SPD 2025',     navs:'LA' },
                    { rbd:'H', cabin:'Y- Economy Value',   offer:240, confirmed:70,  ticketed:75,  available:165, nestGroup:1, nestType:'Horizontal', nestLevel:7,  template:'DAC 2025',     navs:'L5' },
                    { rbd:'I', cabin:'C- Business',        offer:240, confirmed:30,  ticketed:32,  available:208, nestGroup:3, nestType:'Vertical',   nestLevel:10, template:'SPD 2025',     navs:'L8' },
                    { rbd:'J', cabin:'F- First Class',     offer:240, confirmed:20,  ticketed:20,  available:220, nestGroup:4, nestType:'Hybrid',     nestLevel:14, template:'Premium 2025', navs:'LA' }
                ]
            },
            {
                id: 21, flightNumber: 'BS132', departure: 'SPD', arrival: 'DAC',
                date: '2025-11-15', timeInfo: '15 Nov 2025 • 10:30 → 11:50',
                capacity: 72, confirmed: 14, ticketed: 16, available: 56, load: '22.2%',
                openForSale: false,
                rbds: [
                    { rbd:'K', cabin:'Y- Economy Flex',    offer:72, confirmed:6,  ticketed:7,  available:65, nestGroup:1, nestType:'No Nesting', nestLevel:2, template:'DAC 2025', navs:'LA' },
                    { rbd:'L', cabin:'Y- Economy Value',   offer:72, confirmed:5,  ticketed:6,  available:66, nestGroup:2, nestType:'Horizontal', nestLevel:5, template:'DAC 2025', navs:'L5' },
                    { rbd:'M', cabin:'Y- Economy',         offer:72, confirmed:3,  ticketed:3,  available:69, nestGroup:1, nestType:'No Nesting', nestLevel:3, template:'SPD 2025', navs:'L7' }
                ]
            },
            {
                id: 22, flightNumber: 'BS135', departure: 'DAC', arrival: 'BZL',
                date: '2025-11-16', timeInfo: '16 Nov 2025 • 09:15 → 10:05',
                capacity: 148, confirmed: 96, ticketed: 104, available: 44, load: '70.3%',
                openForSale: true,
                rbds: [
                    { rbd:'N', cabin:'Y- Economy Basic',   offer:148, confirmed:42, ticketed:46, available:102, nestGroup:2, nestType:'No Nesting', nestLevel:3,  template:'BZL 2025',     navs:'LA' },
                    { rbd:'O', cabin:'Y- Economy Value',   offer:148, confirmed:28, ticketed:30, available:118, nestGroup:1, nestType:'Horizontal', nestLevel:6,  template:'DAC 2025',     navs:'L5' },
                    { rbd:'P', cabin:'P- Premium Economy', offer:148, confirmed:18, ticketed:20, available:128, nestGroup:3, nestType:'Vertical',   nestLevel:8,  template:'BZL 2025',     navs:'L8' },
                    { rbd:'Q', cabin:'C- Business',        offer:148, confirmed:8,  ticketed:8,  available:140, nestGroup:4, nestType:'Hybrid',     nestLevel:12, template:'Premium 2025', navs:'LA' }
                ]
            },
            {
                id: 23, flightNumber: 'BS137', departure: 'CGP', arrival: 'JSR',
                date: '2025-11-16', timeInfo: '16 Nov 2025 • 14:00 → 15:30',
                capacity: 96, confirmed: 32, ticketed: 36, available: 60, load: '37.5%',
                openForSale: true,
                rbds: [
                    { rbd:'R', cabin:'Y- Economy Promo',   offer:96, confirmed:15, ticketed:17, available:79, nestGroup:1, nestType:'No Nesting', nestLevel:4, template:'JSR 2025', navs:'LA' },
                    { rbd:'S', cabin:'Y- Economy',         offer:96, confirmed:10, ticketed:12, available:84, nestGroup:2, nestType:'Horizontal', nestLevel:7, template:'CGP 2025', navs:'L5' },
                    { rbd:'T', cabin:'C- Business Promo',  offer:96, confirmed:7,  ticketed:7,  available:89, nestGroup:3, nestType:'Vertical',   nestLevel:9, template:'JSR 2025', navs:'L8' }
                ]
            },
            {
                id: 24, flightNumber: 'BS139', departure: 'DAC', arrival: 'RJH',
                date: '2025-11-17', timeInfo: '17 Nov 2025 • 06:45 → 07:55',
                capacity: 320, confirmed: 290, ticketed: 305, available: 15, load: '95.3%',
                openForSale: true,
                rbds: [
                    { rbd:'U', cabin:'Y- Economy Promo',   offer:320, confirmed:120, ticketed:128, available:192, nestGroup:3, nestType:'No Nesting', nestLevel:5,  template:'RJH 2025',     navs:'LA' },
                    { rbd:'V', cabin:'Y- Economy Flex',    offer:320, confirmed:80,  ticketed:85,  available:235, nestGroup:2, nestType:'Horizontal', nestLevel:9,  template:'DAC 2025',     navs:'L5' },
                    { rbd:'W', cabin:'Y- Economy',         offer:320, confirmed:50,  ticketed:54,  available:266, nestGroup:4, nestType:'Vertical',   nestLevel:12, template:'RJH 2025',     navs:'L8' },
                    { rbd:'X', cabin:'Y- Economy Promo',   offer:320, confirmed:25,  ticketed:25,  available:295, nestGroup:1, nestType:'No Nesting', nestLevel:6,  template:'RJH 2025',     navs:'L7' },
                    { rbd:'Y', cabin:'Y- Economy',         offer:320, confirmed:12,  ticketed:10,  available:310, nestGroup:3, nestType:'Hybrid',     nestLevel:15, template:'Premium 2025', navs:'LA' },
                    { rbd:'Z', cabin:'Y- Economy Basic',   offer:320, confirmed:3,   ticketed:3,   available:317, nestGroup:2, nestType:'Horizontal', nestLevel:10, template:'Basic 2025',   navs:'L9' }
                ]
            },
            {
                id: 25, flightNumber: 'BS141', departure: 'RJH', arrival: 'CGP',
                date: '2025-11-17', timeInfo: '17 Nov 2025 • 10:00 → 11:45',
                capacity: 72, confirmed: 28, ticketed: 32, available: 40, load: '44.4%',
                openForSale: false,
                rbds: [
                    { rbd:'A', cabin:'P- Premium Economy', offer:72, confirmed:12, ticketed:14, available:58, nestGroup:1, nestType:'No Nesting', nestLevel:3, template:'CGP 2025', navs:'LA' },
                    { rbd:'B', cabin:'Y- Economy Flex',    offer:72, confirmed:10, ticketed:12, available:60, nestGroup:2, nestType:'Horizontal', nestLevel:6, template:'RJH 2025', navs:'L5' },
                    { rbd:'C', cabin:'C- Business',        offer:72, confirmed:6,  ticketed:6,  available:66, nestGroup:3, nestType:'Vertical',   nestLevel:8, template:'CGP 2025', navs:'L8' }
                ]
            },
            {
                id: 26, flightNumber: 'BS143', departure: 'DAC', arrival: 'CXB',
                date: '2025-11-18', timeInfo: '18 Nov 2025 • 13:30 → 14:15',
                capacity: 240, confirmed: 130, ticketed: 145, available: 95, load: '60.4%',
                openForSale: true,
                rbds: [
                    { rbd:'D', cabin:'D- Premium',         offer:240, confirmed:50, ticketed:55, available:185, nestGroup:3, nestType:'No Nesting', nestLevel:6,  template:'CXB 2025',     navs:'LA' },
                    { rbd:'E', cabin:'Y- Economy Light',   offer:240, confirmed:40, ticketed:44, available:196, nestGroup:2, nestType:'Horizontal', nestLevel:10, template:'DAC 2025',     navs:'L5' },
                    { rbd:'F', cabin:'F- First Class',     offer:240, confirmed:22, ticketed:24, available:216, nestGroup:4, nestType:'Vertical',   nestLevel:13, template:'CXB 2025',     navs:'L8' },
                    { rbd:'G', cabin:'Y- Economy Light',   offer:240, confirmed:12, ticketed:14, available:226, nestGroup:1, nestType:'No Nesting', nestLevel:5,  template:'CGP 2025',     navs:'L7' },
                    { rbd:'H', cabin:'Y- Economy Value',   offer:240, confirmed:6,  ticketed:8,  available:232, nestGroup:3, nestType:'Hybrid',     nestLevel:15, template:'Premium 2025', navs:'LA' }
                ]
            },
            {
                id: 27, flightNumber: 'BS145', departure: 'ZYL', arrival: 'CXB',
                date: '2025-11-18', timeInfo: '18 Nov 2025 • 16:15 → 18:00',
                capacity: 148, confirmed: 136, ticketed: 142, available: 6, load: '96.0%',
                openForSale: true,
                rbds: [
                    { rbd:'I', cabin:'C- Business',        offer:148, confirmed:55, ticketed:58, available:90,  nestGroup:2, nestType:'No Nesting', nestLevel:4,  template:'CXB 2025',     navs:'LA' },
                    { rbd:'J', cabin:'F- First Class',     offer:148, confirmed:40, ticketed:42, available:106, nestGroup:1, nestType:'Horizontal', nestLevel:7,  template:'ZYL 2025',     navs:'L5' },
                    { rbd:'K', cabin:'Y- Economy Flex',    offer:148, confirmed:28, ticketed:28, available:120, nestGroup:3, nestType:'Hybrid',     nestLevel:13, template:'Premium 2025', navs:'LA' },
                    { rbd:'L', cabin:'Y- Economy Value',   offer:148, confirmed:13, ticketed:14, available:134, nestGroup:2, nestType:'Horizontal', nestLevel:9,  template:'Basic 2025',   navs:'L9' }
                ]
            },
            {
                id: 28, flightNumber: 'BS147', departure: 'DAC', arrival: 'JSR',
                date: '2025-11-19', timeInfo: '19 Nov 2025 • 08:00 → 09:05',
                capacity: 96, confirmed: 34, ticketed: 38, available: 58, load: '39.6%',
                openForSale: false,
                rbds: [
                    { rbd:'M', cabin:'Y- Economy',         offer:96, confirmed:14, ticketed:16, available:80, nestGroup:1, nestType:'No Nesting', nestLevel:3, template:'JSR 2025', navs:'LA' },
                    { rbd:'N', cabin:'Y- Economy Basic',   offer:96, confirmed:10, ticketed:12, available:84, nestGroup:2, nestType:'Horizontal', nestLevel:6, template:'DAC 2025', navs:'L5' },
                    { rbd:'O', cabin:'Y- Economy Value',   offer:96, confirmed:6,  ticketed:7,  available:89, nestGroup:3, nestType:'Vertical',   nestLevel:9, template:'JSR 2025', navs:'L8' },
                    { rbd:'P', cabin:'P- Premium Economy', offer:96, confirmed:4,  ticketed:3,  available:93, nestGroup:1, nestType:'No Nesting', nestLevel:4, template:'JSR 2025', navs:'L7' }
                ]
            }
        ];

        // RBD letter → cabin category mapping for cabin filter
        const RBD_TO_CABIN = {
            'Y':'Y - Economy','B':'Y - Economy','H':'Y - Economy','U':'Y - Economy',
            'G':'Y - Economy','E':'Y - Economy','N':'Y - Economy',
            'C':'C - Business','D':'D - Premium','T':'C - Business',
            'F':'F - First Class','J':'F - First Class',
            'A':'P - Premium Economy Class','P':'P - Premium Economy Class'
        };

        // ─── EDITABLE OFFER COLUMN ────────────────────────────────────────────────
        (function () {   // offers confirmed earlier are re-applied when the page opens
            try {
                const sv = JSON.parse(localStorage.getItem('availOfferEdits') || '{}');
                ALL_FLIGHTS.forEach(fl => fl.rbds.forEach(r => { const v = sv[fl.id + '|' + r.rbd]; if (v != null && v !== r.offer) { r.available = Math.max(0, r.available + (v - r.offer)); r.offer = v; } }));
            } catch (e) { /* ignore */ }
        })();
        const OFFER = { edits: {}, flash: new Set() };     // edits[key] = { fid, rbd, raw }
        const offKey = (fid, rbd) => fid + '|' + rbd;
        const findR = (fid, rbd) => { const fl = ALL_FLIGHTS.find(x => x.id === fid); return fl ? { fl, r: fl.rbds.find(x => x.rbd === rbd) } : {}; };
        function offerCheck(r, raw) {
            if (String(raw).trim() === '' || !/^\d+$/.test(String(raw).trim())) return 'Enter a whole number (0 or more)';
            const v = +raw; if (v > 9999) return 'The offer cannot exceed 9999';
            if (v < r.confirmed + r.ticketed) return 'The offer cannot be below the ' + (r.confirmed + r.ticketed) + ' seats already confirmed + ticketed';
            return '';
        }
        function offerInput(fid, r) {
            const k = offKey(fid, r.rbd), e = OFFER.edits[k], raw = e ? e.raw : r.offer;
            const bad = e ? offerCheck(r, raw) : '', chg = e && !bad && +raw !== r.offer;
            return '<span class="offer-box"><input type="number" min="0" max="9999" step="1" class="offer-input' + (bad ? ' bad' : chg ? ' changed' : '') + (OFFER.flash.has(k) ? ' flash' : '') + '" data-fid="' + fid + '" data-rbd="' + r.rbd + '" value="' + raw + '"' + (bad ? ' title="' + bad + '"' : '') + ' aria-label="Offer for RBD ' + r.rbd + '">' +
                '<span class="offer-step"><button type="button" class="up" tabindex="-1" aria-label="Increase offer"><i class="fa-solid fa-chevron-up"></i></button>' +
                '<button type="button" class="down" tabindex="-1" aria-label="Decrease offer"><i class="fa-solid fa-chevron-down"></i></button></span></span>';
        }
        function offerSummary() {
            const list = [];
            Object.keys(OFFER.edits).forEach(k => {
                const e = OFFER.edits[k], { fl, r } = findR(e.fid, e.rbd); if (!r) return;
                const bad = offerCheck(r, e.raw);
                if (bad || +e.raw !== r.offer) list.push({ k, fl, r, v: +e.raw, bad });
            });
            return list;
        }
        function updateSaveBtn() {
            const list = offerSummary(), b = document.getElementById('saveChangesBtn');
            const n = document.getElementById('saveChangesN');
            n.textContent = list.length; n.style.display = list.length ? '' : 'none';
            b.disabled = !list.length || list.some(x => x.bad);
            b.title = !list.length ? 'Edit an Offer value to enable saving' : b.disabled ? 'Fix the highlighted offers first' : 'Review and save the offer changes';
        }
        document.addEventListener('click', e => {
            const b = e.target.closest && e.target.closest('.offer-step button'); if (!b) return;
            const inp = b.closest('.offer-box').querySelector('.offer-input');
            if (b.classList.contains('up')) inp.stepUp(); else inp.stepDown();
            inp.dispatchEvent(new Event('input', { bubbles: true }));
            inp.focus();
        });
        document.addEventListener('input', e => {
            const inp = e.target.closest && e.target.closest('.offer-input'); if (!inp) return;
            const fid = +inp.dataset.fid, rbd = inp.dataset.rbd, { r } = findR(fid, rbd), k = offKey(fid, rbd);
            const raw = inp.value, bad = offerCheck(r, raw);
            if (!bad && +raw === r.offer) delete OFFER.edits[k]; else OFFER.edits[k] = { fid, rbd, raw };
            inp.classList.toggle('bad', !!bad); inp.classList.toggle('changed', !bad && +raw !== r.offer);
            if (bad) inp.title = bad; else inp.removeAttribute('title');
            updateSaveBtn();
        });
        function offToast(title, msg) {
            let t = document.getElementById('offToast');
            if (!t) { t = document.createElement('div'); t.id = 'offToast'; t.className = 'off-toast'; document.body.appendChild(t); }
            t.classList.remove('show');
            t.innerHTML = '<div class="ic"><i class="fa-solid fa-check"></i></div><div class="tx"><b>' + title + '</b><span>' + msg + '</span></div><button class="x" title="Close"><i class="fa-solid fa-xmark"></i></button><i class="bar"></i>';
            t.querySelector('.x').onclick = () => t.classList.remove('show');
            void t.offsetWidth; t.classList.add('show');
            clearTimeout(offToast.t); offToast.t = setTimeout(() => t.classList.remove('show'), 3800);
        }
        function closeOffModal() { const m = document.getElementById('offModal'); if (m) m.classList.remove('show'); }
        document.getElementById('saveChangesBtn').addEventListener('click', () => {
            const list = offerSummary(); if (!list.length || list.some(x => x.bad)) return;
            let m = document.getElementById('offModal');
            if (!m) { m = document.createElement('div'); m.id = 'offModal'; m.className = 'off-modal'; document.body.appendChild(m); m.addEventListener('click', e => { if (e.target === m) closeOffModal(); }); }
            const flights = new Set(list.map(x => x.fl.id)).size;
            m.innerHTML = '<div class="off-box"><div class="off-hd"><i class="fa-solid fa-pen-to-square"></i><div>Confirm offer changes<small>' + list.length + ' change' + (list.length > 1 ? 's' : '') + ' in ' + flights + ' flight' + (flights > 1 ? 's' : '') + '</small></div></div>' +
                '<div class="off-body"><table class="off-tbl"><thead><tr><th>Flight</th><th>RBD</th><th>Cabin</th><th>Current offer</th><th>New offer</th><th>Change</th></tr></thead><tbody>' +
                list.map(x => { const d = x.v - x.r.offer; return '<tr><td class="fl">' + x.fl.flightNumber + '/E<small>' + x.fl.departure + ' → ' + x.fl.arrival + ' · ' + x.fl.timeInfo.split(' • ')[0] + '</small></td><td><b>' + x.r.rbd + '</b></td><td>' + x.r.cabin + '</td><td class="old">' + x.r.offer + '</td><td class="new">' + x.v + '</td><td><span class="dl ' + (d > 0 ? 'up' : 'dn') + '">' + (d > 0 ? '+' : '') + d + '</span></td></tr>'; }).join('') + '</tbody></table></div>' +
                '<div class="off-ask">The Available seats of each changed RBD are adjusted by the same amount. Do you want to save these changes?</div>' +
                '<div class="off-ft"><button class="no" id="offNo">Cancel</button><button class="yes" id="offYes"><i class="fa-solid fa-check"></i> Confirm changes</button></div></div>';
            m.classList.add('show');
            document.getElementById('offNo').onclick = closeOffModal;
            document.getElementById('offYes').onclick = () => {
                let sv = {}; try { sv = JSON.parse(localStorage.getItem('availOfferEdits') || '{}'); } catch (e) {}
                OFFER.flash.clear();
                list.forEach(x => { x.r.available = Math.max(0, x.r.available + (x.v - x.r.offer)); x.r.offer = x.v; sv[x.k] = x.v; OFFER.flash.add(x.k); });
                try { localStorage.setItem('availOfferEdits', JSON.stringify(sv)); } catch (e) {}
                OFFER.edits = {}; closeOffModal(); renderPage(); updateSaveBtn();
                setTimeout(() => OFFER.flash.clear(), 2000);
                offToast('Offer changes saved', list.length === 1 ? list[0].fl.flightNumber + '/E · RBD ' + list[0].r.rbd + ' offer updated successfully.' : list.length + ' offers updated successfully.');
            };
        });
        document.addEventListener('keydown', e => { if (e.key === 'Escape') closeOffModal(); });

        // ─── TOGGLE TABLE ─────────────────────────────────────────────────────────
        function toggleTable(tableId) {
            const tableContainer = document.getElementById(tableId);
            const toggleIcon = tableContainer.previousElementSibling.querySelector('.toggle-icon');
            if (tableContainer.classList.contains('expanded')) {
                tableContainer.classList.remove('expanded');
                toggleIcon.classList.remove('expanded');
            } else {
                tableContainer.classList.add('expanded');
                toggleIcon.classList.add('expanded');
            }
        }

        // ─── BUILD FLIGHT ROW HTML ────────────────────────────────────────────────
        function buildFlightHTML(flights) {
            if (flights.length === 0) {
                return `<div style="text-align:center;padding:40px;color:#888;font-size:14px;">
                    <i class="fa-solid fa-plane-slash" style="font-size:32px;margin-bottom:10px;display:block;color:#ccc;"></i>
                    No flights match the selected filters.
                </div>`;
            }
            return flights.map((f, idx) => {
                const parity = idx % 2 === 0 ? 'flight-odd' : 'flight-even';
                const cid = `dynTable_${f.id}`;
                const rbdRows = f.rbds.map(r => `
                    <tr>
                        <td class="table-body-cell rbd-cabin-cell rbd-col" style="text-align:center;">${r.rbd}</td>
                        <td class="table-body-cell rbd-cabin-cell cabin-col">${r.cabin}</td>
                        <td class="table-body-cell numeric-col offer-col">${offerInput(f.id, r)}</td>
                        <td class="table-body-cell numeric-col confirmed-col">${r.confirmed}</td>
                        <td class="table-body-cell numeric-col ticketed-col">${r.ticketed}</td>
                        <td class="table-body-cell numeric-col available-col">${r.available}</td>
                        <td class="table-body-cell config-col">${r.nestGroup}</td>
                        <td class="table-body-cell config-col">${r.nestType}</td>
                        <td class="table-body-cell config-col">${r.nestLevel}</td>
                        <td class="table-body-cell config-col">${r.template}</td>
                        <td class="table-body-cell config-col navs-cell">
                            <span>${r.navs}</span>
                            <i class="fas fa-info-circle navs-icon"></i>
                            <div class="navs-tooltip">GDS RBD</div>
                        </td>
                    </tr>`).join('');

                return `
                <div class="flight-data-container ${parity}">
                    <div class="flight-header-row">
                        <div class="toggle-icon" onclick="toggleTable('${cid}')">
                            <i class="fa-solid fa-chevron-right"></i>
                        </div>
                        <div class="flight-number-title">${f.flightNumber}<span class="e-ticket-badge" data-tip="This flight is eligible for E - Ticketing">/E</span></div>
                        <div class="flight-route-display">${f.departure} → ${f.arrival}</div>
                        <div class="flight-time-info" style="font-size:12px;color:#666;margin-right:15px;">${f.timeInfo}</div>
                        ${f.openForSale ? '<div class="status-btn-container"><button class="status-btn" style="background:#e8f5e9;color:#2e7d32;border:1px solid #a5d6a7;">OPEN</button><div class="status-btn-tooltip">Open for sale - This flight ' + f.flightNumber + ' is available for booking</div></div>' : (f.id % 2 === 0 ? '<div class="status-btn-container"><button class="status-btn" style="background:#fce4ec;color:#b71c1c;border:1px solid #ef9a9a;">CLOSED</button><div class="status-btn-tooltip">DCS Closed - This flight ' + f.flightNumber + ' is closed by DCS</div></div>' : '<div class="status-btn-container"><button class="status-btn" style="background:#fff3e0;color:#e65100;border:1px solid #ffb74d;">DEACTIVATED</button><div class="status-btn-tooltip">Systematically Closed - This flight ' + f.flightNumber + ' is not operating</div></div>')}
                        <div class="flight-metrics-container">
                            <div class="flight-metric"><span class="metric-label">Capacity</span><span class="metric-value capacity-value">${f.capacity}</span></div>
                            <div class="flight-metric"><span class="metric-label">Confirmed</span><span class="metric-value confirmed-value">${f.confirmed}</span></div>
                            <div class="flight-metric"><span class="metric-label">Ticketed</span><span class="metric-value ticketed-value">${f.ticketed}</span></div>
                            <div class="flight-metric"><span class="metric-label">Available</span><span class="metric-value available-value">${f.available}</span></div>
                            <div class="flight-metric"><span class="metric-label">Load</span><span class="metric-value load-value">${f.load}</span></div>
                        </div>
                    </div>
                    <div class="child-table-container" id="${cid}">
                        <table class="table-container-main">
                            <thead class="table-main-headers">
                                <tr>
                                    <th class="main-header-cell" colspan="2">RBD / Offer Info</th>
                                    <th class="main-header-cell" colspan="4">Availability</th>
                                    <th class="main-header-cell" colspan="5">Configuration</th>
                                </tr>
                            </thead>
                            <thead class="table-sub-headers">
                                <tr>
                                    <th class="sub-header-cell" style="text-align:center;">RBD</th><th class="sub-header-cell">Cabin</th>
                                    <th class="sub-header-cell" title="Offer values can be edited">Offer</th><th class="sub-header-cell">Confirmed</th>
                                    <th class="sub-header-cell">Ticketed</th><th class="sub-header-cell">Available</th>
                                    <th class="sub-header-cell">Nesting Group</th><th class="sub-header-cell">Nesting Type</th>
                                    <th class="sub-header-cell">Nesting Level</th><th class="sub-header-cell">Offer Template</th>
                                    <th class="sub-header-cell">NAVS</th>
                                </tr>
                            </thead>
                            <tbody>${rbdRows}</tbody>
                        </table>
                    </div>
                </div>`;
            }).join('');
        }

        // ─── APPLY FILTERS ────────────────────────────────────────────────────────
        function applyFilters() {
            const rbd           = document.getElementById('prbd').value;
            const cabin         = document.getElementById('cabin').value;
            const depAirport    = document.getElementById('departure-airport').value;
            const arrAirport    = document.getElementById('arrival-airport').value;
            const flightFrom    = document.getElementById('flight-from').value;
            const flightTo      = document.getElementById('flight-to').value;
            const airlineCode   = document.getElementById('airline-code').value.trim().toUpperCase();
            const flightNumCode = document.getElementById('flight-number-code').value.trim();
            const onlyOpen      = document.getElementById('only-flights-open').checked;
            const onlyGds       = document.getElementById('only-gds-prbd').checked;
            const nestingGroup  = document.getElementById('nesting-group').value;
            const offerTemplate = document.getElementById('offer-template').value;
            const selectedDays  = Array.from(document.querySelectorAll('.dow-chip.active'))
                                       .map(c => c.dataset.dow);

            const fullFlightNum = flightNumCode ? `${airlineCode}${flightNumCode}` : '';

            let filtered = ALL_FLIGHTS.filter(f => {
                // Flight number filter
                if (fullFlightNum && !f.flightNumber.toLowerCase().includes(fullFlightNum.toLowerCase())) return false;
                // Departure airport — empty = no filter
                if (depAirport && f.departure !== depAirport) return false;
                // Arrival airport — empty = no filter
                if (arrAirport && f.arrival !== arrAirport) return false;
                // Date from
                if (flightFrom && f.date < flightFrom) return false;
                // Date to
                if (flightTo && f.date > flightTo) return false;
                // Only open for sale
                if (onlyOpen && !f.openForSale) return false;
                // Days of operation — empty = no filter
                if (selectedDays.length) {
                    const [y, m, d] = f.date.split('-').map(Number);
                    const dow = new Date(y, m - 1, d).getDay(); // 0=Sun … 6=Sat
                    if (!selectedDays.includes(String(dow))) return false;
                }
                // RBD filter — empty or Nothing selected = no filter
                if (rbd && rbd !== 'Nothing selected') {
                    const rbdLetter = rbd.split(' - ')[0].trim();
                    const hasRBD = f.rbds.some(r => r.rbd === rbdLetter);
                    if (!hasRBD) return false;
                }
                // Cabin filter — empty or Nothing selected = no filter
                if (cabin && cabin !== '') {
                    const cabinCode = cabin.split(' - ')[0].trim();
                    const hasCabin = f.rbds.some(r => r.cabin.startsWith(cabinCode + '-') || r.cabin.startsWith(cabinCode + ' '));
                    if (!hasCabin) return false;
                }
                // GDS PRBD filter
                if (onlyGds) {
                    const hasGds = f.rbds.some(r => r.navs.startsWith('L'));
                    if (!hasGds) return false;
                }
                // Nesting Group filter (numeric) — empty = no filter
                if (nestingGroup) {
                    const hasGroup = f.rbds.some(r => String(r.nestGroup) === nestingGroup);
                    if (!hasGroup) return false;
                }
                // Offer Template filter — empty = no filter
                if (offerTemplate) {
                    const hasTemplate = f.rbds.some(r => r.template === offerTemplate);
                    if (!hasTemplate) return false;
                }
                return true;
            });

            // If GDS only — filter child rows too
            if (onlyGds) {
                filtered = filtered.map(f => ({
                    ...f,
                    rbds: f.rbds.filter(r => r.navs.startsWith('L'))
                }));
            }

            // If RBD filter active — filter child rows too
            if (rbd && rbd !== 'Nothing selected') {
                const rbdLetter = rbd.split(' - ')[0].trim();
                filtered = filtered.map(f => ({
                    ...f,
                    rbds: f.rbds.filter(r => r.rbd === rbdLetter)
                }));
            }

            // If Nesting Group filter active — filter child rows too
            if (nestingGroup) {
                filtered = filtered.map(f => ({
                    ...f,
                    rbds: f.rbds.filter(r => String(r.nestGroup) === nestingGroup)
                }));
            }

            // If Offer Template filter active — filter child rows too
            if (offerTemplate) {
                filtered = filtered.map(f => ({
                    ...f,
                    rbds: f.rbds.filter(r => r.template === offerTemplate)
                }));
            }

            const wrapper = document.querySelector('.flights-wrapper');
            // Search anything: each word must match the flight header or an RBD row (all words = AND)
            const anyRaw = (document.getElementById('any-search') || { value: '' }).value.trim().toLowerCase();
            if (anyRaw) {
                const words = anyRaw.split(/\s+/).filter(Boolean), MON = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
                filtered = filtered.map(fl => {
                    const status = fl.openForSale ? 'open open for sale' : (fl.id % 2 === 0 ? 'closed dcs closed' : 'deactivated not operating');
                    const head = [fl.flightNumber, fl.flightNumber + '/e', fl.departure, fl.arrival, fl.departure + ' ' + fl.arrival, fl.departure + '-' + fl.arrival, fl.departure + '→' + fl.arrival, fl.timeInfo, fl.date, status,
                        fl.capacity, fl.confirmed, fl.ticketed, fl.available, fl.load].join(' ').toLowerCase();
                    const missing = words.filter(w => !head.includes(w));
                    if (!missing.length) return fl;
                    const rows = fl.rbds.filter(r => {
                        const t = [r.rbd, r.cabin, r.offer, r.confirmed, r.ticketed, r.available, r.nestGroup, r.nestType, r.nestLevel, r.template, r.navs].join(' ').toLowerCase();
                        return missing.every(w => t.includes(w));
                    });
                    return rows.length ? { ...fl, rbds: rows } : null;
                }).filter(Boolean);
            }
            const ac = document.getElementById('any-count'), ax = document.getElementById('any-clear');
            if (ac) { ac.style.display = anyRaw ? '' : 'none'; ac.textContent = filtered.length + ' match' + (filtered.length === 1 ? '' : 'es'); }
            if (ax) ax.style.display = anyRaw ? '' : 'none';

            ATP.list = filtered; ATP.page = 1; renderPage();

            // Show result count badge
            const badge = document.getElementById('resultCount');
            if (badge) {
                badge.textContent = `${filtered.length} flight${filtered.length !== 1 ? 's' : ''} found`;
                badge.style.display = 'inline-block';
            }
        }

        // ─── PAGINATION + LEGEND ───────────────────────────────────────────────────
        const ATP = { list: [], page: 1, size: 10 };
        function renderPage() {
            const wrapper = document.querySelector('.flights-wrapper');
            const pages = Math.max(1, Math.ceil(ATP.list.length / ATP.size));
            ATP.page = Math.min(Math.max(1, ATP.page), pages);
            wrapper.innerHTML = buildFlightHTML(ATP.list.slice((ATP.page - 1) * ATP.size, ATP.page * ATP.size));
            let bar = document.getElementById('atPager');
            if (!bar) {
                bar = document.createElement('div'); bar.id = 'atPager'; wrapper.insertAdjacentElement('afterend', bar);
                bar.addEventListener('click', e => {
                    const b = e.target.closest('button[data-p]'); if (!b || b.disabled) return;
                    ATP.page = +b.dataset.p; renderPage();
                    const top = document.querySelector('.flights-wrapper'); if (top && top.scrollIntoView) top.scrollIntoView({ block: 'start', behavior: 'smooth' });
                });
            }
            let html = '';
            if (ATP.list.length) {
                const first = Math.max(1, Math.min(ATP.page - 4, pages - 9)), last = Math.min(pages, first + 9);
                let nums = '';
                for (let p = first; p <= last; p++) nums += '<button class="at-pg' + (p === ATP.page ? ' on' : '') + '" data-p="' + p + '">' + p + '</button>';
                html = '<div class="at-pager">' +
                    '<div class="at-side"><button class="at-nav" data-p="1" title="First page"' + (ATP.page === 1 ? ' disabled' : '') + '><i class="fa-solid fa-angles-left"></i></button><button class="at-nav" data-p="' + (ATP.page - 1) + '" title="Previous page"' + (ATP.page === 1 ? ' disabled' : '') + '><i class="fa-solid fa-chevron-left"></i></button></div>' +
                    '<div class="at-nums">' + nums + '</div>' +
                    '<div class="at-side"><button class="at-nav" data-p="' + (ATP.page + 1) + '" title="Next page"' + (ATP.page === pages ? ' disabled' : '') + '><i class="fa-solid fa-chevron-right"></i></button><button class="at-nav" data-p="' + pages + '" title="Last page"' + (ATP.page === pages ? ' disabled' : '') + '><i class="fa-solid fa-angles-right"></i></button></div></div>' +
                    '<div class="at-count">Showing ' + ((ATP.page - 1) * ATP.size + 1) + ' to ' + Math.min(ATP.page * ATP.size, ATP.list.length) + ' of ' + ATP.list.length + ' flights</div>' +
                    '<div class="at-legend"><div><b>M: MARKETING</b> : Codeshare flight. Sold by airline and operated by partner. &nbsp;&nbsp;&nbsp; <b>O: OPERATING</b> : Codeshare flight. Operated by airline.</div><div><b>E</b>: Electronic ticketing eligible</div></div>';
            }
            bar.innerHTML = html;
        }

        // ─── /E tooltip ───────────────────────────────────────────────────────────
        (function () {
            let tip = null;
            const hide = () => { if (tip) { tip.remove(); tip = null; } };
            document.addEventListener('mouseover', e => {
                const b = e.target.closest && e.target.closest('.e-ticket-badge'); if (!b) return;
                hide(); tip = document.createElement('div'); tip.className = 'e-tip'; tip.textContent = b.dataset.tip || '';
                document.body.appendChild(tip);
                const r = b.getBoundingClientRect(), w = tip.offsetWidth;
                tip.style.left = Math.max(8, Math.min(window.innerWidth - w - 8, r.left + r.width / 2 - w / 2)) + 'px';
                tip.style.top = (r.top - tip.offsetHeight - 10) + 'px';
                requestAnimationFrame(() => tip && tip.classList.add('show'));
            });
            document.addEventListener('mouseout', e => { if (e.target.closest && e.target.closest('.e-ticket-badge')) hide(); });
            window.addEventListener('scroll', hide, true);
        })();

        // ─── POPULATE NESTING GROUP + OFFER TEMPLATE FILTERS ─────────────────────
        // Offer template names mirror the seed list in Offer Templates/offer-template.html.
        // Used as a fallback when that page has not yet saved its data to localStorage.
        const OFFER_TEMPLATE_SEED = [
            'BS321 INT DAC-CGP-MCT', 'CGP-Domestic BOEING', 'BS217 / 218 S2 AJD',
            'BS307 DAC-SIN', 'BS308 SIN-DAC', 'BS201 INTL DAC CCU', 'CGP 2024',
            'JSR 2024', 'BS334 DOH-CGP/DAC', 'MLE BS337', 'MLE-DAC BS338',
            'BS-333 Domestic CGP', 'S2AJE AJF BS321 INTL DAC-CGP-MCT',
            'S2-AJE/AJF BS346', 'S2-AJE/AJF BS201 Dhaka-Kolkata', 'DAC-CAN ALL ECO',
            '307 E & F DAC-SIN 2023', 'DAC-DXB/SHJ/AUH A330',
            'MLE BS337 S2-AJE/AJF-ADDITIONAL', 'AUH DAC/CGP-ALL ECO'
        ];

        function getOfferTemplateNames() {
            // Prefer live data saved by the Offer Templates page.
            try {
                const saved = JSON.parse(localStorage.getItem('offerTemplatesData') || 'null');
                if (Array.isArray(saved) && saved.length) {
                    return saved.map(t => t.name).filter(Boolean);
                }
            } catch (e) { /* ignore corrupt storage, fall back to seed */ }
            return OFFER_TEMPLATE_SEED.slice();
        }

        function populateFilterOptions() {
            // Nesting Group — distinct numeric values pulled from the flight data.
            const groups = [...new Set(ALL_FLIGHTS.flatMap(f => f.rbds.map(r => r.nestGroup)))]
                .sort((a, b) => a - b);
            const groupSel = document.getElementById('nesting-group');
            groupSel.insertAdjacentHTML('beforeend',
                groups.map(g => `<option value="${g}">${g}</option>`).join(''));

            // Offer Template — names from the Offer Templates file (de-duplicated, sorted).
            const templates = [...new Set(getOfferTemplateNames())].sort();
            const tplSel = document.getElementById('offer-template');
            tplSel.insertAdjacentHTML('beforeend',
                templates.map(t => `<option value="${t}">${t}</option>`).join(''));
        }

        // ─── DAYS OF OPERATION PICKER ────────────────────────────────────────────
        function updateDowCount() {
            const active = document.querySelectorAll('.dow-chip.active').length;
            const badge = document.getElementById('dow-count');
            if (active === 0 || active === 7) {
                badge.style.display = 'none';
            } else {
                badge.textContent = `${active} day${active !== 1 ? 's' : ''} selected`;
                badge.style.display = 'inline-block';
            }
        }

        function setupDaysOfOperation() {
            const chips = document.querySelectorAll('.dow-chip');
            chips.forEach(chip => chip.addEventListener('click', () => {
                chip.classList.toggle('active');
                updateDowCount();
                applyFilters();
            }));
            document.getElementById('dow-all').addEventListener('click', () => {
                chips.forEach(c => c.classList.add('active'));
                updateDowCount();
                applyFilters();
            });
            document.getElementById('dow-clear').addEventListener('click', () => {
                chips.forEach(c => c.classList.remove('active'));
                updateDowCount();
                applyFilters();
            });
        }

        // ─── DOM READY ────────────────────────────────────────────────────────────
        document.addEventListener('DOMContentLoaded', function() {

            // Populate the new filter dropdowns before the first render
            populateFilterOptions();
            setupDaysOfOperation();

            // Render initial data
            applyFilters();

            // Add result count badge next to title
            const title = document.querySelector('.search-filter-title');
            const badge = document.createElement('span');
            badge.id = 'resultCount';
            badge.style.cssText = 'margin-left:10px;font-size:12px;font-weight:600;background:#e8f0fe;color:#1565c0;border-radius:12px;padding:2px 10px;vertical-align:middle;display:none;';
            title.appendChild(badge);
            applyFilters(); // update badge

            // ── Sidebar toggle
            const sidebar = document.getElementById('sidebar');
            const sidebarToggle = document.getElementById('sidebarToggle');
            sidebarToggle.addEventListener('click', function(e) {
                e.preventDefault(); e.stopPropagation();
                sidebar.classList.toggle('collapsed');
                const icon = this.querySelector('i');
                if (sidebar.classList.contains('collapsed')) {
                    icon.classList.replace('fa-chevron-left','fa-chevron-right');
                } else {
                    icon.classList.replace('fa-chevron-right','fa-chevron-left');
                }
                localStorage.setItem('sidebarCollapsed', sidebar.classList.contains('collapsed'));
            });
            const savedState = localStorage.getItem('sidebarCollapsed');
            if (savedState === 'true') {
                sidebar.classList.add('collapsed');
                sidebarToggle.querySelector('i').classList.replace('fa-chevron-left','fa-chevron-right');
            }

            // ── Ancillary submenu
            const ancillaryTrigger = document.getElementById('ancillaryTrigger');
            const expandIconBtn = document.getElementById('expandIconBtn');
            const ancillarySubmenuItems = document.getElementById('ancillarySubmenuItems');
            if (ancillaryTrigger && expandIconBtn && ancillarySubmenuItems) {
                expandIconBtn.addEventListener('click', (e) => {
                    e.preventDefault(); e.stopPropagation();
                    const isExpanded = ancillaryTrigger.getAttribute('aria-expanded') === 'true';
                    ancillaryTrigger.setAttribute('aria-expanded', !isExpanded);
                    ancillarySubmenuItems.classList.toggle('expanded', !isExpanded);
                });
            }

            // ── Module buttons
            const moduleButtons = document.querySelectorAll('.module-btn');
            const adminButton = document.getElementById('adminButton');
            adminButton.addEventListener('click', () => { window.location.href = '../PSS Admin Module/homepage.html'; });
            moduleButtons.forEach(button => {
                if (button === adminButton) return;
                button.addEventListener('click', function() {
                    moduleButtons.forEach(btn => btn.classList.remove('active'));
                    this.classList.add('active');
                });
            });

            // ── Search button
            document.querySelector('.search-btn-header').addEventListener('click', applyFilters);

            // ── Reset button
            document.querySelector('.reset-btn-header').addEventListener('click', function() {
                document.getElementById('prbd').value = 'Nothing selected';
                document.getElementById('cabin').value = '';
                document.getElementById('departure-airport').value = '';
                document.getElementById('flight-from')._flatpickr.clear();
                document.getElementById('airline-code').value = 'BS';
                document.getElementById('flight-number-code').value = '';
                document.getElementById('aircraft').value = 'Nothing selected';
                document.getElementById('arrival-airport').value = '';
                document.getElementById('flight-to')._flatpickr.clear();
                document.getElementById('only-flights-open').checked = false;
                document.getElementById('only-gds-prbd').checked = false;
                document.getElementById('nesting-group').value = '';
                document.getElementById('offer-template').value = '';
                document.querySelectorAll('.dow-chip.active').forEach(c => c.classList.remove('active'));
                document.getElementById('any-search').value = '';
                updateDowCount();
                applyFilters();
            });

            // ── Professional date pickers (Flight from / Flight To), linked as a range
            if (window.flatpickr) {
                const fpOpts = {
                    dateFormat: 'Y-m-d',      // value read by the filter
                    altInput: true,
                    altFormat: 'd M Y',       // what the user sees
                    altInputClass: 'filter-control fp-display',
                    allowInput: false,
                    disableMobile: true,
                    monthSelectorType: 'dropdown',
                    showMonths: 1,
                    locale: { firstDayOfWeek: 1 },
                    prevArrow: '<i class="fa-solid fa-chevron-left"></i>',
                    nextArrow: '<i class="fa-solid fa-chevron-right"></i>',
                    onReady: function(_, __, fp) {
                        fp.altInput.placeholder = 'Select date';
                        const ic = document.createElement('i');
                        ic.className = 'fa-regular fa-calendar fp-ic';
                        // wrap just the input so the icon centres on it (the parent also holds the label)
                        const wrap = document.createElement('div');
                        wrap.className = 'fp-wrap';
                        fp.altInput.parentNode.insertBefore(wrap, fp.altInput);
                        wrap.appendChild(fp.altInput);
                        wrap.appendChild(ic);
                        ic.addEventListener('click', () => fp.open());
                        // footer with Today / Clear
                        const bar = document.createElement('div');
                        bar.className = 'fp-footer';
                        bar.innerHTML = '<button type="button" class="fp-clear">Clear</button><button type="button" class="fp-today">Today</button>';
                        bar.querySelector('.fp-clear').addEventListener('click', () => { fp.clear(); fp.close(); });
                        bar.querySelector('.fp-today').addEventListener('click', () => { fp.setDate(new Date(), true); fp.close(); });
                        fp.calendarContainer.appendChild(bar);
                    }
                };
                const fpFrom = flatpickr('#flight-from', Object.assign({}, fpOpts, {
                    onChange: (sel, str) => fpTo.set('minDate', str || null)
                }));
                const fpTo = flatpickr('#flight-to', Object.assign({}, fpOpts, {
                    onChange: (sel, str) => fpFrom.set('maxDate', str || null)
                }));
            }

            // ── Live filter on select/date change
            ['prbd','cabin','departure-airport','arrival-airport','flight-from','flight-to','nesting-group','offer-template'].forEach(id => {
                document.getElementById(id).addEventListener('change', applyFilters);
            });

            // ── Checkboxes: instant filter
            document.getElementById('only-flights-open').addEventListener('change', applyFilters);
            document.getElementById('only-gds-prbd').addEventListener('change', applyFilters);

            // ── Flight number live filter
            document.getElementById('flight-number-code').addEventListener('input', function() {
                this.value = this.value.replace(/[^0-9]/g, '').substring(0, 4);
                applyFilters();
            });
            document.getElementById('airline-code').addEventListener('input', function() {
                this.value = this.value.toUpperCase().substring(0, 2);
                applyFilters();
            });

            // ── Search anything: live filter, clear button
            (function () {
                const inp = document.getElementById('any-search'); let t;
                inp.addEventListener('input', () => { clearTimeout(t); t = setTimeout(applyFilters, 180); });
                inp.addEventListener('keydown', e => { if (e.key === 'Escape') { inp.value = ''; applyFilters(); } });
                document.getElementById('any-clear').addEventListener('click', () => { inp.value = ''; applyFilters(); inp.focus(); });
            })();

            // ── Export
            const exportBtn = document.querySelector('.export-btn-header');
            if (exportBtn) {
                exportBtn.addEventListener('click', function() {
                    alert('Exporting availability tracking data...');
                });
            }

            // ── Highlight active sidebar link
            const currentPage = window.location.href;
            document.querySelectorAll('.feature-link, .submenu-item').forEach(link => {
                link.classList.remove('active');
                if (link.href && currentPage.includes(link.getAttribute('href').split('/').pop())) {
                    link.classList.add('active');
                }
            });
        });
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
