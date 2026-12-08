// Extracted from RBDs Setup/RBDs_setup.html. Names have the redundant "X - " prefix and typos
// removed. The prototype kept one global time-limit table; here every RBD starts with a copy.
import type { Rbd, TimeLimitRule, SalesChannelKey } from '@/api/types'

export const DEFAULT_TIME_LIMITS: Record<SalesChannelKey, TimeLimitRule[]> = {
  "backOffice": [
    {
      "fromMinutes": 1440000,
      "toMinutes": 432000,
      "afterBookingMinutes": 43200,
      "beforeFlightMinutes": 43200
    },
    {
      "fromMinutes": 432000,
      "toMinutes": 43200,
      "afterBookingMinutes": 43200,
      "beforeFlightMinutes": 43200
    },
    {
      "fromMinutes": 43200,
      "toMinutes": 4320,
      "afterBookingMinutes": 43200,
      "beforeFlightMinutes": 43200
    },
    {
      "fromMinutes": 4320,
      "toMinutes": 0,
      "afterBookingMinutes": 15,
      "beforeFlightMinutes": 0
    }
  ],
  "frontOffice": [
    {
      "fromMinutes": 720000,
      "toMinutes": 144000,
      "afterBookingMinutes": 21600,
      "beforeFlightMinutes": 21600
    },
    {
      "fromMinutes": 144000,
      "toMinutes": 14400,
      "afterBookingMinutes": 14400,
      "beforeFlightMinutes": 14400
    },
    {
      "fromMinutes": 14400,
      "toMinutes": 1440,
      "afterBookingMinutes": 120,
      "beforeFlightMinutes": 120
    }
  ],
  "extranetAgency": [
    {
      "fromMinutes": 1152000,
      "toMinutes": 288000,
      "afterBookingMinutes": 64800,
      "beforeFlightMinutes": 64800
    },
    {
      "fromMinutes": 288000,
      "toMinutes": 72000,
      "afterBookingMinutes": 43200,
      "beforeFlightMinutes": 43200
    },
    {
      "fromMinutes": 72000,
      "toMinutes": 14400,
      "afterBookingMinutes": 28800,
      "beforeFlightMinutes": 28800
    },
    {
      "fromMinutes": 14400,
      "toMinutes": 2880,
      "afterBookingMinutes": 7200,
      "beforeFlightMinutes": 7200
    },
    {
      "fromMinutes": 2880,
      "toMinutes": 0,
      "afterBookingMinutes": 30,
      "beforeFlightMinutes": 0
    }
  ],
  "gds": [
    {
      "fromMinutes": 864000,
      "toMinutes": 216000,
      "afterBookingMinutes": 28800,
      "beforeFlightMinutes": 28800
    },
    {
      "fromMinutes": 216000,
      "toMinutes": 43200,
      "afterBookingMinutes": 21600,
      "beforeFlightMinutes": 21600
    },
    {
      "fromMinutes": 43200,
      "toMinutes": 1440,
      "afterBookingMinutes": 1440,
      "beforeFlightMinutes": 1440
    }
  ]
}

