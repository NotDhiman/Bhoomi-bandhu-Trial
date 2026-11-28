export interface SchemeItem {
  id: string;
  name: string;
  shortName: string;
  category:
    | "Income Support"
    | "Crop Insurance"
    | "Soil & Inputs"
    | "Loan & Credit"
    | "Equipment & Irrigation";
  summary: string;
  ministry: string;
  benefitHighlight: string;
  eligibility: string[];
  benefits: string[];
  documents: string[];
  howToApply: string[];
  officialUrl: string;
  eligibleStates: string[];
  maxLandAcres: number | null;
  targetNeeds: string[];
}

export const INDIAN_STATES = [
  "All India",
  "Punjab",
  "Haryana",
  "Uttar Pradesh",
  "Madhya Pradesh",
  "Maharashtra",
  "Rajasthan",
  "Gujarat",
  "Karnataka",
  "Tamil Nadu",
  "Telangana",
  "Andhra Pradesh",
  "Bihar",
  "West Bengal",
  "Odisha",
  "Kerala",
  "Assam",
  "Chhattisgarh",
  "Jharkhand",
  "Himachal Pradesh",
  "Uttarakhand",
];

export const SCHEMES_DATA: SchemeItem[] = [
  {
    id: "pm-kisan",
    name: "Pradhan Mantri Kisan Samman Nidhi (PM-KISAN)",
    shortName: "PM-KISAN",
    category: "Income Support",
    summary:
      "Direct income support of Rs. 6,000 per year in three equal installments to eligible landholding farmer families.",
    ministry: "Ministry of Agriculture & Farmers Welfare",
    benefitHighlight: "Rs. 6,000 / year directly to Aadhaar-linked bank account",
    eligibility: [
      "Cultivable landholding farmer families across India (husband, wife, and minor children).",
      "Land records must be updated in the state land registry.",
      "Aadhaar number linked with an active bank account and e-KYC completed.",
      "Institutional landholders and income-tax payers are excluded.",
    ],
    benefits: [
      "Rs. 2,000 transferred every 4 months (Rs. 6,000 annually) via Direct Benefit Transfer (DBT).",
      "Funds can be used freely for seeds, fertilizers, or household farm needs.",
    ],
    documents: [
      "Aadhaar Card",
      "Land Ownership Record (Khatauni / RoR / 7-12 Extract)",
      "Bank Passbook with IFSC code",
      "Active Mobile Number for OTP e-KYC",
    ],
    howToApply: [
      "Visit the official PM-KISAN portal (pmkisan.gov.in) or visit your nearest Common Service Centre (CSC).",
      "Select 'New Farmer Registration' and enter your Aadhaar number and state.",
      "Upload or enter landholding details (Khata/Survey number) and bank account details.",
      "Complete OTP or biometric e-KYC so installments are released smoothly.",
    ],
    officialUrl: "https://pmkisan.gov.in/",
    eligibleStates: ["All India"],
    maxLandAcres: null,
    targetNeeds: ["income", "all"],
  },
  {
    id: "pmfby",
    name: "Pradhan Mantri Fasal Bima Yojana (PMFBY)",
    shortName: "PMFBY Crop Insurance",
    category: "Crop Insurance",
    summary:
      "Affordable crop insurance covering yield losses from drought, flood, hailstorm, pests, and post-harvest damage.",
    ministry: "Ministry of Agriculture & Farmers Welfare",
    benefitHighlight: "Farmer pays max 2% Kharif, 1.5% Rabi, 5% commercial crop premium",
    eligibility: [
      "All farmers growing notified crops in notified areas, including sharecroppers and tenant farmers.",
      "Both loanee farmers (with KCC) and non-loanee farmers can enroll voluntarily.",
      "Must enroll before the seasonal cut-off date announced by the state.",
    ],
    benefits: [
      "Low capped farmer premium: 2% for Kharif crops, 1.5% for Rabi crops, 5% for horticulture/commercial crops.",
      "Remaining actuarial premium is subsidized jointly by Central and State Governments.",
      "Covers prevented sowing, standing crop loss, localized calamities (hailstorm/landslide), and post-harvest losses up to 14 days.",
    ],
    documents: [
      "Aadhaar Card",
      "Bank Account Details",
      "Land Possession Certificate / Tenancy Agreement",
      "Sowing Certificate from Patwari / Panchayat (where applicable)",
    ],
    howToApply: [
      "Visit pmfby.gov.in, your nearest bank branch, PACS, or CSC center before the season deadline.",
      "Select your state, season (Kharif/Rabi), district, and notified crop.",
      "Pay only the subsidized farmer share of the premium and collect your policy receipt.",
      "Report localized crop damage within 72 hours via the Krishi Rakshak helpline (14447) or Crop Insurance App.",
    ],
    officialUrl: "https://pmfby.gov.in/",
    eligibleStates: ["All India"],
    maxLandAcres: null,
    targetNeeds: ["insurance", "all"],
  },
  {
    id: "soil-health-card",
    name: "Soil Health Card Scheme",
    shortName: "Soil Health Card",
    category: "Soil & Inputs",
    summary:
      "Free soil testing every 2 years with crop-wise fertilizer recommendations to cut input costs and boost soil fertility.",
    ministry: "Department of Agriculture & Farmers Welfare",
    benefitHighlight: "Free lab testing of 12 soil parameters + fertilizer dosage guide",
    eligibility: [
      "All farmers owning or cultivating agricultural land in India.",
      "Samples are collected per grid (2.5 ha irrigated / 10 ha rainfed) or individual request at local KVK.",
    ],
    benefits: [
      "Measures N, P, K, Sulphur, pH, EC, Organic Carbon, and 5 micronutrients.",
      "Prevents overuse of expensive chemical urea/DAP by giving exact crop-specific dosages.",
    ],
    documents: [
      "Aadhaar Card",
      "Mobile Number",
      "Farm Survey / Khasra Number",
    ],
    howToApply: [
      "Contact your local Krishi Vigyan Kendra (KVK), Village Agriculture Worker, or soil testing lab.",
      "Submit a soil sample collected from 15 cm depth across 4-5 spots in your field.",
      "Download your printed or digital Soil Health Card from soilhealth.dac.gov.in using your mobile number.",
    ],
    officialUrl: "https://soilhealth.dac.gov.in/",
    eligibleStates: ["All India"],
    maxLandAcres: null,
    targetNeeds: ["soil", "all"],
  },
  {
    id: "kcc-scheme",
    name: "Kisan Credit Card (KCC) Interest Subvention",
    shortName: "Kisan Credit Card",
    category: "Loan & Credit",
    summary:
      "Timely working capital loans for seeds, fertilizers, and allied activities at an effective 4% interest rate on prompt repayment.",
    ministry: "Ministry of Finance & NABARD",
    benefitHighlight: "Up to Rs. 3 Lakh short-term crop credit at 4% effective interest",
    eligibility: [
      "Individual or joint farmers who are owner-cultivators.",
      "Tenant farmers, oral lessees, and sharecroppers, plus SHGs/JLGs of farmers.",
      "Also extended to dairy, poultry, and fisheries farmers.",
    ],
    benefits: [
      "Base 7% interest rate with 3% Prompt Repayment Incentive, making effective interest just 4% per annum up to Rs. 3 Lakh.",
      "Collateral-free crop loans up to Rs. 1.60 Lakh (up to Rs. 2 Lakh under revised RBI norms).",
      "Flexible RuPay KCC card for ATM and input-dealer withdrawals.",
    ],
    documents: [
      "Completed KCC Application Form",
      "Aadhaar Card & PAN / Voter ID",
      "Land Records (Khatauni / 7-12)",
      "2 Passport-size Photographs",
    ],
    howToApply: [
      "Visit your nearest Public Sector Bank, Regional Rural Bank, or Cooperative Bank, or apply via JanSamarth portal.",
      "Submit identity proof, land records, and crop cultivation plan.",
      "Once verified, the bank sanctions your KCC limit based on District Scale of Finance.",
    ],
    officialUrl: "https://www.jansamarth.in/",
    eligibleStates: ["All India"],
    maxLandAcres: null,
    targetNeeds: ["loan", "all"],
  },
  {
    id: "pm-kusum",
    name: "PM-KUSUM Solar Pump & Power Subsidy",
    shortName: "PM-KUSUM",
    category: "Equipment & Irrigation",
    summary:
      "Up to 60% government subsidy for installing standalone solar agricultural water pumps or solarizing grid pumps.",
    ministry: "Ministry of New and Renewable Energy",
    benefitHighlight: "60% combined Central & State subsidy + 30% bank loan support",
    eligibility: [
      "Individual farmers, farmer producer organizations (FPOs), panchayats, and water user associations.",
      "Priority often given to small/marginal farmers using micro-irrigation.",
    ],
    benefits: [
      "Reduces diesel and daytime electricity bills with reliable daytime solar irrigation.",
      "30% Central subsidy + 30% State subsidy; farmer contributes only 10% upfront (30% via bank loan).",
      "Surplus solar power on grid-connected pumps can be sold back to DISCOMs.",
    ],
    documents: [
      "Aadhaar Card",
      "Land Record showing water source / borewell",
      "Bank Account Passbook",
      "Passport-size Photograph",
    ],
    howToApply: [
      "Check your State Renewable Energy Nodal Agency portal (linked via pmkusum.mnre.gov.in).",
      "Apply online with pump capacity requirement (2 HP to 7.5 HP) and land details.",
      "Deposit your beneficiary share only after receiving official state approval.",
    ],
    officialUrl: "https://pmkusum.mnre.gov.in/",
    eligibleStates: ["All India"],
    maxLandAcres: null,
    targetNeeds: ["equipment", "irrigation", "all"],
  },
  {
    id: "pmksy-drip",
    name: "PM Krishi Sinchayee Yojana (Per Drop More Crop)",
    shortName: "PMKSY Micro-Irrigation",
    category: "Equipment & Irrigation",
    summary:
      "Financial assistance of 45% to 55% for installing drip and sprinkler irrigation systems to save water and boost yield.",
    ministry: "Department of Agriculture & Farmers Welfare",
    benefitHighlight: "55% subsidy for small/marginal farmers; 45% for other farmers",
    eligibility: [
      "Farmers with valid cultivable land and a water source (well, borewell, pond, or canal).",
      "Small and marginal farmers receive higher 55% subsidy tier.",
    ],
    benefits: [
      "Saves 30% to 50% irrigation water compared to flood irrigation.",
      "Improves crop quality in horticulture, sugarcane, cotton, and vegetable fields.",
    ],
    documents: [
      "Aadhaar Card",
      "Land Record (7/12, RoR, or Khatauni)",
      "Bank Passbook",
      "Quotation from approved drip/sprinkler vendor",
    ],
    howToApply: [
      "Register on your State Agriculture / Horticulture DBT portal (e.g. MahaDBT, UP Agriculture, RajKisan).",
      "Select Micro-Irrigation component and submit land details.",
      "Install equipment from an empaneled supplier after inspection approval.",
    ],
    officialUrl: "https://pmksy.gov.in/",
    eligibleStates: ["All India"],
    maxLandAcres: 12,
    targetNeeds: ["equipment", "irrigation", "all"],
  },
  {
    id: "pkvy-organic",
    name: "Paramparagat Krishi Vikas Yojana (PKVY)",
    shortName: "PKVY Organic Farming",
    category: "Soil & Inputs",
    summary:
      "Cluster-based support of Rs. 31,500 to Rs. 50,000 per hectare over 3 years for farmers adopting chemical-free organic farming.",
    ministry: "Ministry of Agriculture & Farmers Welfare",
    benefitHighlight: "Cluster support + DBT input assistance & PGS-India certification",
    eligibility: [
      "Farmers forming a local cluster of at least 20 hectares (typically 20+ farmers).",
      "Open to small and marginal farmers transitioning to organic methods.",
    ],
    benefits: [
      "Direct support for organic seeds, bio-fertilizers, vermicompost, and neem-based pest control.",
      "Free PGS-India organic certification and branding support to earn better mandi prices.",
    ],
    documents: [
      "Aadhaar Card",
      "Land Record",
      "Cluster Group Resolution / FPO details",
      "Bank Account Details",
    ],
    howToApply: [
      "Approach your District Agriculture Office or local FPO to join or form a 20-hectare cluster.",
      "Register the cluster on pgsindia-ncof.gov.in through the Regional Council.",
    ],
    officialUrl: "https://pgsindia-ncof.gov.in/",
    eligibleStates: ["All India"],
    maxLandAcres: 15,
    targetNeeds: ["soil", "income", "all"],
  },
  {
    id: "e-nam",
    name: "National Agriculture Market (e-NAM)",
    shortName: "e-NAM Mandi Platform",
    category: "Income Support",
    summary:
      "Pan-India electronic trading portal connecting APMC mandis for transparent auction pricing and direct bank settlement.",
    ministry: "Small Farmers' Agribusiness Consortium (SFAC)",
    benefitHighlight: "Transparent online bidding across 1,389+ linked mandis",
    eligibility: [
      "Any farmer selling notified agricultural produce in an e-NAM linked APMC mandi.",
    ],
    benefits: [
      "Access multiple buyers beyond local commission agents for fairer price discovery.",
      "Free assaying/quality testing at mandi labs and direct online payment to bank account.",
    ],
    documents: [
      "Aadhaar Card",
      "Bank Passbook with IFSC",
      "Mobile Number",
    ],
    howToApply: [
      "Register online at enam.gov.in or at your nearest e-NAM APMC mandi gate.",
      "Bring produce for quality assaying, receive lot ID, and accept the highest e-auction bid.",
    ],
    officialUrl: "https://www.enam.gov.in/",
    eligibleStates: ["All India"],
    maxLandAcres: null,
    targetNeeds: ["income", "all"],
  },
];
