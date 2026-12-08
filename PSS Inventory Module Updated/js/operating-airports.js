// Airport Data with different details for each airport
        const airportData = [
            { 
                id: 101, 
                name: "Fujairah International Airport", 
                iata: "FJR(AE)", 
                status: "Active", 
                city: "Fujairah", 
                country: "UAE", 
                latitude: "N 25° 06' 44\"", 
                longitude: "E 56° 19' 29\"", 
                altitude: "46 Meters", 
                flyOverAltitude: "4000 Feet", 
                runwayLength: "3,658 meters",
                terminalArea: "12,000 sqm",
                iataCode: "FJR", 
                currency: "AED", 
                countryCode: "AE", 
                isoCountryCode: "AE",
                timeZone: "GMT +4 Hr.", 
                summerTime: "0 Hr.",
                summerStartDate: "N/A",
                summerEndDate: "N/A",
                destinationCode: "1013",
                terminalCount: 1,
                runways: 1,
                hubFor: [],
                avgDailyFlights: 40,
                passengerCapacity: "1.5 million/year",
                lastRenovation: "2016",
                contactPhone: "+971 9 222 4444",
                website: "www.fujairah-airport.ae",
                category: "Regional",
                icaoCode: "OMFJ"
            },
            { 
                id: 102, 
                name: "Barishal Airport", 
                iata: "BZL(BD)", 
                status: "Active", 
                city: "Barishal", 
                country: "Bangladesh", 
                latitude: "N 22° 48' 04\"", 
                longitude: "E 90° 18' 04\"", 
                altitude: "7 Meters", 
                flyOverAltitude: "3500 Feet", 
                runwayLength: "1,830 meters",
                terminalArea: "6,000 sqm",
                iataCode: "BZL", 
                currency: "BDT", 
                countryCode: "BD", 
                isoCountryCode: "BD",
                timeZone: "GMT +6 Hr.", 
                summerTime: "0 Hr.",
                summerStartDate: "N/A",
                summerEndDate: "N/A",
                destinationCode: "1271",
                terminalCount: 1,
                runways: 1,
                hubFor: ["US-Bangla Airlines"],
                avgDailyFlights: 14,
                passengerCapacity: "0.8 million/year",
                lastRenovation: "2019",
                contactPhone: "+880 431 64 0000",
                website: "www.caab.gov.bd",
                category: "Domestic",
                icaoCode: "VGBR"
            },
            { 
                id: 103, 
                name: "Chennai International Airport", 
                iata: "MAA(IN)", 
                status: "Active", 
                city: "Chennai", 
                country: "India", 
                latitude: "N 12° 59' 39\"", 
                longitude: "E 80° 10' 15\"", 
                altitude: "16 Meters", 
                flyOverAltitude: "5500 Feet", 
                runwayLength: "3,658 meters",
                terminalArea: "140,000 sqm",
                iataCode: "MAA", 
                currency: "INR", 
                countryCode: "IN", 
                isoCountryCode: "IN",
                timeZone: "GMT +5:30 Hr.", 
                summerTime: "0 Hr.",
                summerStartDate: "N/A",
                summerEndDate: "N/A",
                destinationCode: "1446",
                terminalCount: 4,
                runways: 2,
                hubFor: ["IndiGo"],
                avgDailyFlights: 450,
                passengerCapacity: "23 million/year",
                lastRenovation: "2018",
                contactPhone: "+91 44 2256 0551",
                website: "www.aai.aero",
                category: "International",
                icaoCode: "VOMM"
            },
            { 
                id: 104, 
                name: "Cox's Bazar Airport", 
                iata: "CXB(BD)", 
                status: "Active", 
                city: "Cox's Bazar", 
                country: "Bangladesh", 
                latitude: "N 21° 27' 08\"", 
                longitude: "E 91° 57' 49\"", 
                altitude: "4 Meters", 
                flyOverAltitude: "3000 Feet", 
                runwayLength: "3,200 meters",
                terminalArea: "17,000 sqm",
                iataCode: "CXB", 
                currency: "BDT", 
                countryCode: "BD", 
                isoCountryCode: "BD",
                timeZone: "GMT +6 Hr.", 
                summerTime: "0 Hr.",
                summerStartDate: "N/A",
                summerEndDate: "N/A",
                destinationCode: "1273",
                terminalCount: 1,
                runways: 1,
                hubFor: ["US-Bangla Airlines"],
                avgDailyFlights: 60,
                passengerCapacity: "3 million/year",
                lastRenovation: "2023",
                contactPhone: "+880 341 62 0000",
                website: "www.caab.gov.bd",
                category: "Domestic",
                icaoCode: "VGCB"
            },
            { 
                id: 105, 
                name: "King Fahd International Airport", 
                iata: "DMM(SA)", 
                status: "Active", 
                city: "Dammam", 
                country: "Saudi Arabia", 
                latitude: "N 26° 28' 14\"", 
                longitude: "E 49° 47' 54\"", 
                altitude: "22 Meters", 
                flyOverAltitude: "5000 Feet", 
                runwayLength: "4,000 meters",
                terminalArea: "780,000 sqm",
                iataCode: "DMM", 
                currency: "SAR", 
                countryCode: "SA", 
                isoCountryCode: "SA",
                timeZone: "GMT +3 Hr.", 
                summerTime: "0 Hr.",
                summerStartDate: "N/A",
                summerEndDate: "N/A",
                destinationCode: "2210",
                terminalCount: 3,
                runways: 2,
                hubFor: ["Saudia"],
                avgDailyFlights: 220,
                passengerCapacity: "12 million/year",
                lastRenovation: "2019",
                contactPhone: "+966 13 883 0000",
                website: "www.kfia.com.sa",
                category: "International",
                icaoCode: "OEDF"
            },
            { 
                id: 106, 
                name: "Al Maktoum International Airport", 
                iata: "DWC(AE)", 
                status: "Active", 
                city: "Dubai", 
                country: "UAE", 
                latitude: "N 24° 53' 48\"", 
                longitude: "E 55° 09' 38\"", 
                altitude: "33 Meters", 
                flyOverAltitude: "5000 Feet", 
                runwayLength: "4,500 meters",
                terminalArea: "150,000 sqm",
                iataCode: "DWC", 
                currency: "AED", 
                countryCode: "AE", 
                isoCountryCode: "AE",
                timeZone: "GMT +4 Hr.", 
                summerTime: "0 Hr.",
                summerStartDate: "N/A",
                summerEndDate: "N/A",
                destinationCode: "2182",
                terminalCount: 1,
                runways: 1,
                hubFor: ["Emirates SkyCargo"],
                avgDailyFlights: 80,
                passengerCapacity: "26 million/year",
                lastRenovation: "2021",
                contactPhone: "+971 4 224 5555",
                website: "www.dubaiairports.ae",
                category: "International",
                icaoCode: "OMDW"
            },
            { 
                id: 107, 
                name: "Guangzhou Baiyun International Airport", 
                iata: "CAN(CN)", 
                status: "Active", 
                city: "Guangzhou", 
                country: "China", 
                latitude: "N 23° 23' 33\"", 
                longitude: "E 113° 17' 55\"", 
                altitude: "15 Meters", 
                flyOverAltitude: "5000 Feet", 
                runwayLength: "3,800 meters",
                terminalArea: "1,400,000 sqm",
                iataCode: "CAN", 
                currency: "CNY", 
                countryCode: "CN", 
                isoCountryCode: "CN",
                timeZone: "GMT +8 Hr.", 
                summerTime: "0 Hr.",
                summerStartDate: "N/A",
                summerEndDate: "N/A",
                destinationCode: "1630",
                terminalCount: 2,
                runways: 3,
                hubFor: ["China Southern Airlines"],
                avgDailyFlights: 1100,
                passengerCapacity: "75 million/year",
                lastRenovation: "2018",
                contactPhone: "+86 20 3606 6999",
                website: "www.gbiac.net",
                category: "International Hub",
                icaoCode: "ZGGG"
            },
            { 
                id: 108, 
                name: "Noi Bai International Airport", 
                iata: "HAN(VN)", 
                status: "Active", 
                city: "Hanoi", 
                country: "Vietnam", 
                latitude: "N 21° 12' 47\"", 
                longitude: "E 105° 48' 07\"", 
                altitude: "12 Meters", 
                flyOverAltitude: "4500 Feet", 
                runwayLength: "3,200 meters",
                terminalArea: "310,000 sqm",
                iataCode: "HAN", 
                currency: "VND", 
                countryCode: "VN", 
                isoCountryCode: "VN",
                timeZone: "GMT +7 Hr.", 
                summerTime: "0 Hr.",
                summerStartDate: "N/A",
                summerEndDate: "N/A",
                destinationCode: "3790",
                terminalCount: 2,
                runways: 2,
                hubFor: ["Vietnam Airlines"],
                avgDailyFlights: 450,
                passengerCapacity: "30 million/year",
                lastRenovation: "2015",
                contactPhone: "+84 24 3886 5047",
                website: "www.noibaiairport.vn",
                category: "International",
                icaoCode: "VVNB"
            },
            { 
                id: 1, 
                name: "Aalesund Airport, Vigra", 
                iata: "AES(NO)", 
                status: "Active", 
                city: "Aalesund", 
                country: "Norway", 
                latitude: "N 62° 33' 45\"", 
                longitude: "E 6° 06' 19\"", 
                altitude: "71 Meters", 
                flyOverAltitude: "5249 Feet", 
                runwayLength: "2,400 meters",
                terminalArea: "8,500 sqm",
                iataCode: "AES", 
                currency: "NOK", 
                countryCode: "NO", 
                isoCountryCode: "NO",
                timeZone: "GMT +1 Hr.", 
                summerTime: "1 Hr.",
                summerStartDate: "March 26, 2026",
                summerEndDate: "October 29, 2026",
                destinationCode: "5244",
                terminalCount: 1,
                runways: 1,
                hubFor: ["Widerøe"],
                avgDailyFlights: 45,
                passengerCapacity: "1.2 million/year",
                lastRenovation: "2018",
                contactPhone: "+47 70 10 40 00",
                website: "www.avinor.no",
                category: "Regional",
                icaoCode: "ENAL"
            },
            { 
                id: 2, 
                name: "Akron-Washington County Airport", 
                iata: "AKO(US)", 
                status: "Deactivated", 
                city: "Akron", 
                country: "USA", 
                latitude: "N 41° 02' 15\"", 
                longitude: "W 81° 28' 00\"", 
                altitude: "325 Meters", 
                flyOverAltitude: "3500 Feet", 
                runwayLength: "2,200 meters",
                terminalArea: "12,000 sqm",
                iataCode: "AKO", 
                currency: "USD", 
                countryCode: "US", 
                isoCountryCode: "US",
                timeZone: "GMT -5 Hr.", 
                summerTime: "1 Hr.",
                summerStartDate: "March 12, 2026",
                summerEndDate: "November 5, 2026",
                destinationCode: "6821",
                terminalCount: 1,
                runways: 2,
                hubFor: [],
                avgDailyFlights: 12,
                passengerCapacity: "250,000/year",
                lastRenovation: "2005",
                contactPhone: "+1-330-375-2800",
                website: "www.akroncantonairport.com",
                category: "Domestic",
                icaoCode: "KCAK"
            },
            { 
                id: 3, 
                name: "Bandaranaike International Airport", 
                iata: "CMB(LK)", 
                status: "Active", 
                city: "Colombo", 
                country: "Sri Lanka", 
                latitude: "N 7° 10' 50\"", 
                longitude: "E 79° 53' 02\"", 
                altitude: "8 Meters", 
                flyOverAltitude: "3000 Feet", 
                runwayLength: "3,350 meters",
                terminalArea: "182,000 sqm",
                iataCode: "CMB", 
                currency: "LKR", 
                countryCode: "LK", 
                isoCountryCode: "LK",
                timeZone: "GMT +5.5 Hr.", 
                summerTime: "0 Hr.",
                summerStartDate: "N/A",
                summerEndDate: "N/A",
                destinationCode: "6347",
                terminalCount: 2,
                runways: 1,
                hubFor: ["SriLankan Airlines", "FitsAir"],
                avgDailyFlights: 120,
                passengerCapacity: "10 million/year",
                lastRenovation: "2019",
                contactPhone: "+94 11 2 253 441",
                website: "www.airport.lk",
                category: "International",
                icaoCode: "VCBI"
            },
            { 
                id: 4, 
                name: "Indira Gandhi International Airport", 
                iata: "DEL(IN)", 
                status: "Active", 
                city: "Delhi", 
                country: "India", 
                latitude: "N 28° 33' 59\"", 
                longitude: "E 77° 06' 11\"", 
                altitude: "237 Meters", 
                flyOverAltitude: "4500 Feet", 
                runwayLength: "4,430 meters",
                terminalArea: "502,000 sqm",
                iataCode: "DEL", 
                currency: "INR", 
                countryCode: "IN", 
                isoCountryCode: "IN",
                timeZone: "GMT +5.5 Hr.", 
                summerTime: "0 Hr.",
                summerStartDate: "N/A",
                summerEndDate: "N/A",
                destinationCode: "3093",
                terminalCount: 3,
                runways: 3,
                hubFor: ["Air India", "IndiGo", "Vistara"],
                avgDailyFlights: 450,
                passengerCapacity: "70 million/year",
                lastRenovation: "2022",
                contactPhone: "+91 124 337 6000",
                website: "www.newdelhiairport.in",
                category: "International Hub",
                icaoCode: "VIDP"
            },
            { 
                id: 5, 
                name: "Dubai International Airport", 
                iata: "DXB(AE)", 
                status: "Deactivated", 
                city: "Dubai", 
                country: "UAE", 
                latitude: "N 25° 15' 10\"", 
                longitude: "E 55° 21' 52\"", 
                altitude: "19 Meters", 
                flyOverAltitude: "5000 Feet", 
                runwayLength: "4,000 meters",
                terminalArea: "1,713,000 sqm",
                iataCode: "DXB", 
                currency: "AED", 
                countryCode: "AE", 
                isoCountryCode: "AE",
                timeZone: "GMT +4 Hr.", 
                summerTime: "0 Hr.",
                summerStartDate: "N/A",
                summerEndDate: "N/A",
                destinationCode: "2181",
                terminalCount: 3,
                runways: 2,
                hubFor: ["Emirates", "flydubai"],
                avgDailyFlights: 1100,
                passengerCapacity: "90 million/year",
                lastRenovation: "2020",
                contactPhone: "+971 4 224 5555",
                website: "www.dubaiairports.ae",
                category: "International Hub",
                icaoCode: "OMDB"
            },
            { 
                id: 6, 
                name: "Hong Kong International Airport", 
                iata: "HKG(HK)", 
                status: "Deactivated", 
                city: "Hong Kong", 
                country: "China", 
                latitude: "N 22° 18' 32\"", 
                longitude: "E 113° 54' 52\"", 
                altitude: "9 Meters", 
                flyOverAltitude: "6000 Feet", 
                runwayLength: "3,800 meters",
                terminalArea: "710,000 sqm",
                iataCode: "HKG", 
                currency: "HKD", 
                countryCode: "HK", 
                isoCountryCode: "HK",
                timeZone: "GMT +8 Hr.", 
                summerTime: "0 Hr.",
                summerStartDate: "N/A",
                summerEndDate: "N/A",
                destinationCode: "3077",
                terminalCount: 2,
                runways: 2,
                hubFor: ["Cathay Pacific", "Hong Kong Airlines"],
                avgDailyFlights: 850,
                passengerCapacity: "75 million/year",
                lastRenovation: "2021",
                contactPhone: "+852 2181 8888",
                website: "www.hongkongairport.com",
                category: "International Hub",
                icaoCode: "VHHH"
            },
            { 
                id: 7, 
                name: "King Abdulaziz International Airport", 
                iata: "JED(SA)", 
                status: "Active", 
                city: "Jeddah", 
                country: "Saudi Arabia", 
                latitude: "N 21° 40' 46\"", 
                longitude: "E 39° 09' 24\"", 
                altitude: "15 Meters", 
                flyOverAltitude: "4000 Feet", 
                runwayLength: "4,000 meters",
                terminalArea: "810,000 sqm",
                iataCode: "JED", 
                currency: "SAR", 
                countryCode: "SA", 
                isoCountryCode: "SA",
                timeZone: "GMT +3 Hr.", 
                summerTime: "0 Hr.",
                summerStartDate: "N/A",
                summerEndDate: "N/A",
                destinationCode: "4022",
                terminalCount: 4,
                runways: 2,
                hubFor: ["Saudia"],
                avgDailyFlights: 300,
                passengerCapacity: "30 million/year",
                lastRenovation: "2019",
                contactPhone: "+966 12 685 5555",
                website: "www.gaca.gov.sa",
                category: "International",
                icaoCode: "OEJN"
            },
            { 
                id: 8, 
                name: "Tribhuvan International Airport", 
                iata: "KTM(NP)", 
                status: "Active", 
                city: "Kathmandu", 
                country: "Nepal", 
                latitude: "N 27° 41' 47\"", 
                longitude: "E 85° 21' 32\"", 
                altitude: "1338 Meters", 
                flyOverAltitude: "8000 Feet", 
                runwayLength: "3,050 meters",
                terminalArea: "52,000 sqm",
                iataCode: "KTM", 
                currency: "NPR", 
                countryCode: "NP", 
                isoCountryCode: "NP",
                timeZone: "GMT +5.75 Hr.", 
                summerTime: "0 Hr.",
                summerStartDate: "N/A",
                summerEndDate: "N/A",
                destinationCode: "3355",
                terminalCount: 2,
                runways: 1,
                hubFor: ["Nepal Airlines", "Buddha Air"],
                avgDailyFlights: 80,
                passengerCapacity: "6.5 million/year",
                lastRenovation: "2015",
                contactPhone: "+977 1 447 2256",
                website: "www.tiairport.com.np",
                category: "International",
                icaoCode: "VNKT"
            },
            { 
                id: 9, 
                name: "Zayed International Airport", 
                iata: "AUH(AE)", 
                status: "Active", 
                city: "Abu Dhabi", 
                country: "UAE", 
                latitude: "N 24° 25' 59\"", 
                longitude: "E 54° 39' 04\"", 
                altitude: "27 Meters", 
                flyOverAltitude: "5500 Feet", 
                runwayLength: "4,100 meters",
                terminalArea: "700,000 sqm",
                iataCode: "AUH", 
                currency: "AED", 
                countryCode: "AE", 
                isoCountryCode: "AE",
                timeZone: "GMT +4 Hr.", 
                summerTime: "0 Hr.",
                summerStartDate: "N/A",
                summerEndDate: "N/A",
                destinationCode: "2179",
                terminalCount: 3,
                runways: 2,
                hubFor: ["Etihad Airways"],
                avgDailyFlights: 200,
                passengerCapacity: "45 million/year",
                lastRenovation: "2017",
                contactPhone: "+971 2 505 5555",
                website: "www.abudhabiairport.ae",
                category: "International",
                icaoCode: "OMAA"
            },
            { 
                id: 10, 
                name: "Shah Amanat International Airport", 
                iata: "CGP(BD)", 
                status: "Active", 
                city: "Chittagong", 
                country: "Bangladesh", 
                latitude: "N 22° 15' 26\"", 
                longitude: "E 91° 48' 48\"", 
                altitude: "12 Meters", 
                flyOverAltitude: "3500 Feet", 
                runwayLength: "2,940 meters",
                terminalArea: "25,000 sqm",
                iataCode: "CGP", 
                currency: "BDT", 
                countryCode: "BD", 
                isoCountryCode: "BD",
                timeZone: "GMT +6 Hr.", 
                summerTime: "0 Hr.",
                summerStartDate: "N/A",
                summerEndDate: "N/A",
                destinationCode: "3256",
                terminalCount: 1,
                runways: 1,
                hubFor: ["US-Bangla Airlines"],
                avgDailyFlights: 35,
                passengerCapacity: "1.5 million/year",
                lastRenovation: "2018",
                contactPhone: "+880 31 681 165",
                website: "www.caab.gov.bd",
                category: "Regional",
                icaoCode: "VGEG"
            },
            { 
                id: 11, 
                name: "Hazrat Shahjalal International Airport", 
                iata: "DAC(BD)", 
                status: "Active", 
                city: "Dhaka", 
                country: "Bangladesh", 
                latitude: "N 23° 50' 34\"", 
                longitude: "E 90° 24' 02\"", 
                altitude: "10 Meters", 
                flyOverAltitude: "4000 Feet", 
                runwayLength: "3,200 meters",
                terminalArea: "220,000 sqm",
                iataCode: "DAC", 
                currency: "BDT", 
                countryCode: "BD", 
                isoCountryCode: "BD",
                timeZone: "GMT +6 Hr.", 
                summerTime: "0 Hr.",
                summerStartDate: "N/A",
                summerEndDate: "N/A",
                destinationCode: "3079",
                terminalCount: 2,
                runways: 1,
                hubFor: ["Biman Bangladesh", "US-Bangla Airlines"],
                avgDailyFlights: 180,
                passengerCapacity: "18 million/year",
                lastRenovation: "2021",
                contactPhone: "+880 2 890 1500",
                website: "www.caab.gov.bd",
                category: "International",
                icaoCode: "VGHS"
            },
            { 
                id: 12, 
                name: "Osmani International Airport", 
                iata: "ZYL(BD)", 
                status: "Active", 
                city: "Sylhet", 
                country: "Bangladesh", 
                latitude: "N 24° 57' 48\"", 
                longitude: "E 91° 52' 01\"", 
                altitude: "15 Meters", 
                flyOverAltitude: "3800 Feet", 
                runwayLength: "2,850 meters",
                terminalArea: "18,000 sqm",
                iataCode: "ZYL", 
                currency: "BDT", 
                countryCode: "BD", 
                isoCountryCode: "BD",
                timeZone: "GMT +6 Hr.", 
                summerTime: "0 Hr.",
                summerStartDate: "N/A",
                summerEndDate: "N/A",
                destinationCode: "3356",
                terminalCount: 1,
                runways: 1,
                hubFor: ["US-Bangla Airlines"],
                avgDailyFlights: 25,
                passengerCapacity: "800,000/year",
                lastRenovation: "2020",
                contactPhone: "+880 821 713 172",
                website: "www.caab.gov.bd",
                category: "Regional",
                icaoCode: "VGSY"
            },
            { 
                id: 13, 
                name: "Singapore Changi Airport", 
                iata: "SIN(SG)", 
                status: "Active", 
                city: "Singapore", 
                country: "Singapore", 
                latitude: "N 1° 21' 01\"", 
                longitude: "E 103° 59' 40\"", 
                altitude: "7 Meters", 
                flyOverAltitude: "5000 Feet", 
                runwayLength: "4,000 meters",
                terminalArea: "1,080,000 sqm",
                iataCode: "SIN", 
                currency: "SGD", 
                countryCode: "SG", 
                isoCountryCode: "SG",
                timeZone: "GMT +8 Hr.", 
                summerTime: "0 Hr.",
                summerStartDate: "N/A",
                summerEndDate: "N/A",
                destinationCode: "3306",
                terminalCount: 4,
                runways: 2,
                hubFor: ["Singapore Airlines", "Scoot"],
                avgDailyFlights: 950,
                passengerCapacity: "85 million/year",
                lastRenovation: "2023",
                contactPhone: "+65 6595 6868",
                website: "www.changiairport.com",
                category: "International Hub",
                icaoCode: "WSSS"
            },
            { 
                id: 14, 
                name: "Suvarnabhumi Airport", 
                iata: "BKK(TH)", 
                status: "Active", 
                city: "Bangkok", 
                country: "Thailand", 
                latitude: "N 13° 40' 52\"", 
                longitude: "E 100° 44' 50\"", 
                altitude: "2 Meters", 
                flyOverAltitude: "4500 Feet", 
                runwayLength: "4,000 meters",
                terminalArea: "563,000 sqm",
                iataCode: "BKK", 
                currency: "THB", 
                countryCode: "TH", 
                isoCountryCode: "TH",
                timeZone: "GMT +7 Hr.", 
                summerTime: "0 Hr.",
                summerStartDate: "N/A",
                summerEndDate: "N/A",
                destinationCode: "3885",
                terminalCount: 2,
                runways: 2,
                hubFor: ["Thai Airways", "Bangkok Airways"],
                avgDailyFlights: 700,
                passengerCapacity: "60 million/year",
                lastRenovation: "2022",
                contactPhone: "+66 2 132 1888",
                website: "www.suvarnabhumiairport.com",
                category: "International Hub",
                icaoCode: "VTBS"
            }
        ];

        // Generate more airports to reach 50
        const additionalAirports = [
            "LONDON HEATHROW", "PARIS CHARLES DE GAULLE", "FRANKFURT", "AMSTERDAM SCHIPHOL", "ISTANBUL", 
            "DOHA", "MUSCAT", "KUWAIT", "BAHRAIN", "RIYADH", "CAIRO", "JAKARTA", "MANILA", "TOKYO NARITA", 
            "SEOUL INCHEON", "BEIJING CAPITAL", "SHANGHAI PUDONG", "SYDNEY", "MELBOURNE", "AUCKLAND", 
            "TORONTO PEARSON", "VANCOUVER", "NEW YORK JFK", "LOS ANGELES", "CHICAGO O'HARE", "MIAMI", 
            "ATLANTA", "DALLAS", "HOUSTON", "SAN FRANCISCO", "SEATTLE", "BOSTON", "WASHINGTON DULLES", 
            "PHILADELPHIA", "DETROIT", "MINNEAPOLIS", "DENVER", "LAS VEGAS", "PHOENIX", "ORLANDO"
        ];

        // full names of the generated airports (the short names above still drive their IATA code and city)
        const additionalAirportFullNames = [
            "London Heathrow Airport", "Paris Charles de Gaulle Airport", "Frankfurt Airport", "Amsterdam Airport Schiphol", "Istanbul Airport",
            "Hamad International Airport", "Muscat International Airport", "Kuwait International Airport", "Bahrain International Airport", "King Khalid International Airport", "Cairo International Airport", "Soekarno-Hatta International Airport", "Ninoy Aquino International Airport", "Narita International Airport",
            "Incheon International Airport", "Beijing Capital International Airport", "Shanghai Pudong International Airport", "Sydney Kingsford Smith Airport", "Melbourne Airport", "Auckland Airport",
            "Toronto Pearson International Airport", "Vancouver International Airport", "John F. Kennedy International Airport", "Los Angeles International Airport", "O'Hare International Airport", "Miami International Airport",
            "Hartsfield-Jackson Atlanta International Airport", "Dallas/Fort Worth International Airport", "George Bush Intercontinental Airport", "San Francisco International Airport", "Seattle-Tacoma International Airport", "Boston Logan International Airport", "Washington Dulles International Airport",
            "Philadelphia International Airport", "Detroit Metropolitan Wayne County Airport", "Minneapolis-Saint Paul International Airport", "Denver International Airport", "Harry Reid International Airport", "Phoenix Sky Harbor International Airport", "Orlando International Airport"
        ];
        const countries = ["GB", "FR", "DE", "NL", "TR", "QA", "OM", "KW", "BH", "SA", "EG", "ID", "PH", "JP", "KR", "CN", "CN", "AU", "AU", "NZ", "CA", "CA", "US", "US", "US", "US", "US", "US", "US", "US", "US", "US", "US", "US", "US", "US", "US", "US", "US", "US"];
        const currencies = ["GBP", "EUR", "EUR", "EUR", "TRY", "QAR", "OMR", "KWD", "BHD", "SAR", "EGP", "IDR", "PHP", "JPY", "KRW", "CNY", "CNY", "AUD", "AUD", "NZD", "CAD", "CAD", "USD", "USD", "USD", "USD", "USD", "USD", "USD", "USD", "USD", "USD", "USD", "USD", "USD", "USD", "USD", "USD", "USD", "USD"];
        
        for (let i = 0; i < additionalAirports.length; i++) {
            const airportName = additionalAirports[i];
            const countryCode = countries[i];
            const iataCode = airportName.split(' ')[0].substring(0, 3).toUpperCase();
            const status = Math.random() > 0.3 ? "Active" : "Deactivated";
            const category = ["International Hub", "International", "Regional", "Domestic"][Math.floor(Math.random() * 4)];
            const hasSummerTime = Math.random() > 0.7;
            
            airportData.push({
                id: airportData.length + 1,
                name: additionalAirportFullNames[i] || airportName,
                iata: `${iataCode}(${countryCode})`,
                status: status,
                city: airportName.split(' ')[0],
                country: countryCode,
                latitude: `N ${Math.floor(Math.random() * 90)}° ${Math.floor(Math.random() * 60)}' ${Math.floor(Math.random() * 60)}"`,
                longitude: `E ${Math.floor(Math.random() * 180)}° ${Math.floor(Math.random() * 60)}' ${Math.floor(Math.random() * 60)}"`,
                altitude: `${Math.floor(Math.random() * 2000)} Meters`,
                flyOverAltitude: `${Math.floor(Math.random() * 10000)} Feet`,
                runwayLength: `${Math.floor(Math.random() * 3000) + 2000} meters`,
                terminalArea: `${Math.floor(Math.random() * 500000) + 10000} sqm`,
                iataCode: iataCode,
                currency: currencies[i],
                countryCode: countryCode,
                isoCountryCode: countryCode,
                timeZone: `GMT ${Math.random() > 0.5 ? '+' : '-'}${Math.floor(Math.random() * 12)} Hr.`,
                summerTime: hasSummerTime ? "1 Hr." : "0 Hr.",
                summerStartDate: hasSummerTime ? `${["March", "April"][Math.floor(Math.random() * 2)]} ${Math.floor(Math.random() * 30) + 1}, 2026` : "N/A",
                summerEndDate: hasSummerTime ? `${["October", "November"][Math.floor(Math.random() * 2)]} ${Math.floor(Math.random() * 30) + 1}, 2026` : "N/A",
                destinationCode: `${Math.floor(Math.random() * 9000) + 1000}`,
                terminalCount: Math.floor(Math.random() * 4) + 1,
                runways: Math.floor(Math.random() * 3) + 1,
                hubFor: status === "Active" ? ["Airline " + (i+1)] : [],
                avgDailyFlights: Math.floor(Math.random() * 500) + 50,
                passengerCapacity: `${Math.floor(Math.random() * 50) + 5} million/year`,
                lastRenovation: `${Math.floor(Math.random() * 8) + 2015}`,
                contactPhone: `+${Math.floor(Math.random() * 99) + 1} ${Math.floor(Math.random() * 900) + 100} ${Math.floor(Math.random() * 9000) + 1000}`,
                website: `www.${airportName.toLowerCase().replace(/ /g, '')}.com`,
                category: category,
                icaoCode: `${countryCode}${iataCode}`
            });
        }

        // Activity Logs Data
        let activityLogs = [
            { timestamp: "2026-01-14 10:30:15", user: "Admin User", action: "Viewed airport details", airport: "Aalesund Airport, Vigra", details: "Viewed detailed configuration" },
            { timestamp: "2026-01-14 09:45:22", user: "Admin User", action: "Changed status to Deactivated", airport: "Dubai International Airport", details: "Changed airport status from Active to Deactivated" },
            { timestamp: "2026-01-14 08:15:30", user: "Admin User", action: "Changed status to Active", airport: "Tribhuvan International Airport", details: "Changed airport status from Deactivated to Active" },
            { timestamp: "2026-01-13 16:20:45", user: "Admin User", action: "Exported airport data", airport: "All airports", details: "Exported data to Excel file" },
            { timestamp: "2026-01-13 14:10:18", user: "Admin User", action: "Viewed activity logs", airport: "N/A", details: "Viewed system activity log" }
        ];

        // DOM Elements
        const fullTableContainer = document.getElementById('fullTableContainer');
        const splitContainer = document.getElementById('splitContainer');
        const tableBody = document.getElementById('tableBody');
        const splitTableBody = document.getElementById('splitTableBody');
        const searchInput = document.getElementById('searchInput');
        const splitSearchInput = document.getElementById('splitSearchInput');
        const statusFilter = document.getElementById('statusFilter');
        const splitStatusFilter = document.getElementById('splitStatusFilter');
        const pageInfo = document.getElementById('pageInfo');
        const splitPageInfo = document.getElementById('splitPageInfo');
        const pageNumbers = document.getElementById('pageNumbers');
        const splitPageNumbers = document.getElementById('splitPageNumbers');
        const firstPageBtn = document.getElementById('firstPage');
        const splitFirstPageBtn = document.getElementById('splitFirstPage');
        const prevPageBtn = document.getElementById('prevPage');
        const splitPrevPageBtn = document.getElementById('splitPrevPage');
        const nextPageBtn = document.getElementById('nextPage');
        const splitNextPageBtn = document.getElementById('splitNextPage');
        const lastPageBtn = document.getElementById('lastPage');
        const splitLastPageBtn = document.getElementById('splitLastPage');
        const pageInput = document.getElementById('pageInput');
        const splitPageInput = document.getElementById('splitPageInput');
        const statusModal = document.getElementById('statusModal');
        const statusModalTitle = document.getElementById('statusModalTitle');
        const statusModalMessage = document.getElementById('statusModalMessage');
        const currentStatusBadge = document.getElementById('currentStatusBadge');
        const newStatusBadge = document.getElementById('newStatusBadge');
        const statusCancelBtn = document.getElementById('statusCancelBtn');
        const statusConfirmBtn = document.getElementById('statusConfirmBtn');
        const closeStatusModal = document.getElementById('closeStatusModal');
        const activityModal = document.getElementById('activityModal');
        const closeActivityModalBtn = document.getElementById('closeActivityModalBtn');
        const activityLogBtn = document.getElementById('activityLogBtn');
        const exportDataBtn = document.getElementById('exportDataBtn');
        const closeDetailsBtn = document.getElementById('closeDetailsBtn');
        const detailsContent = document.getElementById('detailsContent');
        const detailsSubtitle = document.getElementById('detailsSubtitle');
        const sidebar = document.getElementById('sidebar');
        const sidebarToggle = document.getElementById('sidebarToggle');
        const adminButton = document.getElementById('adminButton');

        // Get inline buttons
        const activityLogBtnInline = document.getElementById('activityLogBtnInline');
        const exportDataBtnInline = document.getElementById('exportDataBtnInline');
        const splitActivityLogBtn = document.getElementById('splitActivityLogBtn');
        const splitExportDataBtn = document.getElementById('splitExportDataBtn');

        // Pagination Variables
        let currentPage = 1;
        let splitCurrentPage = 1;
        const rowsPerPage = 15;
        let filteredData = [...airportData];
        let splitFilteredData = [...airportData];
        let airportToUpdate = null;
        let newStatus = null;
        let currentAirportId = null;
        const selectedAirports = new Set();
        let bulkTarget = null;

        // Store original order for maintaining position
        const originalOrder = new Map();
        airportData.forEach((airport, index) => {
            originalOrder.set(airport.id, index);
        });

        // Initialize
        document.addEventListener('DOMContentLoaded', function() {
            // Setup sidebar toggle
            setupSidebar();
            
            // Load saved statuses from localStorage
            loadSavedStatuses();
            
            // Initialize tables
            updateFullTable();
            updateSplitTable();
            
            // Event Listeners for Search and Filter (Full Table)
            searchInput.addEventListener('input', function() {
                currentPage = 1;
                updateFullTable();
            });
            
            statusFilter.addEventListener('change', function() {
                currentPage = 1;
                updateFullTable();
            });
            
            // Event Listeners for Search and Filter (Split Table)
            splitSearchInput.addEventListener('input', function() {
                splitCurrentPage = 1;
                updateSplitTable();
            });
            
            splitStatusFilter.addEventListener('change', function() {
                splitCurrentPage = 1;
                updateSplitTable();
            });
            
            // Pagination Event Listeners (Full Table)
            firstPageBtn.addEventListener('click', function() {
                if (currentPage > 1) {
                    currentPage = 1;
                    updateFullTable();
                }
            });
            
            prevPageBtn.addEventListener('click', function() {
                if (currentPage > 1) {
                    currentPage--;
                    updateFullTable();
                }
            });
            
            nextPageBtn.addEventListener('click', function() {
                const totalPages = Math.ceil(filteredData.length / rowsPerPage);
                if (currentPage < totalPages) {
                    currentPage++;
                    updateFullTable();
                }
            });
            
            lastPageBtn.addEventListener('click', function() {
                const totalPages = Math.ceil(filteredData.length / rowsPerPage);
                if (currentPage < totalPages) {
                    currentPage = totalPages;
                    updateFullTable();
                }
            });
            
            pageInput.addEventListener('change', function() {
                const totalPages = Math.ceil(filteredData.length / rowsPerPage);
                let page = parseInt(this.value);
                
                if (isNaN(page) || page < 1) {
                    page = 1;
                } else if (page > totalPages) {
                    page = totalPages;
                }
                
                currentPage = page;
                this.value = page;
                updateFullTable();
            });
            
            // Pagination Event Listeners (Split Table)
            splitFirstPageBtn.addEventListener('click', function() {
                if (splitCurrentPage > 1) {
                    splitCurrentPage = 1;
                    updateSplitTable();
                }
            });
            
            splitPrevPageBtn.addEventListener('click', function() {
                if (splitCurrentPage > 1) {
                    splitCurrentPage--;
                    updateSplitTable();
                }
            });
            
            splitNextPageBtn.addEventListener('click', function() {
                const totalPages = Math.ceil(splitFilteredData.length / rowsPerPage);
                if (splitCurrentPage < totalPages) {
                    splitCurrentPage++;
                    updateSplitTable();
                }
            });
            
            splitLastPageBtn.addEventListener('click', function() {
                const totalPages = Math.ceil(splitFilteredData.length / rowsPerPage);
                if (splitCurrentPage < totalPages) {
                    splitCurrentPage = totalPages;
                    updateSplitTable();
                }
            });
            
            splitPageInput.addEventListener('change', function() {
                const totalPages = Math.ceil(splitFilteredData.length / rowsPerPage);
                let page = parseInt(this.value);
                
                if (isNaN(page) || page < 1) {
                    page = 1;
                } else if (page > totalPages) {
                    page = totalPages;
                }
                
                splitCurrentPage = page;
                this.value = page;
                updateSplitTable();
            });
            
            // Status Modal Event Listeners
            statusCancelBtn.addEventListener('click', function() {
                statusModal.classList.remove('active');
                airportToUpdate = null;
                newStatus = null;
            });
            
            closeStatusModal.addEventListener('click', function() {
                statusModal.classList.remove('active');
                airportToUpdate = null;
                newStatus = null;
            });
            
            statusConfirmBtn.addEventListener('click', function() {
                if (airportToUpdate && newStatus) {
                    // Update status
                    const airportIndex = airportData.findIndex(a => a.id === airportToUpdate);
                    if (airportIndex !== -1) {
                        airportData[airportIndex].status = newStatus;
                        saveStatusToStorage(airportToUpdate, newStatus);
                        
                        // Update tables without changing order
                        updateFullTable();
                        updateSplitTable();
                        
                        // Update details if open
                        if (splitContainer.classList.contains('active') && currentAirportId === airportToUpdate) {
                            renderAirportDetails(airportToUpdate);
                        }
                        
                        showNotification(`Airport status changed to ${newStatus}`, 'success');
                    }
                    
                    statusModal.classList.remove('active');
                    airportToUpdate = null;
                    newStatus = null;
                }
            });
            
            // Close status modal when clicking outside
            statusModal.addEventListener('click', function(e) {
                if (e.target === this) {
                    this.classList.remove('active');
                    airportToUpdate = null;
                    newStatus = null;
                }
            });
            
            // Activity Log Modal (for all buttons)
            const openActivityLog = function() {
                // Add to activity logs (preserve "Viewed activity logs" behavior on open)
                const timestamp = new Date().toISOString().replace('T', ' ').substring(0, 19);
                activityLogs.unshift({
                    timestamp: timestamp,
                    user: "Admin User",
                    action: "Viewed activity logs",
                    airport: "N/A",
                    details: "Viewed system activity log"
                });

                setupActivityLogControls();
                activityModal.classList.add('active');
            };

            if (activityLogBtn) activityLogBtn.addEventListener('click', openActivityLog);
            activityLogBtnInline.addEventListener('click', openActivityLog);
            splitActivityLogBtn.addEventListener('click', openActivityLog);
            
            closeActivityModalBtn.addEventListener('click', function() {
                activityModal.classList.remove('active');
            });
            
            // Close activity modal when clicking outside
            activityModal.addEventListener('click', function(e) {
                if (e.target === this) {
                    this.classList.remove('active');
                }
            });
            
            // Export Data Button (for all buttons)
            const exportData = function() {
                exportToExcel();
            };
            
            exportDataBtnInline?.addEventListener('click', exportData);
            splitExportDataBtn?.addEventListener('click', exportData);
            
            // Close Details Button
            closeDetailsBtn.addEventListener('click', function() {
                closeDetails();
            });
            
            // Fix CSS gradient error in admin-icon
            document.querySelector('.admin-icon').style.background = 'linear-gradient(135deg, #00275e 0%, #1A3C7A 100%)';
        });

        // Setup sidebar toggle
        function setupSidebar() {
            // ── Ancillary text click → navigate ──
            document.getElementById('ancillaryTextLink').addEventListener('click', function(e) {
                e.stopPropagation();
                document.querySelectorAll('.feature-link, .submenu-item').forEach(el => el.classList.remove('active'));
                this.closest('.submenu-trigger').classList.add('active');
            });

            // ── Toggle icon → expand / collapse submenu ──
            document.getElementById('expandIconBtn').addEventListener('click', function(e) {
                e.preventDefault();
                e.stopPropagation();
                const trigger = document.getElementById('ancillaryTrigger');
                const items   = document.getElementById('ancillarySubmenuItems');
                const expanded = trigger.getAttribute('aria-expanded') === 'true';
                trigger.setAttribute('aria-expanded', !expanded);
                items.classList.toggle('expanded', !expanded);
            });

            // ── Submenu item navigation ──
            document.getElementById('ancillarySubmenuItems').addEventListener('click', function(e) {
                const item = e.target.closest('.submenu-item');
                if (!item) return;
                e.preventDefault();
                e.stopPropagation();
                document.querySelectorAll('.feature-link, .submenu-item').forEach(el => el.classList.remove('active'));
                item.classList.add('active');
                window.location.href = item.getAttribute('href');
            });

            // ── Sidebar collapse ──
            sidebarToggle.addEventListener('click', function(e) {
                e.preventDefault();
                e.stopPropagation();
                const collapsed = sidebar.classList.toggle('collapsed');
                const icon = this.querySelector('i');
                icon.classList.toggle('fa-chevron-left', !collapsed);
                icon.classList.toggle('fa-chevron-right', collapsed);
                localStorage.setItem('sidebarCollapsed', collapsed);
            });

            // Restore saved state
            if (localStorage.getItem('sidebarCollapsed') === 'true') {
                sidebar.classList.add('collapsed');
                sidebarToggle.querySelector('i').classList.replace('fa-chevron-left', 'fa-chevron-right');
            }

            // ── Admin navigation ──
            adminButton.addEventListener('click', function() {
                window.location.href = '../PSS Admin Module/homepage.html';
            });

            // ── Module button active state ──
            document.querySelector('.module-buttons').addEventListener('click', function(e) {
                const btn = e.target.closest('.module-btn');
                if (!btn) return;
                document.querySelectorAll('.module-btn').forEach(b => b.classList.remove('active'));
                btn.classList.add('active');
            });
        }

        // Load saved statuses from localStorage
        function loadSavedStatuses() {
            for (let i = 0; i < airportData.length; i++) {
                const savedStatus = localStorage.getItem(`airport_status_${airportData[i].id}`);
                if (savedStatus) {
                    airportData[i].status = savedStatus;
                }
            }
        }

        // Save status to localStorage
        function saveStatusToStorage(airportId, status) {
            localStorage.setItem(`airport_status_${airportId}`, status);
            
            // Add to activity logs
            const airport = airportData.find(a => a.id === airportId);
            if (airport) {
                const timestamp = new Date().toISOString().replace('T', ' ').substring(0, 19);
                activityLogs.unshift({
                    timestamp: timestamp,
                    user: "Admin User",
                    action: `Changed status to ${status}`,
                    airport: airport.name,
                    details: `Changed airport status from ${status === 'Active' ? 'Deactivated' : 'Active'} to ${status}`
                });
            }
        }

        // Filter Data Function (Full Table) - Maintain original order
        function filterData() {
            const searchTerm = searchInput.value.toLowerCase();
            const statusValue = statusFilter.value;
            
            filteredData = airportData.filter(airport => {
                const matchesSearch = searchTerm === '' || 
                    airport.name.toLowerCase().includes(searchTerm) ||
                    airport.iata.toLowerCase().includes(searchTerm) ||
                    airport.city.toLowerCase().includes(searchTerm);
                
                const matchesStatus = statusValue === 'all' || airport.status === statusValue;
                
                return matchesSearch && matchesStatus;
            });
            
            // Sort by original order, not by status
            filteredData.sort((a, b) => {
                const orderA = originalOrder.get(a.id);
                const orderB = originalOrder.get(b.id);
                return orderA - orderB;
            });
            
            return filteredData;
        }

        // Filter Data Function (Split Table) - Maintain original order
        function filterSplitData() {
            const searchTerm = splitSearchInput.value.toLowerCase();
            const statusValue = splitStatusFilter.value;
            
            splitFilteredData = airportData.filter(airport => {
                const matchesSearch = searchTerm === '' || 
                    airport.name.toLowerCase().includes(searchTerm) ||
                    airport.iata.toLowerCase().includes(searchTerm) ||
                    airport.city.toLowerCase().includes(searchTerm);
                
                const matchesStatus = statusValue === 'all' || airport.status === statusValue;
                
                return matchesSearch && matchesStatus;
            });
            
            // Sort by original order, not by status
            splitFilteredData.sort((a, b) => {
                const orderA = originalOrder.get(a.id);
                const orderB = originalOrder.get(b.id);
                return orderA - orderB;
            });
            
            return splitFilteredData;
        }

        // Update Full Table Function
        function updateFullTable() {
            filterData();
            
            const startIndex = (currentPage - 1) * rowsPerPage;
            const endIndex = startIndex + rowsPerPage;
            const pageData = filteredData.slice(startIndex, endIndex);
            
            tableBody.innerHTML = '';
            
            pageData.forEach(airport => {
                const row = document.createElement('tr');
                
                row.innerHTML = `
                    <td class="col-check"><input type="checkbox" class="ap-check" data-id="${airport.id}" ${selectedAirports.has(airport.id) ? 'checked' : ''} aria-label="Select ${airport.iataCode}"></td>
                    <td>${airport.name}</td>
                    <td>${airport.iata}</td>
                    <td>
                        <span class="status-badge ${airport.status === 'Active' ? 'status-active' : 'status-deactivated'}" 
                              data-id="${airport.id}" 
                              data-status="${airport.status}">
                            ${airport.status}
                        </span>
                    </td>
                    <td>
                        <div class="action-buttons">
                            <button class="table-btn view" data-id="${airport.id}">
                                <i class="fas fa-eye"></i> View
                            </button>
                        </div>
                    </td>
                    <td class="col-action"><button type="button" class="ap-act ${airport.status === 'Active' ? 'off' : 'on'}" data-id="${airport.id}" title="${airport.status === 'Active' ? 'Deactivate' : 'Activate'} this airport"><i class="fas ${airport.status === 'Active' ? 'fa-ban' : 'fa-circle-check'}"></i> ${airport.status === 'Active' ? 'Deactivate' : 'Activate'}</button></td>
                `;
                
                // Add event listener to view button
                const viewBtn = row.querySelector('.table-btn.view');
                viewBtn.addEventListener('click', function() {
                    const airportId = parseInt(this.dataset.id);
                    openDetails(airportId);
                });
                
                tableBody.appendChild(row);
            });
            
            updateFullPaginationInfo();
            updateFullPageNumbers();
            syncSelectionUI();
        }

        // Update Split Table Function
        function updateSplitTable() {
            filterSplitData();
            
            const startIndex = (splitCurrentPage - 1) * rowsPerPage;
            const endIndex = startIndex + rowsPerPage;
            const pageData = splitFilteredData.slice(startIndex, endIndex);
            
            splitTableBody.innerHTML = '';
            
            pageData.forEach(airport => {
                const row = document.createElement('tr');
                
                row.innerHTML = `
                    <td class="col-check"><input type="checkbox" class="ap-check" data-id="${airport.id}" ${selectedAirports.has(airport.id) ? 'checked' : ''} aria-label="Select ${airport.iataCode}"></td>
                    <td>${airport.name}</td>
                    <td>${airport.iata}</td>
                    <td>
                        <span class="status-badge ${airport.status === 'Active' ? 'status-active' : 'status-deactivated'}" 
                              data-id="${airport.id}" 
                              data-status="${airport.status}">
                            ${airport.status}
                        </span>
                    </td>
                    <td>
                        <div class="action-buttons">
                            <button class="table-btn view" data-id="${airport.id}">
                                <i class="fas fa-eye"></i> View
                            </button>
                        </div>
                    </td>
                    <td class="col-action"><button type="button" class="ap-act ${airport.status === 'Active' ? 'off' : 'on'}" data-id="${airport.id}" title="${airport.status === 'Active' ? 'Deactivate' : 'Activate'} this airport"><i class="fas ${airport.status === 'Active' ? 'fa-ban' : 'fa-circle-check'}"></i> ${airport.status === 'Active' ? 'Deactivate' : 'Activate'}</button></td>
                `;
                
                // Add event listener to view button
                const viewBtn = row.querySelector('.table-btn.view');
                viewBtn.addEventListener('click', function() {
                    const airportId = parseInt(this.dataset.id);
                    openDetails(airportId);
                });
                
                splitTableBody.appendChild(row);
            });
            
            updateSplitPaginationInfo();
            updateSplitPageNumbers();
            syncSelectionUI();
        }

        // ===== Bulk select / activate / deactivate =====
        function syncSelectionUI() {
            document.querySelectorAll('.airport-table').forEach(table => {
                const boxes = [...table.querySelectorAll('tbody .ap-check')];
                const all = table.querySelector('.ap-check-all');
                const n = boxes.filter(b => b.checked).length;
                boxes.forEach(b => b.closest('tr').classList.toggle('ap-selected', b.checked));
                if (all) {
                    all.checked = boxes.length > 0 && n === boxes.length;
                    all.indeterminate = n > 0 && n < boxes.length;
                }
                const total = selectedAirports.size;
                const chip = table.querySelector('.act-count');
                if (chip) { chip.textContent = total; chip.style.display = total ? '' : 'none'; }
                table.querySelectorAll('.ap-bulk').forEach(btn => { btn.disabled = total === 0; });
            });
        }

        function openStatusChange(airportId, status) {
            const airport = airportData.find(a => a.id === airportId);
            if (!airport) return;
            airportToUpdate = airportId;
            newStatus = status;
            const act = status === 'Active';
            document.getElementById('statusModalCard').dataset.tone = act ? 'on' : 'off';
            document.getElementById('smHeroIcon').className = `fas ${act ? 'fa-circle-check' : 'fa-ban'}`;
            statusModalTitle.textContent = act ? 'Activate airport' : 'Deactivate airport';
            document.getElementById('smCode').textContent = airport.iataCode || airport.iata;
            document.getElementById('smName').textContent = airport.name;
            document.getElementById('smPlace').textContent = [airport.city, airport.country].filter(Boolean).join(', ') || '—';
            statusModalMessage.textContent = `Please confirm you want to ${act ? 'activate' : 'deactivate'} this airport. This takes effect immediately.`;
            document.getElementById('smNoteText').textContent = act
                ? 'The airport becomes available again for flight schedules, connecting flights and availability tracking.'
                : 'The airport will no longer be offered for new schedules or connecting flights. Existing records are kept and the change can be reverted at any time.';
            document.getElementById('smWhen').textContent = new Date().toLocaleString([], { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
            document.getElementById('smConfirmText').textContent = act ? 'Activate Airport' : 'Deactivate Airport';
            currentStatusBadge.textContent = airport.status;
            currentStatusBadge.className = `status-badge ${airport.status === 'Active' ? 'status-active' : 'status-deactivated'}`;
            newStatusBadge.textContent = status;
            newStatusBadge.className = `status-badge ${status === 'Active' ? 'status-active' : 'status-deactivated'}`;
            statusModal.classList.add('active');
        }

        function openBulkModal(target) {
            const list = airportData.filter(a => selectedAirports.has(a.id));
            const affected = list.filter(a => a.status !== target);
            if (!list.length) return;
            if (!affected.length) {
                showNotification(`All selected airports are already ${target === 'Active' ? 'active' : 'deactivated'}`, 'info');
                return;
            }
            bulkTarget = target;
            const act = target === 'Active';
            document.getElementById('bulkModalTitle').textContent = `${act ? 'Activate' : 'Deactivate'} ${affected.length} airport${affected.length > 1 ? 's' : ''}`;
            document.getElementById('bulkModalMessage').textContent = `${affected.length} of ${list.length} selected airport${list.length > 1 ? 's' : ''} will be set to ${target}.` + (list.length > affected.length ? ` ${list.length - affected.length} already ${target === 'Active' ? 'active' : 'deactivated'} will be skipped.` : '');
            document.getElementById('bulkModalList').innerHTML = affected.map(a =>
                `<span class="bulk-chip ${act ? 'on' : 'off'}"><b>${a.iataCode || a.iata}</b>${a.name}</span>`).join('');
            const confirmBtn = document.getElementById('bulkConfirmBtn');
            confirmBtn.className = 'btn-modal btn-modal-confirm';
            confirmBtn.innerHTML = `<i class="fas fa-check"></i> ${act ? 'Activate' : 'Deactivate'} ${affected.length} airport${affected.length > 1 ? 's' : ''}`;
            document.getElementById('bulkModalCard').dataset.tone = act ? 'on' : 'off';
            document.getElementById('bulkHeroIcon').className = `fas ${act ? 'fa-circle-check' : 'fa-ban'}`;
            document.getElementById('bulkStats').innerHTML =
                `<div class="bulk-stat"><b>${list.length}</b><span>Selected</span></div>` +
                `<div class="bulk-stat hl"><b>${affected.length}</b><span>Will change</span></div>` +
                `<div class="bulk-stat"><b>${list.length - affected.length}</b><span>Skipped</span></div>`;
            document.getElementById('bulkNoteText').textContent = act
                ? 'Activated airports become available again for schedules, connecting flights and availability tracking.'
                : 'Deactivated airports will no longer be offered for new schedules or connecting flights. Existing records are kept and each change is written to the activity log.';            document.getElementById('bulkModal').classList.add('active');
        }

        function closeBulkModal() {
            document.getElementById('bulkModal').classList.remove('active');
            bulkTarget = null;
        }

        function applyBulk() {
            if (!bulkTarget) return;
            let changed = 0;
            airportData.forEach(a => {
                if (selectedAirports.has(a.id) && a.status !== bulkTarget) {
                    a.status = bulkTarget;
                    saveStatusToStorage(a.id, bulkTarget);
                    changed++;
                }
            });
            const target = bulkTarget;
            selectedAirports.clear();
            closeBulkModal();
            updateFullTable();
            updateSplitTable();
            if (splitContainer.classList.contains('active') && currentAirportId) renderAirportDetails(currentAirportId);
            showNotification(`${changed} airport${changed !== 1 ? 's' : ''} ${target === 'Active' ? 'activated' : 'deactivated'}`, 'success');
        }

        document.addEventListener('change', function(e) {
            const cb = e.target.closest && e.target.closest('.ap-check');
            if (!cb) return;
            if (cb.classList.contains('ap-check-all')) {
                const table = cb.closest('table');
                table.querySelectorAll('tbody .ap-check').forEach(b => {
                    b.checked = cb.checked;
                    const id = parseInt(b.dataset.id);
                    if (cb.checked) selectedAirports.add(id); else selectedAirports.delete(id);
                });
            } else {
                const id = parseInt(cb.dataset.id);
                if (cb.checked) selectedAirports.add(id); else selectedAirports.delete(id);
            }
            syncSelectionUI();
        });

        document.addEventListener('click', function(e) {
            const one = e.target.closest('.ap-act');
            if (one) {
                const id = parseInt(one.dataset.id);
                const a = airportData.find(x => x.id === id);
                if (a) openStatusChange(id, a.status === 'Active' ? 'Deactivated' : 'Active');
                return;
            }
            const bulk = e.target.closest('.ap-bulk');
            if (bulk && !bulk.disabled) openBulkModal(bulk.dataset.bulk);
        });

        document.getElementById('bulkConfirmBtn').addEventListener('click', applyBulk);
        document.getElementById('bulkCancelBtn').addEventListener('click', closeBulkModal);
        document.getElementById('closeBulkModal').addEventListener('click', closeBulkModal);
        document.getElementById('bulkModal').addEventListener('click', function(e) { if (e.target === this) closeBulkModal(); });

        // Update Full Pagination Info
        function updateFullPaginationInfo() {
            const totalItems = filteredData.length;
            const totalPages = Math.ceil(totalItems / rowsPerPage);
            const startItem = totalItems > 0 ? (currentPage - 1) * rowsPerPage + 1 : 0;
            const endItem = Math.min(currentPage * rowsPerPage, totalItems);
            
            pageInfo.textContent = `Showing ${startItem} to ${endItem} of ${totalItems} entries`;
            
            firstPageBtn.disabled = currentPage === 1;
            prevPageBtn.disabled = currentPage === 1;
            nextPageBtn.disabled = currentPage === totalPages || totalPages === 0;
            lastPageBtn.disabled = currentPage === totalPages || totalPages === 0;
            
            pageInput.value = currentPage;
            pageInput.max = totalPages;
        }

        // Update Split Pagination Info
        function updateSplitPaginationInfo() {
            const totalItems = splitFilteredData.length;
            const totalPages = Math.ceil(totalItems / rowsPerPage);
            const startItem = totalItems > 0 ? (splitCurrentPage - 1) * rowsPerPage + 1 : 0;
            const endItem = Math.min(splitCurrentPage * rowsPerPage, totalItems);
            
            splitPageInfo.textContent = `Showing ${startItem} to ${endItem} of ${totalItems} entries`;
            
            splitFirstPageBtn.disabled = splitCurrentPage === 1;
            splitPrevPageBtn.disabled = splitCurrentPage === 1;
            splitNextPageBtn.disabled = splitCurrentPage === totalPages || totalPages === 0;
            splitLastPageBtn.disabled = splitCurrentPage === totalPages || totalPages === 0;
            
            splitPageInput.value = splitCurrentPage;
            splitPageInput.max = totalPages;
        }

        // Update Full Page Numbers
        function updateFullPageNumbers() {
            const totalPages = Math.ceil(filteredData.length / rowsPerPage);
            pageNumbers.innerHTML = '';
            
            if (totalPages <= 1) return;
            
            addFullPageNumber(1);
            
            let startPage = Math.max(2, currentPage - 1);
            let endPage = Math.min(totalPages - 1, currentPage + 1);
            
            if (startPage > 2) {
                pageNumbers.innerHTML += '<span class="page-number">...</span>';
            }
            
            for (let i = startPage; i <= endPage; i++) {
                if (i !== 1 && i !== totalPages) {
                    addFullPageNumber(i);
                }
            }
            
            if (endPage < totalPages - 1) {
                pageNumbers.innerHTML += '<span class="page-number">...</span>';
            }
            
            if (totalPages > 1) {
                addFullPageNumber(totalPages);
            }
        }

        // Update Split Page Numbers
        function updateSplitPageNumbers() {
            const totalPages = Math.ceil(splitFilteredData.length / rowsPerPage);
            splitPageNumbers.innerHTML = '';
            
            if (totalPages <= 1) return;
            
            addSplitPageNumber(1);
            
            let startPage = Math.max(2, splitCurrentPage - 1);
            let endPage = Math.min(totalPages - 1, splitCurrentPage + 1);
            
            if (startPage > 2) {
                splitPageNumbers.innerHTML += '<span class="page-number">...</span>';
            }
            
            for (let i = startPage; i <= endPage; i++) {
                if (i !== 1 && i !== totalPages) {
                    addSplitPageNumber(i);
                }
            }
            
            if (endPage < totalPages - 1) {
                splitPageNumbers.innerHTML += '<span class="page-number">...</span>';
            }
            
            if (totalPages > 1) {
                addSplitPageNumber(totalPages);
            }
        }

        // Add Full Page Number Function
        function addFullPageNumber(page) {
            const pageElement = document.createElement('span');
            pageElement.className = 'page-number';
            if (page === currentPage) {
                pageElement.classList.add('active');
            }
            pageElement.textContent = page;
            pageElement.addEventListener('click', function() {
                currentPage = page;
                updateFullTable();
            });
            pageNumbers.appendChild(pageElement);
        }

        // Add Split Page Number Function
        function addSplitPageNumber(page) {
            const pageElement = document.createElement('span');
            pageElement.className = 'page-number';
            if (page === splitCurrentPage) {
                pageElement.classList.add('active');
            }
            pageElement.textContent = page;
            pageElement.addEventListener('click', function() {
                splitCurrentPage = page;
                updateSplitTable();
            });
            splitPageNumbers.appendChild(pageElement);
        }

        // Open Details Function
        function openDetails(airportId) {
            currentAirportId = airportId;
            
            // Switch to split view
            fullTableContainer.style.display = 'none';
            splitContainer.classList.add('active');
            
            // Render details
            renderAirportDetails(airportId);
            
            // Update split table with current search/filter values
            splitSearchInput.value = searchInput.value;
            splitStatusFilter.value = statusFilter.value;
            updateSplitTable();
            
            // Add to activity logs
            const airport = airportData.find(a => a.id === airportId);
            const timestamp = new Date().toISOString().replace('T', ' ').substring(0, 19);
            activityLogs.unshift({
                timestamp: timestamp,
                user: "Admin User",
                action: "Viewed airport details",
                airport: airport.name,
                details: "Viewed detailed airport configuration"
            });
        }

        // Close Details Function
        function closeDetails() {
            // Switch back to full table view
            splitContainer.classList.remove('active');
            fullTableContainer.style.display = 'flex';
            
            currentAirportId = null;
        }

        // Render airport details - UPDATED with new layout (field name and data box on same line)
        function renderAirportDetails(airportId) {
            const airport = airportData.find(a => a.id === airportId);
            if (!airport) return;
            
            detailsSubtitle.textContent = `Detailed information about ${airport.name}`;
            
            const detailsHTML = `
                <div class="info-card">
                    <div class="ic-code"><i class="fa-solid fa-plane"></i>${airport.iataCode}</div>
                    <div class="ic-body">
                        <h4>${airport.name}</h4>
                        <p>${airport.category} airport serving ${airport.city}, ${airport.country}.</p>
                        <div class="ic-tags">
                            <span><i class="fa-solid fa-location-dot"></i>${airport.city}, ${airport.country}</span>
                            <span><i class="fa-solid fa-layer-group"></i>${airport.category}</span>
                            <span class="${airport.status === 'Active' ? 'ic-ok' : 'ic-off'}"><i class="fa-solid fa-circle"></i>${airport.status}</span>
                        </div>
                    </div>
                </div>
                
                <div class="detail-section">
                    <h3 class="section-title">Destination Airport</h3>
                    <div class="detail-row">
                        <div class="detail-item">
                            <div class="detail-label">Airport Code</div>
                            <div class="detail-value-box">${airport.iata} / ${airport.iataCode}</div>
                        </div>
                        <div class="detail-item">
                            <div class="detail-label">City</div>
                            <div class="detail-value-box">${airport.city}</div>
                        </div>
                    </div>
                    <div class="detail-row">
                        <div class="detail-item">
                            <div class="detail-label">Country</div>
                            <div class="detail-value-box">${airport.country}</div>
                        </div>
                        <div class="detail-item">
                            <div class="detail-label">Status</div>
                            <div class="detail-value-box">
                                <span class="status-badge ${airport.status === 'Active' ? 'status-active' : 'status-deactivated'}">${airport.status}</span>
                            </div>
                        </div>
                    </div>
                </div>
                
                <div class="section-divider"></div>
                
                <div class="detail-section">
                    <h3 class="section-title">Geographic Coordinates</h3>
                    <div class="detail-row">
                        <div class="detail-item">
                            <div class="detail-label">Latitude</div>
                            <div class="detail-value-box">${airport.latitude}</div>
                        </div>
                        <div class="detail-item">
                            <div class="detail-label">Longitude</div>
                            <div class="detail-value-box">${airport.longitude}</div>
                        </div>
                    </div>
                    <div class="detail-row">
                        <div class="detail-item">
                            <div class="detail-label">Altitude</div>
                            <div class="detail-value-box">${airport.altitude}</div>
                        </div>
                        <div class="detail-item">
                            <div class="detail-label">Fly Over Altitude</div>
                            <div class="detail-value-box">${airport.flyOverAltitude}</div>
                        </div>
                    </div>
                    <div class="detail-row">
                        <div class="detail-item">
                            <div class="detail-label">Runway Length</div>
                            <div class="detail-value-box">${airport.runwayLength}</div>
                        </div>
                        <div class="detail-item">
                            <div class="detail-label">Terminal Area</div>
                            <div class="detail-value-box">${airport.terminalArea}</div>
                        </div>
                    </div>
                </div>
                
                <div class="section-divider"></div>
                
                <div class="detail-section">
                    <h3 class="section-title">IATA Code & ISO Country Code</h3>
                    <div class="detail-row">
                        <div class="detail-item">
                            <div class="detail-label">IATA Code</div>
                            <div class="detail-value-box">${airport.iataCode}</div>
                        </div>
                        <div class="detail-item">
                            <div class="detail-label">ISO Country Code</div>
                            <div class="detail-value-box">${airport.isoCountryCode}</div>
                        </div>
                    </div>
                    <div class="detail-row">
                        <div class="detail-item">
                            <div class="detail-label">Currency Country Code</div>
                            <div class="detail-value-box">${airport.currency}</div>
                        </div>
                        <div class="detail-item">
                            <div class="detail-label">IATA Publication Currency</div>
                            <div class="detail-value-box">${airport.currency}</div>
                        </div>
                    </div>
                    <div class="detail-row-single">
                        <div class="detail-item-single">
                            <div class="detail-label-single">Country Code ISO 3166</div>
                            <div class="detail-value-box-single">${airport.countryCode}</div>
                        </div>
                    </div>
                </div>
                
                <div class="section-divider"></div>
                
                <div class="detail-section">
                    <h3 class="section-title">Time Zones</h3>
                    <div class="detail-row">
                        <div class="detail-item">
                            <div class="detail-label">Destination Name</div>
                            <div class="detail-value-box">${airport.name}</div>
                        </div>
                        <div class="detail-item">
                            <div class="detail-label">Destination Code</div>
                            <div class="detail-value-box">${airport.destinationCode}</div>
                        </div>
                    </div>
                    <div class="detail-row">
                        <div class="detail-item">
                            <div class="detail-label">GMT difference</div>
                            <div class="detail-value-box">${airport.timeZone}</div>
                        </div>
                        <div class="detail-item">
                            <div class="detail-label">Summer time</div>
                            <div class="detail-value-box">${airport.summerTime}</div>
                        </div>
                    </div>
                    
                    ${airport.summerTime !== "0 Hr." ? `
                    <div class="detail-row">
                        <div class="detail-item">
                            <div class="detail-label">Summer time start date (LT)</div>
                            <div class="detail-value-box">${airport.summerStartDate}</div>
                        </div>
                        <div class="detail-item">
                            <div class="detail-label">Summer time end date (LT)</div>
                            <div class="detail-value-box">${airport.summerEndDate}</div>
                        </div>
                    </div>
                    ` : ''}
                    
                    ${airport.summerTime === "0 Hr." ? `
                    <div class="no-daylight-box">
                        <div class="no-daylight-text">No daylight saving time scheduled for this destination</div>
                    </div>
                    ` : ''}
                    
                    <div style="margin-top: 20px;">
                        <table class="timezone-table">
                            <thead>
                                <tr>
                                    <th>Time difference GMT</th>
                                    <th>Summer time difference</th>
                                    <th>Summer time start date (LT)</th>
                                    <th>Summer time end date (LT)</th>
                                </tr>
                            </thead>
                            <tbody>
                                <tr>
                                    <td>${airport.timeZone}</td>
                                    <td>${airport.summerTime}</td>
                                    <td>${airport.summerStartDate}</td>
                                    <td>${airport.summerEndDate}</td>
                                </tr>
                            </tbody>
                        </table>
                    </div>
                </div>
                
                <div class="section-divider"></div>
                
                <div class="detail-section">
                    <h3 class="section-title">Additional Information</h3>
                    <div class="detail-row">
                        <div class="detail-item">
                            <div class="detail-label">ICAO Code</div>
                            <div class="detail-value-box">${airport.icaoCode || 'N/A'}</div>
                        </div>
                        <div class="detail-item">
                            <div class="detail-label">Terminals</div>
                            <div class="detail-value-box">${airport.terminalCount}</div>
                        </div>
                    </div>
                    <div class="detail-row">
                        <div class="detail-item">
                            <div class="detail-label">Runways</div>
                            <div class="detail-value-box">${airport.runways}</div>
                        </div>
                        <div class="detail-item">
                            <div class="detail-label">Daily Flights</div>
                            <div class="detail-value-box">${airport.avgDailyFlights}</div>
                        </div>
                    </div>
                    <div class="detail-row">
                        <div class="detail-item">
                            <div class="detail-label">Passenger Capacity</div>
                            <div class="detail-value-box">${airport.passengerCapacity}</div>
                        </div>
                        <div class="detail-item">
                            <div class="detail-label">Last Renovation</div>
                            <div class="detail-value-box">${airport.lastRenovation}</div>
                        </div>
                    </div>
                    <div class="detail-row">
                        <div class="detail-item">
                            <div class="detail-label">Contact Phone</div>
                            <div class="detail-value-box">${airport.contactPhone}</div>
                        </div>
                        <div class="detail-item">
                            <div class="detail-label">Website</div>
                            <div class="detail-value-box">${airport.website}</div>
                        </div>
                    </div>
                </div>
            `;
            
            detailsContent.innerHTML = detailsHTML;
        }

        // ===== Activity Log (ported from Aircraft Types, adapted to Operating Airports data) =====
        let alActiveFilter = 'all';
        let alSearchQuery  = '';

        function alGetCategory(action) {
            const a = (action || '').toLowerCase();
            if (a.includes('export')) return 'export';
            if (a.includes('delet') || a.includes('remov')) return 'deleted';
            if (a.includes('add')) return 'added';
            if (a.includes('edit') || a.includes('modif') || a.includes('updat') || a.includes('chang')) return 'edited';
            return 'added';
        }
        const alIcons  = { added:'fa-plus-circle', edited:'fa-pen', deleted:'fa-trash', export:'fa-download' };
        const alLabels = { added:'ADDED', edited:'EDITED', deleted:'DELETED', export:'EXPORT' };

        function renderAlTimeline() {
            const timeline  = document.getElementById('alTimeline');
            const countText = document.getElementById('alCountText');
            if (!timeline) return;

            const q = alSearchQuery.toLowerCase();
            const filtered = activityLogs.filter(log => {
                const cat = alGetCategory(log.action);
                const matchFilter = alActiveFilter === 'all' || cat === alActiveFilter;
                const matchSearch = !q
                    || (log.action   && log.action.toLowerCase().includes(q))
                    || (log.details  && log.details.toLowerCase().includes(q))
                    || (log.user     && log.user.toLowerCase().includes(q))
                    || (log.airport  && log.airport.toLowerCase().includes(q))
                    || (log.timestamp && log.timestamp.toLowerCase().includes(q));
                return matchFilter && matchSearch;
            });

            countText.textContent = `${filtered.length} entr${filtered.length === 1 ? 'y' : 'ies'}`;

            if (filtered.length === 0) {
                timeline.innerHTML = `<div class="al-empty"><i class="fas fa-inbox"></i><p>No log entries found</p></div>`;
                return;
            }

            timeline.innerHTML = filtered.map((log, i) => {
                const cat   = alGetCategory(log.action);
                const icon  = alIcons[cat]  || 'fa-circle';
                const label = alLabels[cat] || cat.toUpperCase();
                const airportLine = log.airport && log.airport !== 'N/A'
                    ? `<span class="al-meta-item"><i class="fas fa-plane"></i>${log.airport}</span>` : '';
                return `
                <div class="al-entry" style="animation-delay:${i * 0.04}s">
                    <div class="al-entry-icon ${cat}"><i class="fas ${icon}"></i></div>
                    <div class="al-entry-body">
                        <div class="al-entry-top">
                            <span class="al-badge ${cat}">${label}</span>
                            <span style="font-size:13px;font-weight:600;color:#1e293b;">${log.action || ''}</span>
                        </div>
                        <div class="al-entry-detail">${log.details || ''}</div>
                        <div class="al-entry-meta">
                            <span class="al-meta-item"><i class="fas fa-user"></i>${log.user || ''}</span>
                            ${airportLine}
                            <span class="al-meta-item"><i class="fas fa-clock"></i>${log.timestamp || ''}</span>
                        </div>
                    </div>
                </div>`;
            }).join('');
        }

        function updateAlStats() {
            const counts = { added:0, edited:0, deleted:0, export:0 };
            activityLogs.forEach(l => { const c = alGetCategory(l.action); if (counts[c] !== undefined) counts[c]++; });
            document.getElementById('alStatAdded').textContent   = counts.added;
            document.getElementById('alStatEdited').textContent  = counts.edited;
            document.getElementById('alStatDeleted').textContent = counts.deleted;
            document.getElementById('alStatExport').textContent  = counts.export;
        }

        function renderActivityLogs() { updateAlStats(); renderAlTimeline(); }

        // Alias kept so existing callers of updateActivityLog() keep working
        function updateActivityLog() { renderActivityLogs(); }

        // Reset filters/search, wire toolbar controls, then render
        function setupActivityLogControls() {
            alActiveFilter = 'all';
            alSearchQuery  = '';

            document.querySelectorAll('.al-filter-tab').forEach(b => {
                b.className = 'al-filter-tab';
                if (b.dataset.filter === 'all') b.classList.add('f-all');
            });

            const si = document.getElementById('alSearchInput');
            if (si) { si.value = ''; si.oninput = () => { alSearchQuery = si.value; renderAlTimeline(); }; }

            document.querySelectorAll('.al-filter-tab').forEach(btn => {
                btn.onclick = () => {
                    alActiveFilter = btn.dataset.filter;
                    document.querySelectorAll('.al-filter-tab').forEach(b => b.className = 'al-filter-tab');
                    const cls = alActiveFilter === 'all'     ? 'f-all'
                              : alActiveFilter === 'added'    ? 'f-added'
                              : alActiveFilter === 'edited'   ? 'f-edited'
                              : alActiveFilter === 'deleted'  ? 'f-deleted' : 'f-export';
                    btn.classList.add(cls);
                    renderAlTimeline();
                };
            });

            const expBtn = document.getElementById('alExportBtn');
            if (expBtn) expBtn.onclick = () => {
                let csv = 'Timestamp,Action,Airport,Details,User\n';
                activityLogs.forEach(l => {
                    csv += `"${l.timestamp || ''}","${l.action || ''}","${l.airport || ''}","${l.details || ''}","${l.user || ''}"\n`;
                });
                const a = document.createElement('a');
                a.href = 'data:text/csv;charset=utf-8,' + encodeURI(csv);
                a.download = `ActivityLog_${new Date().toISOString().slice(0,10)}.csv`;
                a.click();
            };

            renderActivityLogs();
        }

        // Export to Excel Function
        function exportToExcel() {
            try {
                // Prepare data for export
                const exportData = filteredData.map(airport => ({
                    'Airport Name': airport.name,
                    'IATA Code': airport.iataCode,
                    'City': airport.city,
                    'Country': airport.country,
                    'Status': airport.status,
                    'Latitude': airport.latitude,
                    'Longitude': airport.longitude,
                    'Altitude': airport.altitude,
                    'Runway Length': airport.runwayLength,
                    'Terminal Area': airport.terminalArea
                }));
                
                // Create worksheet
                const worksheet = XLSX.utils.json_to_sheet(exportData);
                
                // Create workbook
                const workbook = XLSX.utils.book_new();
                XLSX.utils.book_append_sheet(workbook, worksheet, 'Airport List');
                
                // Generate filename with timestamp
                const timestamp = new Date().toISOString().slice(0, 19).replace(/[:]/g, '-');
                const filename = `Airport_List_${timestamp}.xlsx`;
                
                // Export to file
                XLSX.writeFile(workbook, filename);
                
                showNotification('Data exported successfully!', 'success');
                
                // Add to activity logs
                const timestampLog = new Date().toISOString().replace('T', ' ').substring(0, 19);
                activityLogs.unshift({
                    timestamp: timestampLog,
                    user: "Admin User",
                    action: "Exported airport data",
                    airport: "All airports",
                    details: "Exported data to Excel file"
                });
                
            } catch (error) {
                console.error('Export error:', error);
                showNotification('Error exporting data. Please try again.', 'error');
            }
        }

        // Show Notification Function
        function showNotification(message, type) {
            // Create notification element
            const notification = document.createElement('div');
            notification.className = `notification ${type}`;
            notification.style.cssText = `
                position: fixed;
                top: 100px;
                right: 20px;
                padding: 15px 20px;
                background-color: ${type === 'success' ? '#10b981' : type === 'error' ? '#ef4444' : '#3b82f6'};
                color: white;
                border-radius: 6px;
                box-shadow: 0 4px 12px rgba(0,0,0,0.15);
                z-index: 1200;
                animation: slideIn 0.3s ease;
                font-weight: 500;
                max-width: 300px;
            `;
            
            notification.innerHTML = `
                <div style="display: flex; align-items: center; gap: 10px;">
                    <i class="fas ${type === 'success' ? 'fa-check-circle' : type === 'error' ? 'fa-exclamation-circle' : 'fa-info-circle'}"></i>
                    <span>${message}</span>
                </div>
            `;
            
            document.body.appendChild(notification);
            
            // Add CSS animation
            const style = document.createElement('style');
            style.textContent = `
                @keyframes slideIn {
                    from {
                        transform: translateX(100%);
                        opacity: 0;
                    }
                    to {
                        transform: translateX(0);
                        opacity: 1;
                    }
                }
                @keyframes slideOut {
                    from {
                        transform: translateX(0);
                        opacity: 1;
                    }
                    to {
                        transform: translateX(100%);
                        opacity: 0;
                    }
                }
            `;
            document.head.appendChild(style);
            
            // Remove notification after 3 seconds
            setTimeout(() => {
                notification.style.animation = 'slideOut 0.3s ease';
                setTimeout(() => {
                    if (notification.parentNode) {
                        notification.parentNode.removeChild(notification);
                    }
                    if (style.parentNode) {
                        style.parentNode.removeChild(style);
                    }
                }, 300);
            }, 3000);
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
