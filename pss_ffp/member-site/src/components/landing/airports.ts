/** US-Bangla network for the home page booking box (city, IATA code). */
export const AIRPORTS: [string, string][] = [
  ["Dhaka", "DAC"], ["Chattogram", "CGP"], ["Cox's Bazar", "CXB"], ["Sylhet", "ZYL"], ["Jashore", "JSR"], ["Saidpur", "SPD"],
  ["Barishal", "BZL"], ["Rajshahi", "RJH"], ["Kolkata", "CCU"], ["Chennai", "MAA"], ["Kathmandu", "KTM"], ["Malé", "MLE"],
  ["Dubai", "DXB"], ["Sharjah", "SHJ"], ["Abu Dhabi", "AUH"], ["Muscat", "MCT"], ["Doha", "DOH"], ["Jeddah", "JED"],
  ["Riyadh", "RUH"], ["Dammam", "DMM"], ["Singapore", "SIN"], ["Kuala Lumpur", "KUL"], ["Bangkok", "BKK"], ["Guangzhou", "CAN"],
];
export const label = ([city, code]: [string, string]) => `${city} (${code})`;

/** Country and airport name for the airport list in the search steps. */
export const AIRPORT_INFO: Record<string, [string, string]> = {
  DAC: ["Bangladesh", "Hazrat Shahjalal International Airport"], CGP: ["Bangladesh", "Shah Amanat International Airport"],
  CXB: ["Bangladesh", "Cox's Bazar Airport"], ZYL: ["Bangladesh", "Osmani International Airport"], JSR: ["Bangladesh", "Jashore Airport"],
  SPD: ["Bangladesh", "Saidpur Airport"], BZL: ["Bangladesh", "Barishal Airport"], RJH: ["Bangladesh", "Shah Makhdum Airport"],
  CCU: ["India", "Netaji Subhas Chandra Bose International Airport"], MAA: ["India", "Chennai International Airport"],
  KTM: ["Nepal", "Tribhuvan International Airport"], MLE: ["Maldives", "Velana International Airport"],
  DXB: ["United Arab Emirates", "Dubai International Airport"], SHJ: ["United Arab Emirates", "Sharjah International Airport"],
  AUH: ["United Arab Emirates", "Zayed International Airport"], MCT: ["Oman", "Muscat International Airport"],
  DOH: ["Qatar", "Hamad International Airport"], JED: ["Saudi Arabia", "King Abdulaziz International Airport"],
  RUH: ["Saudi Arabia", "King Khalid International Airport"], DMM: ["Saudi Arabia", "King Fahd International Airport"],
  SIN: ["Singapore", "Changi Airport"], KUL: ["Malaysia", "Kuala Lumpur International Airport"],
  BKK: ["Thailand", "Suvarnabhumi Airport"], CAN: ["China", "Guangzhou Baiyun International Airport"],
};
