export type ContentAudience = "farmer" | "warehouse_owner" | "both";

export interface InsurancePlan {
  id: string;
  name: string;
  category: string;
  audience?: ContentAudience;
  summary: string;
  eligibility: string[];
  premiumAndCoverage: string[];
  documents: string[];
  howToApply: string[];
  officialUrl: string;
}

export interface LoanOption {
  id: string;
  name: string;
  provider: string;
  loanType:
    | "Crop Loan"
    | "Equipment Loan"
    | "Infrastructure Loan"
    | "Allied Agri Loan"
    | "Warehouse Construction"
    | "Warehouse Running Capital"
    | "Land Purchase Loan";
  audience?: ContentAudience;
  summary: string;
  interestSummary: string;
  eligibility: string[];
  repaymentTerms: string[];
  documents: string[];
  howToApply: string[];
  officialUrl: string;
}

export interface PartnerCompanyItem {
  id: string;
  name: string;
  category: "loan" | "insurance";
  audience?: ContentAudience;
  interestOrPremium: string;
  coverageOrLimit: string;
  eligibilitySummary: string;
  contactHelpline: string;
  websiteUrl?: string;
  status: "active" | "paused";
  createdBy: string;
}

export const INSURANCE_PLANS: InsurancePlan[] = [
  {
    id: "pmfby-plan",
    name: "Pradhan Mantri Fasal Bima Yojana (PMFBY)",
    category: "Yield-Based Crop Insurance",
    audience: "farmer",
    summary:
      "India's primary crop insurance shield protecting farmers against natural calamities, pests, and post-harvest losses at ultra-low premiums.",
    eligibility: [
      "All farmers (owner-cultivators, sharecroppers, and tenant farmers) growing notified crops.",
      "Both loanee and non-loanee farmers can enroll voluntarily.",
    ],
    premiumAndCoverage: [
      "Kharif Food & Oilseed Crops: Maximum 2.0% of Sum Insured paid by farmer.",
      "Rabi Food & Oilseed Crops: Maximum 1.5% of Sum Insured paid by farmer.",
      "Annual Commercial & Horticultural Crops: Maximum 5.0% paid by farmer.",
      "Covers pre-sowing failure, standing crop damage, unseasonal rain, hailstorm, and post-harvest losses up to 14 days for cut-and-spread crops.",
    ],
    documents: [
      "Aadhaar Card",
      "Bank Passbook",
      "Land Record (RoR / Khatauni) or Tenant Agreement",
      "Sowing Declaration Form",
    ],
    howToApply: [
      "Apply on pmfby.gov.in, via the Crop Insurance Mobile App, at a CSC center, or through your bank branch before the state cut-off date.",
      "If localized weather damage occurs, report within 72 hours on the app or call 14447.",
    ],
    officialUrl: "https://pmfby.gov.in/",
  },
  {
    id: "rwbcis-plan",
    name: "Restructured Weather Based Crop Insurance Scheme (RWBCIS)",
    category: "Weather-Index Insurance",
    audience: "farmer",
    summary:
      "Uses local weather station measurements (rainfall, temperature, frost, humidity) to trigger faster payouts when adverse weather hits crops.",
    eligibility: [
      "Farmers cultivating notified crops in districts/blocks where RWBCIS is implemented by the State Government.",
    ],
    premiumAndCoverage: [
      "Same low farmer premium caps as PMFBY (2% Kharif, 1.5% Rabi, 5% commercial/horticulture).",
      "Payouts are calculated automatically from verified weather-index deviations without waiting for lengthy crop-cutting experiments.",
    ],
    documents: [
      "Aadhaar Card",
      "Bank Passbook",
      "Landholding / Tenancy Proof",
    ],
    howToApply: [
      "Check if your district notifies RWBCIS for horticulture or seasonal crops on pmfby.gov.in.",
      "Enroll via your cooperative bank, CSC, or the official portal.",
    ],
    officialUrl: "https://pmfby.gov.in/",
  },
  {
    id: "cpis-plan",
    name: "Coconut Palm Insurance Scheme (CPIS)",
    category: "Perennial Plantation Insurance",
    audience: "farmer",
    summary:
      "Protects coconut growers against total loss of palms caused by cyclones, floods, severe drought, and uncontrollable pests.",
    eligibility: [
      "Farmers owning at least 5 healthy nut-bearing coconut palms in contiguous plots in coconut-growing states.",
    ],
    premiumAndCoverage: [
      "Covers palms aged 4 to 60 years; 50% premium subsidized by Coconut Development Board and 25% by State Government.",
      "Farmer pays only 25% of the low annual per-palm premium.",
    ],
    documents: [
      "Aadhaar Card",
      "Land Ownership Record",
      "Palm Count Declaration",
    ],
    howToApply: [
      "Contact your State Horticulture Officer or Coconut Development Board regional office.",
    ],
    officialUrl: "https://www.coconutboard.gov.in/",
  },
  {
    id: "wh-property-fire-plan",
    name: "Commercial Warehouse Building, Fire & Standard Perils Insurance",
    category: "Warehouse Building & Running Cover",
    audience: "warehouse_owner",
    summary:
      "Comprehensive commercial property protection for grain godowns, pre-engineered sheds, weighbridges, solar roofs, and office blocks against fire, storm, and flood.",
    eligibility: [
      "Registered warehouse owners, partnership firms, cold-storage operators, and WDRA-compliant godowns.",
      "Applicable for both owned commercial plots and long-term leased industrial storage facilities.",
    ],
    premiumAndCoverage: [
      "Covers building superstructure, RCC flooring, boundary walls, loading docks, and firefighting installations.",
      "Protects against fire, lightning, explosion, storm, cyclone, flood, inundation, and impact damage.",
      "Optional add-ons for burglary, debris removal, and rent/revenue loss during repair.",
    ],
    documents: [
      "GST Registration & Business PAN",
      "Warehouse Property Ownership / Registered Lease Deed",
      "Fire Safety NOC & Asset Valuation Summary",
    ],
    howToApply: [
      "Share total built-up area (sq. ft.), construction type (RCC/PEB), and asset sum insured with an empaneled commercial insurer.",
      "Schedule a pre-policy risk inspection for preferred commercial rates on WDRA-compliant godowns.",
    ],
    officialUrl: "https://www.newindia.co.in/",
  },
  {
    id: "wh-deterioration-machinery-plan",
    name: "Cold Storage Machinery Breakdown & Deterioration of Stock (DOS)",
    category: "Operations & Cold-Chain Cover",
    audience: "warehouse_owner",
    summary:
      "Dual operational shield covering refrigeration compressors, DG backup sets, and stored produce spoilage caused by sudden temperature failure.",
    eligibility: [
      "Commercial cold storages, controlled-atmosphere chambers, and multi-commodity agro-warehouses.",
      "Requires routine maintenance logbooks and calibrated temperature sensors.",
    ],
    premiumAndCoverage: [
      "Reimburses repair or replacement cost of compressors, condensers, chillers, transformers, and electrical panels.",
      "Covers financial loss of stored commodities if sudden machinery breakdown triggers temperature rise beyond safe thresholds.",
    ],
    documents: [
      "Machinery Asset Schedule & Invoice Values",
      "Annual Maintenance Contract (AMC) or Service Records",
      "Cold Chamber Capacity & Stock Register",
    ],
    howToApply: [
      "Submit equipment inventory and peak stock valuation to a commercial general insurer.",
      "Bundle Machinery Breakdown + DOS in one commercial policy to lower annual premium.",
    ],
    officialUrl: "https://www.icicilombard.com/",
  },
  {
    id: "wh-liability-stock-plan",
    name: "Warehouseman Legal Liability & Stored Inventory Policy",
    category: "Stored Stock & Liability Cover",
    audience: "warehouse_owner",
    summary:
      "Protects warehouse operators against third-party farmer stock claims, theft, moisture ingress, and e-NWR custodian liability during active operations.",
    eligibility: [
      "Private and cooperative warehouse operators issuing storage receipts or e-NWRs to farmers and traders.",
    ],
    premiumAndCoverage: [
      "Covers legal defense and indemnity for accidental loss or damage to third-party agricultural produce in custody.",
      "Required by most commercial banks before accepting your warehouse receipts for pledge financing.",
    ],
    documents: [
      "WDRA Registration / State Warehouse License",
      "Standard Storage Agreement & Stock Ledger Sample",
      "Security & CCTV Compliance Checklist",
    ],
    howToApply: [
      "Estimate maximum peak value of stored commodities across all bays.",
      "Request a declaration-based Commercial Warehouseman Liability policy with quarterly stock adjustments.",
    ],
    officialUrl: "https://wdra.gov.in/",
  },
  {
    id: "wh-land-car-plan",
    name: "Warehouse Construction All-Risk (CAR) & Commercial Site Cover",
    category: "Construction & Land Cover",
    audience: "warehouse_owner",
    summary:
      "Dedicated project insurance for newly purchased commercial warehouse land during civil foundation work, steel erection, silo fabrication, and commissioning.",
    eligibility: [
      "Warehouse developers, logistics firms, and owners expanding bays or constructing on newly acquired commercial land.",
    ],
    premiumAndCoverage: [
      "Covers civil structure under construction, steel trusses, roofing sheets, and site materials against collapse, storm, or theft.",
      "Includes third-party bodily injury / property liability on the construction plot until handover.",
    ],
    documents: [
      "Approved Building Plan & Sanctioned Construction Estimate",
      "Land Purchase Sale Deed / Industrial Plot Allotment Letter",
      "EPC / Civil Contractor Agreement",
    ],
    howToApply: [
      "Obtain CAR cover before breaking ground or ordering structural steel to satisfy bank project-loan disbursement conditions.",
    ],
    officialUrl: "https://www.unitedindia.co.in/",
  },
];