export const RBD_SEED: Omit<Rbd, 'id' | 'timeLimits' | 'createdAt' | 'updatedAt' | 'updatedBy'>[] = [
  {
    "code": "A",
    "name": "Premium Economy",
    "level": 8,
    "broadcastToGds": true,
    "status": "active",
    "ffpClass": "NO_FFP",
    "maxAvailability": null,
    "combinability": "FULLY_COMBINABLE"
  },
  {
    "code": "B",
    "name": "Economy Flex",
    "level": 10,
    "broadcastToGds": false,
    "status": "active",
    "ffpClass": "NO_FFP",
    "maxAvailability": null,
    "combinability": "PARTIALLY_COMBINABLE"
  },
  {
    "code": "C",
    "name": "Business Saver",
    "level": 3,
    "broadcastToGds": false,
    "status": "inactive",
    "ffpClass": "FFP_ONLY",
    "maxAvailability": null,
    "combinability": "NOT_COMBINABLE"
  },
  {
    "code": "D",
    "name": "Business Saver",
    "level": 4,
    "broadcastToGds": true,
    "status": "active",
    "ffpClass": "NO_FFP",
    "maxAvailability": null,
    "combinability": "FULLY_COMBINABLE"
  },
  {
    "code": "E",
    "name": "Economy Light",
    "level": 22,
    "broadcastToGds": false,
    "status": "active",
    "ffpClass": "NO_FFP",
    "maxAvailability": null,
    "combinability": "PARTIALLY_COMBINABLE"
  },
  {
    "code": "F",
    "name": "First Class",
    "level": 1,
    "broadcastToGds": false,
    "status": "inactive",
    "ffpClass": "FFP_ONLY",
    "maxAvailability": null,
    "combinability": "NOT_COMBINABLE"
  },
  {
    "code": "G",
    "name": "Economy Light",
    "level": 24,
    "broadcastToGds": true,
    "status": "active",
    "ffpClass": "NO_FFP",
    "maxAvailability": null,
    "combinability": "FULLY_COMBINABLE"
  },
  {
    "code": "H",
    "name": "Economy Value",
    "level": 11,
    "broadcastToGds": true,
    "status": "active",
    "ffpClass": "NO_FFP",
    "maxAvailability": null,
    "combinability": "PARTIALLY_COMBINABLE"
  },
  {
    "code": "I",
    "name": "Economy Light",
    "level": 20,
    "broadcastToGds": false,
    "status": "inactive",
    "ffpClass": "FFP_ONLY",
    "maxAvailability": null,
    "combinability": "NOT_COMBINABLE"
  },
  {
    "code": "J",
    "name": "Business Flex",
    "level": 2,
    "broadcastToGds": false,
    "status": "active",
    "ffpClass": "NO_FFP",
    "maxAvailability": null,
    "combinability": "FULLY_COMBINABLE"
  },
  {
    "code": "K",
    "name": "Economy Light",
    "level": 21,
    "broadcastToGds": true,
    "status": "active",
    "ffpClass": "NO_FFP",
    "maxAvailability": null,
    "combinability": "PARTIALLY_COMBINABLE"
  },
  {
    "code": "L",
    "name": "Economy ID Class",
    "level": 25,
    "broadcastToGds": true,
    "status": "active",
    "ffpClass": "NO_FFP",
    "maxAvailability": null,
    "combinability": "FULLY_COMBINABLE"
  },
  {
    "code": "M",
    "name": "Economy Value",
    "level": 12,
    "broadcastToGds": false,
    "status": "active",
    "ffpClass": "FFP_ONLY",
    "maxAvailability": null,
    "combinability": "NOT_COMBINABLE"
  },
  {
    "code": "N",
    "name": "Economy Saver",
    "level": 15,
    "broadcastToGds": true,
    "status": "active",
    "ffpClass": "NO_FFP",
    "maxAvailability": null,
    "combinability": "PARTIALLY_COMBINABLE"
  },
  {
    "code": "O",
    "name": "Economy Saver",
    "level": 19,
    "broadcastToGds": true,
    "status": "active",
    "ffpClass": "NO_FFP",
    "maxAvailability": null,
    "combinability": "FULLY_COMBINABLE"
  },
  {
    "code": "P",
    "name": "Business FFP Class",
    "level": 6,
    "broadcastToGds": true,
    "status": "active",
    "ffpClass": "FFP_ONLY",
    "maxAvailability": null,
    "combinability": "NOT_COMBINABLE"
  },
  {
    "code": "Q",
    "name": "Economy FFP Class",
    "level": 26,
    "broadcastToGds": false,
    "status": "active",
    "ffpClass": "FFP_ONLY",
    "maxAvailability": null,
    "combinability": "FULLY_COMBINABLE"
  },
  {
    "code": "R",
    "name": "Economy Value",
    "level": 13,
    "broadcastToGds": true,
    "status": "active",
    "ffpClass": "NO_FFP",
    "maxAvailability": null,
    "combinability": "PARTIALLY_COMBINABLE"
  },
  {
    "code": "S",
    "name": "Economy Light",
    "level": 23,
    "broadcastToGds": false,
    "status": "inactive",
    "ffpClass": "FFP_ONLY",
    "maxAvailability": null,
    "combinability": "NOT_COMBINABLE"
  },
  {
    "code": "T",
    "name": "Economy Saver",
    "level": 18,
    "broadcastToGds": true,
    "status": "active",
    "ffpClass": "NO_FFP",
    "maxAvailability": null,
    "combinability": "FULLY_COMBINABLE"
  },
  {
    "code": "U",
    "name": "Economy Value",
    "level": 14,
    "broadcastToGds": false,
    "status": "inactive",
    "ffpClass": "FFP_ONLY",
    "maxAvailability": null,
    "combinability": "NOT_COMBINABLE"
  },
  {
    "code": "V",
    "name": "Economy Saver",
    "level": 16,
    "broadcastToGds": false,
    "status": "active",
    "ffpClass": "NO_FFP",
    "maxAvailability": null,
    "combinability": "PARTIALLY_COMBINABLE"
  },
  {
    "code": "W",
    "name": "Premium Economy",
    "level": 7,
    "broadcastToGds": true,
    "status": "active",
    "ffpClass": "NO_FFP",
    "maxAvailability": null,
    "combinability": "FULLY_COMBINABLE"
  },
  {
    "code": "X",
    "name": "Economy Saver",
    "level": 17,
    "broadcastToGds": true,
    "status": "active",
    "ffpClass": "NO_FFP",
    "maxAvailability": null,
    "combinability": "PARTIALLY_COMBINABLE"
  },
  {
    "code": "Y",
    "name": "Economy Flex",
    "level": 9,
    "broadcastToGds": false,
    "status": "inactive",
    "ffpClass": "FFP_ONLY",
    "maxAvailability": null,
    "combinability": "NOT_COMBINABLE"
  },
  {
    "code": "Z",
    "name": "Business Saver",
    "level": 5,
    "broadcastToGds": true,
    "status": "active",
    "ffpClass": "NO_FFP",
    "maxAvailability": null,
    "combinability": "FULLY_COMBINABLE"
  }
]
