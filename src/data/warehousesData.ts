export interface WarehouseItem {
  id: string;
  ownerId: string;
  name: string;
  cityState: string;
  distanceKm: number;
  totalCapacityMt: number;
  availableCapacityMt: number;
  pricePerQuintalMonth: number;
  rating: number;
  facilities: string[];
  description: string;
  status: "active" | "paused";
  mapX: number;
  mapY: number;
  isCatalog?: boolean;
}

export const SEEDED_WAREHOUSES: WarehouseItem[] = [
  {
    id: "wh-ludhiana-green",
    ownerId: "catalog-owner-1",
    name: "Satluj Grain & Cold Hub",
    cityState: "Ludhiana, Punjab",
    distanceKm: 6.4,
    totalCapacityMt: 2500,
    availableCapacityMt: 820,
    pricePerQuintalMonth: 18,
    rating: 4.8,
    facilities: ["Moisture Control", "24x7 Security", "Digital Weighbridge", "Loading Dock"],
    description:
      "WDRA-compliant dry grain and wheat storage facility near Khanna Mandi road with pest-monitored bays and direct tractor-trolley unloading.",
    status: "active",
    mapX: 28,
    mapY: 22,
    isCatalog: true,
  },
  {
    id: "wh-nashik-cold",
    ownerId: "catalog-owner-2",
    name: "Sahyadri Onion & Produce Cold Store",
    cityState: "Nashik, Maharashtra",
    distanceKm: 11.2,
    totalCapacityMt: 1800,
    availableCapacityMt: 540,
    pricePerQuintalMonth: 42,
    rating: 4.7,
    facilities: ["Cold Storage", "Ventilated Onion Racks", "24x7 Security", "Sorting Bay"],
    description:
      "Temperature-controlled chambers built for onions, grapes, and pulses with backup solar power and e-NWR receipt assistance.",
    status: "active",
    mapX: 34,
    mapY: 61,
    isCatalog: true,
  },
  {
    id: "wh-indore-malwa",
    ownerId: "catalog-owner-3",
    name: "Malwa Soy & Wheat Godown",
    cityState: "Indore, Madhya Pradesh",
    distanceKm: 8.9,
    totalCapacityMt: 3200,
    availableCapacityMt: 1240,
    pricePerQuintalMonth: 16,
    rating: 4.6,
    facilities: ["Dry Grain Storage", "Moisture Control", "Loading Dock", "Fire Safety"],
    description:
      "Clean, rodent-proof concrete bays ideal for soybean, chana, and Sharbati wheat, located 4 km from the Indore grain mandi.",
    status: "active",
    mapX: 49,
    mapY: 48,
    isCatalog: true,
  },
  {
    id: "wh-lucknow-avadh",
    ownerId: "catalog-owner-4",
    name: "Avadh Kisan Agro Storage",
    cityState: "Barabanki, Uttar Pradesh",
    distanceKm: 14.5,
    totalCapacityMt: 2000,
    availableCapacityMt: 670,
    pricePerQuintalMonth: 22,
    rating: 4.5,
    facilities: ["Cold Storage", "Dry Grain Storage", "Digital Weighbridge", "24x7 Security"],
    description:
      "Dual-purpose potato cold chambers and paddy storage godowns serving small farmers with flexible 1-month minimum bookings.",
    status: "active",
    mapX: 64,
    mapY: 36,
    isCatalog: true,
  },
  {
    id: "wh-bengaluru-kaveri",
    ownerId: "catalog-owner-5",
    name: "Kaveri Pulses & Spice Vault",
    cityState: "Tumakuru, Karnataka",
    distanceKm: 18.0,
    totalCapacityMt: 1500,
    availableCapacityMt: 430,
    pricePerQuintalMonth: 26,
    rating: 4.8,
    facilities: ["Moisture Control", "Sorting Bay", "Loading Dock", "Pest Monitoring"],
    description:
      "Humidity-regulated racks designed for ragi, tur dal, groundnut, and dry spices with clean bag-tagging for every farmer.",
    status: "active",
    mapX: 46,
    mapY: 79,
    isCatalog: true,
  },
  {
    id: "wh-jalandhar-doaba",
    ownerId: "catalog-owner-6",
    name: "Doaba Cold & Wheat Hub",
    cityState: "Jalandhar, Punjab",
    distanceKm: 12.1,
    totalCapacityMt: 2100,
    availableCapacityMt: 740,
    pricePerQuintalMonth: 20,
    rating: 4.7,
    facilities: ["Cold Storage", "Moisture Control", "Digital Weighbridge", "24x7 Security"],
    description:
      "Potato cold storage bays and WDRA-certified dry wheat blocks serving Jalandhar and Kapurthala farmers with zero unloading wait.",
    status: "active",
    mapX: 33,
    mapY: 19,
    isCatalog: true,
  },
  {
    id: "wh-patiala-malwa",
    ownerId: "catalog-owner-7",
    name: "Patiala Shahi Grain Godown",
    cityState: "Patiala, Punjab",
    distanceKm: 19.4,
    totalCapacityMt: 2900,
    availableCapacityMt: 1120,
    pricePerQuintalMonth: 17,
    rating: 4.6,
    facilities: ["Dry Grain Storage", "Loading Dock", "Pest Monitoring", "Fire Safety"],
    description:
      "High-roof moisture-sealed paddy and wheat godown near Rajpura highway with electronic receipt and farmer bagging support.",
    status: "active",
    mapX: 39,
    mapY: 25,
    isCatalog: true,
  },
  {
    id: "wh-nagpur-vidarbha",
    ownerId: "catalog-owner-8",
    name: "Vidarbha Agri & Cotton Vault",
    cityState: "Nagpur, Maharashtra",
    distanceKm: 15.3,
    totalCapacityMt: 2200,
    availableCapacityMt: 680,
    pricePerQuintalMonth: 21,
    rating: 4.6,
    facilities: ["Dry Grain Storage", "Fire Safety", "24x7 Security", "Digital Weighbridge"],
    description:
      "Ventilated storage chambers built for Vidarbha cotton bales, tur dal, oranges, and soybean near Kalamna Mandi.",
    status: "active",
    mapX: 55,
    mapY: 60,
    isCatalog: true,
  },
  {
    id: "wh-rajkot-saurashtra",
    ownerId: "demo-owner-1",
    name: "Saurashtra Cotton & Groundnut Hub",
    cityState: "Rajkot, Gujarat",
    distanceKm: 9.7,
    totalCapacityMt: 2800,
    availableCapacityMt: 960,
    pricePerQuintalMonth: 20,
    rating: 4.6,
    facilities: ["Dry Grain Storage", "24x7 Security", "Fire Safety", "Digital Weighbridge"],
    description:
      "Wide-bay ventilated storage tailored for groundnut pods, cumin, and cotton bales with easy highway access.",
    status: "active",
    mapX: 21,
    mapY: 49,
    isCatalog: true,
  },
];

export const SEEDED_DEMO_BOOKINGS = [
  {
    id: "booking-demo-1",
    farmerId: "demo-farmer-1",
    farmerName: "Harpreet Singh Gill",
    warehouseId: "wh-rajkot-saurashtra",
    warehouseOwnerId: "demo-owner-1",
    warehouseName: "Saurashtra Cotton & Groundnut Hub",
    cropType: "Groundnut",
    quantity: 35,
    unit: "quintal" as const,
    startDate: "2026-06-05",
    durationMonths: 3,
    estimatedCostInr: 2100,
    notes: "Packed in dry jute bags, morning tractor arrival.",
    status: "pending" as const,
  },
  {
    id: "booking-demo-2",
    farmerId: "farmer-ramesh-mp",
    farmerName: "Rameshwar Patidar",
    warehouseId: "wh-ludhiana-green",
    warehouseOwnerId: "catalog-owner-1",
    warehouseName: "Satluj Grain & Cold Hub",
    cropType: "Wheat",
    quantity: 50,
    unit: "quintal" as const,
    startDate: "2026-05-25",
    durationMonths: 2,
    estimatedCostInr: 1800,
    notes: "Moisture tested at 11.5%.",
    status: "approved" as const,
  },
];