export const LOANS_DATA: LoanOption[] = [
  {
    id: "kcc-crop-loan",
    name: "Kisan Credit Card (KCC) Crop Loan",
    provider: "Public Sector, RRB & Cooperative Banks",
    loanType: "Crop Loan",
    audience: "farmer",
    summary:
      "Short-term revolving credit for seasonal cultivation expenses, seeds, fertilizers, and minor equipment repairs.",
    interestSummary: "7% p.a. base rate; effective 4% p.a. with 3% timely repayment subsidy (up to Rs. 3 Lakh).",
    eligibility: [
      "Owner-cultivators, tenant farmers, sharecroppers, and allied dairy/fisheries farmers.",
      "No active default on previous institutional agricultural loans.",
    ],
    repaymentTerms: [
      "12-month cycle aligned with Kharif and Rabi harvest sales.",
      "Collateral-free up to Rs. 1.60 Lakh (Rs. 2 Lakh under updated RBI collateral-free limit).",
    ],
    documents: [
      "Aadhaar Card & Identity Proof",
      "Land Records / Tenancy Proof",
      "2 Passport Photos",
    ],
    howToApply: [
      "Apply online via the Government JanSamarth portal (jansamarth.in) or visit your local bank branch.",
    ],
    officialUrl: "https://www.jansamarth.in/",
  },
  {
    id: "agri-infra-fund",
    name: "Agriculture Infrastructure Fund (AIF)",
    provider: "Scheduled Commercial Banks & NABARD",
    loanType: "Infrastructure Loan",
    audience: "both",
    summary:
      "Medium-to-long-term financing for building warehouses, cold storages, sorting/grading units, and primary processing centers.",
    interestSummary: "3% interest subvention on loans up to Rs. 2 Crore (capped at max 9% lender rate) for up to 7 years.",
    eligibility: [
      "Warehouse owners, agri-entrepreneurs, FPOs, PACS, and farmers building post-harvest storage or processing infrastructure.",
    ],
    repaymentTerms: [
      "Up to 7 years repayment with an initial moratorium period of 6 months to 2 years.",
      "Credit guarantee coverage available under CGTMSE for loans up to Rs. 2 Crore.",
    ],
    documents: [
      "Detailed Project Report (DPR)",
      "Land Lease / Ownership Papers",
      "KYC & Bank Statements",
    ],
    howToApply: [
      "Submit your project proposal online on agriinfra.dac.gov.in and select a participating bank.",
    ],
    officialUrl: "https://agriinfra.dac.gov.in/",
  },
  {
    id: "wh-construction-loan",
    name: "Warehouse & Cold Storage Construction Term Loan",
    provider: "NABARD AMI / SIDBI & Commercial Banks",
    loanType: "Warehouse Construction",
    audience: "warehouse_owner",
    summary:
      "Long-term commercial project finance for constructing scientific grain godowns, pre-engineered steel sheds, silos, and multi-chamber cold storages.",
    interestSummary: "8.75% – 10.25% p.a. commercial term rates (eligible for 3% AIF interest subvention & AMI capital subsidy).",
    eligibility: [
      "Individual warehouse proprietors, LLPs, private limited firms, and partnerships with clear non-agricultural / commercial land title.",
      "Minimum 15% – 25% promoter margin contribution toward civil & structural cost.",
    ],
    repaymentTerms: [
      "7 to 12 years repayment tenure aligned with storage rental cashflows.",
      "Includes 12 to 24 months construction moratorium before principal EMI starts.",
    ],
    documents: [
      "Detailed Project Report (DPR) with Civil Architect Estimate",
      "CLU (Change of Land Use) / Industrial Plot Approval",
      "Last 2–3 Years ITRs, GST Returns & Bank Statements",
    ],
    howToApply: [
      "Prepare a bankable DPR showing MT capacity, bay layout, and projected rental revenue.",
      "Apply through a scheduled commercial bank SME/Agri-Infra desk or link via agriinfra.dac.gov.in.",
    ],
    officialUrl: "https://agriinfra.dac.gov.in/",
  },
  {
    id: "wh-running-capital-loan",
    name: "Warehouse Operations & Working Capital Overdraft",
    provider: "SBI / HDFC / Axis Commercial Agri-Business Desks",
    loanType: "Warehouse Running Capital",
    audience: "warehouse_owner",
    summary:
      "Revolving cash-credit and equipment upgrade line to fund day-to-day warehouse running expenses, power bills, solar backup, weighbridges, and staffing.",
    interestSummary: "9.25% – 11.20% p.a. floating overdraft; interest charged only on daily utilized balance.",
    eligibility: [
      "Operational grain warehouses and cold storages with at least 12 months of active rental billing or storage receipts.",
      "Clean GST & credit track record.",
    ],
    repaymentTerms: [
      "Annual renewable Cash Credit (CC) / Overdraft limit for running expenses + 3–5 year term add-on for solar/HVAC upgrades.",
      "Flexible drawdowns to bridge seasonal off-peak occupancy months.",
    ],
    documents: [
      "GST Filing History & Warehouse Occupancy Ledger",
      "Last 12 Months Current Account Bank Statements",
      "Existing Property Valuation & WDRA Certificate (if applicable)",
    ],
    howToApply: [
      "Submit your annual operating cashflow summary at your commercial bank's SME or Supply-Chain Finance branch.",
    ],
    officialUrl: "https://www.sidbi.in/",
  },
  {
    id: "wh-land-purchase-loan",
    name: "Commercial Storage Land Acquisition & Site Development Loan",
    provider: "Scheduled Commercial Banks & NBFC Infra Desks",
    loanType: "Land Purchase Loan",
    audience: "warehouse_owner",
    summary:
      "Commercial mortgage financing for acquiring industrial, highway-corridor, or mandi-adjacent plots specifically for building or expanding warehouse capacity.",
    interestSummary: "9.5% – 11.75% p.a. against clear land title + site development plan (up to 65% – 70% LTV).",
    eligibility: [
      "Existing warehouse operators expanding capacity or commercial logistics entrepreneurs acquiring zoned storage plots.",
      "Plot must have verified road access, non-disputed title chain, and permissible commercial/agri-infra zoning.",
    ],
    repaymentTerms: [
      "Up to 10 years commercial mortgage tenure.",
      "Can be structured as a composite loan: Land Acquisition tranche + Construction disbursement tranche.",
    ],
    documents: [
      "Sale Agreement / Allotment Letter & 30-Year Title Search Report",
      "Zoning / CLU Certificate Permitting Godown Construction",
      "Promoter KYC, Net-Worth Statement & Financial Projections",
    ],
    howToApply: [
      "Obtain legal title clearance and land valuation from a bank-empaneled valuer before signing final sale registration.",
    ],
    officialUrl: "https://www.jansamarth.in/",
  },
  {
    id: "farm-mechanization-loan",
    name: "Tractor & Farm Mechanization Loan",
    provider: "SBI / NABARD Partner Banks",
    loanType: "Equipment Loan",
    audience: "farmer",
    summary:
      "Term loan to buy tractors, rotavators, harvesters, and power tillers with repayment schedules matched to harvest seasons.",
    interestSummary: "Typically 8.9% – 11.5% p.a. depending on bank, down payment, and state SMAM subsidy.",
    eligibility: [
      "Farmers with minimum 2 to 4 acres of cultivable land (varies by lender) and steady farm income.",
    ],
    repaymentTerms: [
      "Repayment tenure from 3 to 7 years in half-yearly or quarterly installments aligned to harvest.",
      "Can be combined with Sub-Mission on Agricultural Mechanization (SMAM) subsidy where eligible.",
    ],
    documents: [
      "Aadhaar & PAN Card",
      "Land Ownership Record",
      "Dealer Proforma Invoice",
    ],
    howToApply: [
      "Obtain an authorized dealer quotation and apply at your bank branch or through your state SMAM portal.",
    ],
    officialUrl: "https://agrimachinery.nic.in/",
  },
  {
    id: "dairy-allied-loan",
    name: "Dairy, Poultry & Allied Farming Loan",
    provider: "NABARD / Regional Rural Banks",
    loanType: "Allied Agri Loan",
    audience: "farmer",
    summary:
      "Working capital and term credit for purchasing milch cattle, building sheds, poultry units, or beekeeping setups.",
    interestSummary: "KCC-linked working capital at 4% effective rate (up to Rs. 2 Lakh); term loans at bank MCLR-linked rates.",
    eligibility: [
      "Small farmers, rural women SHGs, and livestock rearers with shed space and basic veterinary access.",
    ],
    repaymentTerms: [
      "Monthly or quarterly repayments from dairy/poultry cashflows over 3 to 5 years.",
    ],
    documents: [
      "Aadhaar Card",
      "Bank Passbook",
      "Local Milk Cooperative / Veterinary Certificate",
    ],
    howToApply: [
      "Visit your nearest Cooperative Bank, Regional Rural Bank, or apply via JanSamarth under KCC Animal Husbandry.",
    ],
    officialUrl: "https://www.jansamarth.in/",
  },
];

