// From Flight Schedules/Flight_schedules.html (13 authored + 17 generated rows). Dates moved one
// year forward (the originals had mostly expired), an invalid generated month (13) clamped, and
// registrations mapped onto Aircraft Configuration tails of the same type.
export const SCHEDULE_SEED = [
 {
  "flightNumber": "BS101",
  "aircraftRegistration": "S2-AGE",
  "startDate": "2026-10-28",
  "endDate": "2026-12-30",
  "operatingDays": [
   1,
   3,
   5,
   7
  ],
  "legs": [
   {
    "origin": "DAC",
    "destination": "CXB",
    "departureTime": "07:00",
    "arrivalTime": "07:55",
    "arrivalDayOffset": 0,
    "departureTerminal": "",
    "arrivalTerminal": ""
   }
  ],
  "status": "active",
  "salesOpen": true,
  "webCheckin": true,
  "published": true
 },
 {
  "flightNumber": "BS102",
  "aircraftRegistration": "S2-AGF",
  "startDate": "2026-10-30",
  "endDate": "2026-11-20",
  "operatingDays": [
   2,
   4,
   6
  ],
  "legs": [
   {
    "origin": "DAC",
    "destination": "CGP",
    "departureTime": "08:00",
    "arrivalTime": "08:45",
    "arrivalDayOffset": 0,
    "departureTerminal": "",
    "arrivalTerminal": ""
   }
  ],
  "status": "inactive",
  "salesOpen": false,
  "webCheckin": false,
  "published": false
 },
 {
  "flightNumber": "BS103",
  "aircraftRegistration": "S2-AGE",
  "startDate": "2026-10-25",
  "endDate": "2027-01-02",
  "operatingDays": [
   1,
   3,
   4
  ],
  "legs": [
   {
    "origin": "CXB",
    "destination": "DAC",
    "departureTime": "09:00",
    "arrivalTime": "09:55",
    "arrivalDayOffset": 0,
    "departureTerminal": "",
    "arrivalTerminal": ""
   }
  ],
  "status": "inactive",
  "salesOpen": false,
  "webCheckin": false,
  "published": true
 },
 {
  "flightNumber": "BS104",
  "aircraftRegistration": "S2-AGE",
  "startDate": "2026-12-01",
  "endDate": "2027-02-03",
  "operatingDays": [
   5,
   6,
   7
  ],
  "legs": [
   {
    "origin": "DAC",
    "destination": "ZYL",
    "departureTime": "10:00",
    "arrivalTime": "10:50",
    "arrivalDayOffset": 0,
    "departureTerminal": "",
    "arrivalTerminal": ""
   }
  ],
  "status": "active",
  "salesOpen": true,
  "webCheckin": true,
  "published": false
 },
 {
  "flightNumber": "BS105",
  "aircraftRegistration": "S2-AGE",
  "startDate": "2026-12-10",
  "endDate": "2027-02-06",
  "operatingDays": [
   1,
   2,
   3,
   4,
   5
  ],
  "legs": [
   {
    "origin": "ZYL",
    "destination": "DAC",
    "departureTime": "11:30",
    "arrivalTime": "12:20",
    "arrivalDayOffset": 0,
    "departureTerminal": "",
    "arrivalTerminal": ""
   }
  ],
  "status": "inactive",
  "salesOpen": false,
  "webCheckin": true,
  "published": true
 },
 {
  "flightNumber": "BS106",
  "aircraftRegistration": "S2-AGH",
  "startDate": "2026-12-16",
  "endDate": "2027-02-12",
  "operatingDays": [
   2,
   4,
   6
  ],
  "legs": [
   {
    "origin": "DAC",
    "destination": "CGP",
    "departureTime": "13:00",
    "arrivalTime": "13:45",
    "arrivalDayOffset": 0,
    "departureTerminal": "",
    "arrivalTerminal": ""
   }
  ],
  "status": "inactive",
  "salesOpen": false,
  "webCheckin": false,
  "published": false
 },
 {
  "flightNumber": "BS107",
  "aircraftRegistration": "S2-AGH",
  "startDate": "2026-12-16",
  "endDate": "2027-02-12",
  "operatingDays": [
   1,
   3,
   5,
   7
  ],
  "legs": [
   {
    "origin": "DAC",
    "destination": "JSR",
    "departureTime": "14:00",
    "arrivalTime": "14:40",
    "arrivalDayOffset": 0,
    "departureTerminal": "",
    "arrivalTerminal": ""
   }
  ],
  "status": "inactive",
  "salesOpen": false,
  "webCheckin": false,
  "published": true
 },
 {
  "flightNumber": "BS108",
  "aircraftRegistration": "S2-AGF",
  "startDate": "2027-01-01",
  "endDate": "2027-03-31",
  "operatingDays": [
   1,
   2,
   4,
   5,
   6,
   7
  ],
  "legs": [
   {
    "origin": "CXB",
    "destination": "DAC",
    "departureTime": "15:30",
    "arrivalTime": "16:25",
    "arrivalDayOffset": 0,
    "departureTerminal": "",
    "arrivalTerminal": ""
   }
  ],
  "status": "active",
  "salesOpen": true,
  "webCheckin": true,
  "published": false
 },
 {
  "flightNumber": "BS109",
  "aircraftRegistration": "S2-AGE",
  "startDate": "2027-01-15",
  "endDate": "2027-04-15",
  "operatingDays": [
   1,
   3,
   5
  ],
  "legs": [
   {
    "origin": "DAC",
    "destination": "BZL",
    "departureTime": "16:00",
    "arrivalTime": "16:45",
    "arrivalDayOffset": 0,
    "departureTerminal": "",
    "arrivalTerminal": ""
   }
  ],
  "status": "active",
  "salesOpen": true,
  "webCheckin": true,
  "published": true
 },
 {
  "flightNumber": "BS110",
  "aircraftRegistration": "S2-AGE",
  "startDate": "2027-01-15",
  "endDate": "2027-04-15",
  "operatingDays": [
   2,
   4,
   6
  ],
  "legs": [
   {
    "origin": "BZL",
    "destination": "DAC",
    "departureTime": "17:15",
    "arrivalTime": "18:00",
    "arrivalDayOffset": 0,
    "departureTerminal": "",
    "arrivalTerminal": ""
   }
  ],
  "status": "active",
  "salesOpen": true,
  "webCheckin": true,
  "published": false
 },
 {
  "flightNumber": "BS111",
  "aircraftRegistration": "S2-AGR",
  "startDate": "2027-02-01",
  "endDate": "2027-04-30",
  "operatingDays": [
   1,
   2,
   3,
   4,
   5
  ],
  "legs": [
   {
    "origin": "DAC",
    "destination": "RJH",
    "departureTime": "18:30",
    "arrivalTime": "19:10",
    "arrivalDayOffset": 0,
    "departureTerminal": "",
    "arrivalTerminal": ""
   }
  ],
  "status": "active",
  "salesOpen": true,
  "webCheckin": true,
  "published": true
 },
 {
  "flightNumber": "BS112",
  "aircraftRegistration": "S2-AGR",
  "startDate": "2027-02-01",
  "endDate": "2027-04-30",
  "operatingDays": [
   1,
   2,
   3,
   4,
   5
  ],
  "legs": [
   {
    "origin": "RJH",
    "destination": "DAC",
    "departureTime": "19:40",
    "arrivalTime": "20:20",
    "arrivalDayOffset": 0,
    "departureTerminal": "",
    "arrivalTerminal": ""
   }
  ],
  "status": "active",
  "salesOpen": true,
  "webCheckin": true,
  "published": false
 },
 {
  "flightNumber": "BS113",
  "aircraftRegistration": "S2-AGE",
  "startDate": "2027-03-01",
  "endDate": "2027-05-30",
  "operatingDays": [
   3,
   5,
   7
  ],
  "legs": [
   {
    "origin": "DAC",
    "destination": "SPD",
    "departureTime": "21:00",
    "arrivalTime": "21:50",
    "arrivalDayOffset": 0,
    "departureTerminal": "",
    "arrivalTerminal": ""
   }
  ],
  "status": "active",
  "salesOpen": true,
  "webCheckin": true,
  "published": true
 },
 {
  "flightNumber": "BS114",
  "aircraftRegistration": "S2-AGE",
  "startDate": "2026-01-15",
  "endDate": "2027-02-20",
  "operatingDays": [
   1,
   3,
   5
  ],
  "legs": [
   {
    "origin": "DAC",
    "destination": "CXB",
    "departureTime": "06:00",
    "arrivalTime": "06:55",
    "arrivalDayOffset": 0,
    "departureTerminal": "",
    "arrivalTerminal": ""
   }
  ],
  "status": "inactive",
  "salesOpen": false,
  "webCheckin": false,
  "published": true
 },
 {
  "flightNumber": "BS115",
  "aircraftRegistration": "S2-AGF",
  "startDate": "2026-02-16",
  "endDate": "2027-03-21",
  "operatingDays": [
   2,
   4,
   6
  ],
  "legs": [
   {
    "origin": "CGP",
    "destination": "DAC",
    "departureTime": "07:30",
    "arrivalTime": "08:15",
    "arrivalDayOffset": 0,
    "departureTerminal": "",
    "arrivalTerminal": ""
   }
  ],
  "status": "active",
  "salesOpen": true,
  "webCheckin": true,
  "published": false
 },
 {
  "flightNumber": "BS116",
  "aircraftRegistration": "S2-AGE",
  "startDate": "2026-03-17",
  "endDate": "2027-04-22",
  "operatingDays": [
   1,
   2,
   3,
   4,
   5
  ],
  "legs": [
   {
    "origin": "DAC",
    "destination": "JSR",
    "departureTime": "08:45",
    "arrivalTime": "09:30",
    "arrivalDayOffset": 0,
    "departureTerminal": "",
    "arrivalTerminal": ""
   }
  ],
  "status": "active",
  "salesOpen": true,
  "webCheckin": true,
  "published": true
 },
 {
  "flightNumber": "BS117",
  "aircraftRegistration": "S2-AGH",
  "startDate": "2026-04-18",
  "endDate": "2027-05-23",
  "operatingDays": [
   6,
   7
  ],
  "legs": [
   {
    "origin": "JSR",
    "destination": "DAC",
    "departureTime": "10:15",
    "arrivalTime": "11:00",
    "arrivalDayOffset": 0,
    "departureTerminal": "",
    "arrivalTerminal": ""
   }
  ],
  "status": "inactive",
  "salesOpen": true,
  "webCheckin": true,
  "published": false
 },
 {
  "flightNumber": "BS118",
  "aircraftRegistration": "S2-AGE",
  "startDate": "2026-05-19",
  "endDate": "2027-06-24",
  "operatingDays": [
   1,
   3,
   5,
   7
  ],
  "legs": [
   {
    "origin": "DAC",
    "destination": "ZYL",
    "departureTime": "11:45",
    "arrivalTime": "12:30",
    "arrivalDayOffset": 0,
    "departureTerminal": "",
    "arrivalTerminal": ""
   }
  ],
  "status": "active",
  "salesOpen": false,
  "webCheckin": true,
  "published": true
 },
 {
  "flightNumber": "BS119",
  "aircraftRegistration": "S2-AGE",
  "startDate": "2026-06-20",
  "endDate": "2027-07-25",
  "operatingDays": [
   2,
   4
  ],
  "legs": [
   {
    "origin": "ZYL",
    "destination": "DAC",
    "departureTime": "13:15",
    "arrivalTime": "14:00",
    "arrivalDayOffset": 0,
    "departureTerminal": "",
    "arrivalTerminal": ""
   }
  ],
  "status": "active",
  "salesOpen": true,
  "webCheckin": false,
  "published": false
 },
 {
  "flightNumber": "BS120",
  "aircraftRegistration": "S2-AGR",
  "startDate": "2026-07-21",
  "endDate": "2027-08-26",
  "operatingDays": [
   1,
   2,
   3,
   4,
   5,
   6
  ],
  "legs": [
   {
    "origin": "CXB",
    "destination": "CGP",
    "departureTime": "14:45",
    "arrivalTime": "15:30",
    "arrivalDayOffset": 0,
    "departureTerminal": "",
    "arrivalTerminal": ""
   }
  ],
  "status": "inactive",
  "salesOpen": true,
  "webCheckin": true,
  "published": true
 },
 {
  "flightNumber": "BS121",
  "aircraftRegistration": "S2-AGT",
  "startDate": "2026-08-22",
  "endDate": "2027-09-27",
  "operatingDays": [
   1,
   2,
   7
  ],
  "legs": [
   {
    "origin": "CGP",
    "destination": "CXB",
    "departureTime": "16:15",
    "arrivalTime": "17:00",
    "arrivalDayOffset": 0,
    "departureTerminal": "",
    "arrivalTerminal": ""
   }
  ],
  "status": "active",
  "salesOpen": true,
  "webCheckin": true,
  "published": false
 },
 {
  "flightNumber": "BS122",
  "aircraftRegistration": "S2-AGE",
  "startDate": "2026-09-23",
  "endDate": "2027-10-28",
  "operatingDays": [
   1,
   3,
   5
  ],
  "legs": [
   {
    "origin": "DAC",
    "destination": "RJH",
    "departureTime": "17:45",
    "arrivalTime": "18:30",
    "arrivalDayOffset": 0,
    "departureTerminal": "",
    "arrivalTerminal": ""
   }
  ],
  "status": "active",
  "salesOpen": false,
  "webCheckin": true,
  "published": true
 },
 {
  "flightNumber": "BS123",
  "aircraftRegistration": "S2-AGF",
  "startDate": "2026-10-24",
  "endDate": "2027-11-29",
  "operatingDays": [
   2,
   4,
   6
  ],
  "legs": [
   {
    "origin": "RJH",
    "destination": "DAC",
    "departureTime": "19:15",
    "arrivalTime": "20:00",
    "arrivalDayOffset": 0,
    "departureTerminal": "",
    "arrivalTerminal": ""
   }
  ],
  "status": "inactive",
  "salesOpen": true,
  "webCheckin": true,
  "published": false
 },
 {
  "flightNumber": "BS124",
  "aircraftRegistration": "S2-AGE",
  "startDate": "2026-11-25",
  "endDate": "2027-12-30",
  "operatingDays": [
   1,
   2,
   3,
   4,
   5
  ],
  "legs": [
   {
    "origin": "DAC",
    "destination": "BZL",
    "departureTime": "20:45",
    "arrivalTime": "21:30",
    "arrivalDayOffset": 0,
    "departureTerminal": "",
    "arrivalTerminal": ""
   }
  ],
  "status": "active",
  "salesOpen": true,
  "webCheckin": false,
  "published": true
 },
 {
  "flightNumber": "BS125",
  "aircraftRegistration": "S2-AGH",
  "startDate": "2026-12-26",
  "endDate": "2027-12-31",
  "operatingDays": [
   6,
   7
  ],
  "legs": [
   {
    "origin": "BZL",
    "destination": "DAC",
    "departureTime": "22:15",
    "arrivalTime": "23:00",
    "arrivalDayOffset": 0,
    "departureTerminal": "",
    "arrivalTerminal": ""
   }
  ],
  "status": "active",
  "salesOpen": true,
  "webCheckin": true,
  "published": false
 },
 {
  "flightNumber": "BS126",
  "aircraftRegistration": "S2-AGE",
  "startDate": "2026-01-27",
  "endDate": "2027-02-28",
  "operatingDays": [
   1,
   3,
   5,
   7
  ],
  "legs": [
   {
    "origin": "DAC",
    "destination": "SPD",
    "departureTime": "05:30",
    "arrivalTime": "06:15",
    "arrivalDayOffset": 0,
    "departureTerminal": "",
    "arrivalTerminal": ""
   }
  ],
  "status": "inactive",
  "salesOpen": false,
  "webCheckin": true,
  "published": true
 },
 {
  "flightNumber": "BS127",
  "aircraftRegistration": "S2-AGE",
  "startDate": "2026-02-28",
  "endDate": "2027-03-31",
  "operatingDays": [
   2,
   4
  ],
  "legs": [
   {
    "origin": "SPD",
    "destination": "DAC",
    "departureTime": "09:30",
    "arrivalTime": "10:15",
    "arrivalDayOffset": 0,
    "departureTerminal": "",
    "arrivalTerminal": ""
   }
  ],
  "status": "active",
  "salesOpen": true,
  "webCheckin": true,
  "published": false
 },
 {
  "flightNumber": "BS128",
  "aircraftRegistration": "S2-AGR",
  "startDate": "2026-03-29",
  "endDate": "2027-04-30",
  "operatingDays": [
   1,
   2,
   3,
   4,
   5,
   6
  ],
  "legs": [
   {
    "origin": "CGP",
    "destination": "JSR",
    "departureTime": "12:30",
    "arrivalTime": "13:15",
    "arrivalDayOffset": 0,
    "departureTerminal": "",
    "arrivalTerminal": ""
   }
  ],
  "status": "active",
  "salesOpen": true,
  "webCheckin": true,
  "published": true
 },
 {
  "flightNumber": "BS129",
  "aircraftRegistration": "S2-AGT",
  "startDate": "2026-04-15",
  "endDate": "2027-05-31",
  "operatingDays": [
   1,
   2,
   7
  ],
  "legs": [
   {
    "origin": "JSR",
    "destination": "CGP",
    "departureTime": "15:30",
    "arrivalTime": "16:15",
    "arrivalDayOffset": 0,
    "departureTerminal": "",
    "arrivalTerminal": ""
   }
  ],
  "status": "inactive",
  "salesOpen": true,
  "webCheckin": false,
  "published": false
 },
 {
  "flightNumber": "BS130",
  "aircraftRegistration": "S2-AGE",
  "startDate": "2026-05-16",
  "endDate": "2027-06-30",
  "operatingDays": [
   1,
   3,
   5
  ],
  "legs": [
   {
    "origin": "DAC",
    "destination": "CXB",
    "departureTime": "18:30",
    "arrivalTime": "19:15",
    "arrivalDayOffset": 0,
    "departureTerminal": "",
    "arrivalTerminal": ""
   }
  ],
  "status": "active",
  "salesOpen": false,
  "webCheckin": true,
  "published": true
 },
 // Added: international and multi-stop schedules; the prototype only had domestic single-leg ones.
 {"flightNumber":"BS341","aircraftRegistration":"S2-AGJ","startDate":"2026-09-01","endDate":"2027-03-31","operatingDays":[1,2,3,4,5,6,7],"legs":[{"origin":"DAC","destination":"DOH","departureTime":"22:40","arrivalTime":"01:40","arrivalDayOffset":1,"departureTerminal":"T1","arrivalTerminal":"T1"}],"status":"active","salesOpen":true,"webCheckin":true,"published":true},
 {"flightNumber":"BS342","aircraftRegistration":"S2-AGJ","startDate":"2026-09-02","endDate":"2027-04-01","operatingDays":[1,2,3,4,5,6,7],"legs":[{"origin":"DOH","destination":"DAC","departureTime":"03:10","arrivalTime":"10:40","arrivalDayOffset":0,"departureTerminal":"T1","arrivalTerminal":"T1"}],"status":"active","salesOpen":true,"webCheckin":true,"published":true},
 {"flightNumber":"BS321","aircraftRegistration":"S2-AGG","startDate":"2026-09-01","endDate":"2027-03-31","operatingDays":[2,4,6],"legs":[{"origin":"DAC","destination":"CGP","departureTime":"13:00","arrivalTime":"13:50","arrivalDayOffset":0,"departureTerminal":"T1","arrivalTerminal":""},{"origin":"CGP","destination":"AUH","departureTime":"14:40","arrivalTime":"18:10","arrivalDayOffset":0,"departureTerminal":"","arrivalTerminal":"T3"}],"status":"active","salesOpen":true,"webCheckin":true,"published":true},
 {"flightNumber":"BS315","aircraftRegistration":"S2-AGP","startDate":"2026-09-01","endDate":"2027-03-31","operatingDays":[1,3,5,7],"legs":[{"origin":"DAC","destination":"KUL","departureTime":"23:55","arrivalTime":"06:05","arrivalDayOffset":1,"departureTerminal":"T1","arrivalTerminal":"T1"}],"status":"active","salesOpen":true,"webCheckin":true,"published":true}
] as const