export const SEEDED_PARTNER_COMPANIES: PartnerCompanyItem[] = [
  {
    id: "comp-aic-pmfby",
    name: "Agriculture Insurance Company of India (AIC)",
    category: "insurance",
    audience: "farmer",
    interestOrPremium: "1.5% Rabi / 2% Kharif farmer share",
    coverageOrLimit: "Up to Rs. 2,50,000 per hectare Sum Insured",
    eligibilitySummary:
      "Notified crops under PMFBY & RWBCIS across 18+ states for loanee and non-loanee farmers.",
    contactHelpline: "14447 / 1800-116-515",
    websiteUrl: "https://www.aicofindia.com/",
    status: "active",
    createdBy: "system-seed",
  },
  {
    id: "comp-iffco-tokio",
    name: "IFFCO-Tokio Rural Crop Shield",
    category: "insurance",
    audience: "farmer",
    interestOrPremium: "2% Kharif / 5% Horticulture capped share",
    coverageOrLimit: "Standing crop, hailstorm & post-harvest 14-day protection",
    eligibilitySummary:
      "Available for small, marginal, and tenant farmers with sowing certificate.",
    contactHelpline: "1800-103-5499",
    websiteUrl: "https://www.iffcotokio.co.in/",
    status: "active",
    createdBy: "system-seed",
  },
  {
    id: "comp-newindia-wh-ins",
    name: "New India Commercial Warehouse & Fire Shield",
    category: "insurance",
    audience: "warehouse_owner",
    interestOrPremium: "Custom commercial tariff (WDRA discount available)",
    coverageOrLimit: "Rs. 50 Lakh to Rs. 25 Crore (Building, Fire, CAR & Stock Liability)",
    eligibilitySummary:
      "Registered grain godowns, cold storages, and newly constructed commercial warehouse facilities.",
    contactHelpline: "1800-209-1415",
    websiteUrl: "https://www.newindia.co.in/",
    status: "active",
    createdBy: "system-seed",
  },
  {
    id: "comp-icici-lombard-wh",
    name: "ICICI Lombard Cold-Chain & Godown Protect",
    category: "insurance",
    audience: "warehouse_owner",
    interestOrPremium: "Bundled Machinery Breakdown + DOS Stock Cover",
    coverageOrLimit: "Compressors, DG backup, solar arrays & stored produce spoilage",
    eligibilitySummary:
      "Commercial cold storages, multi-bay warehouses, and warehouse expansion sites under construction.",
    contactHelpline: "1800-2666",
    websiteUrl: "https://www.icicilombard.com/",
    status: "active",
    createdBy: "system-seed",
  },
  {
    id: "comp-sbi-kcc",
    name: "State Bank of India (SBI) Kisan Credit Desk",
    category: "loan",
    audience: "farmer",
    interestOrPremium: "4% effective p.a. (with prompt repayment)",
    coverageOrLimit: "Up to Rs. 3,00,000 seasonal crop limit; collateral-free up to Rs. 2 Lakh",
    eligibilitySummary:
      "Individual cultivators, joint borrowers, and tenant farmers with Aadhaar and land papers.",
    contactHelpline: "1800-1234",
    websiteUrl: "https://sbi.co.in/web/agri-rural/agriculture-banking",
    status: "active",
    createdBy: "system-seed",
  },
  {
    id: "comp-nabard-aif",
    name: "NABARD & PNB Agri Infrastructure Finance",
    category: "loan",
    audience: "both",
    interestOrPremium: "3% interest subvention (capped max 9%)",
    coverageOrLimit: "Rs. 5 Lakh to Rs. 2 Crore for warehouses, cold stores & infrastructure",
    eligibilitySummary:
      "Warehouse owners, commercial storage developers, FPOs, PACS, and progressive farmers.",
    contactHelpline: "1800-180-2222",
    websiteUrl: "https://agriinfra.dac.gov.in/",
    status: "active",
    createdBy: "system-seed",
  },
  {
    id: "comp-sidbi-wh-loan",
    name: "SIDBI & Commercial Godown Infra Credit Desk",
    category: "loan",
    audience: "warehouse_owner",
    interestOrPremium: "8.75% – 10.75% p.a. (Term + Working Capital Overdraft)",
    coverageOrLimit: "Rs. 25 Lakh to Rs. 5 Crore for construction, running capital & land purchase",
    eligibilitySummary:
      "Commercial warehouse proprietors, cold-chain operators, and logistics firms expanding godown sites.",
    contactHelpline: "1800-22-6753",
    websiteUrl: "https://www.sidbi.in/",
    status: "active",
    createdBy: "system-seed",
  },
];
