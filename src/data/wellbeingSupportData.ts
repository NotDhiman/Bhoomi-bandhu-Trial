export interface WellbeingArticle {
  id: string;
  title: string;
  topic: string;
  readTime: string;
  summary: string;
  paragraphs: string[];
  practicalSteps: string[];
}

export interface FaqItem {
  id: string;
  category: string;
  question: string;
  answer: string;
}

export interface PsychiatristProfileItem {
  id: string;
  userId: string;
  name: string;
  qualification: string;
  specialization: string;
  languages: string[];
  experienceYears: number;
  state: string;
  bio: string;
  availableForConsult: boolean;
  consultMode?:
    | "Audio & Video"
    | "Audio Call Only"
    | "Video Call Only"
    | "Chat & Audio";
  sessionDurationMins?: 20 | 30 | 45;
  preferredSlots?: string[];
}

export const WELLBEING_ARTICLES: WellbeingArticle[] = [
  {
    id: "wb-crop-loss-stress",
    title: "When Rain or Crop Loss Feels Overwhelming",
    topic: "Emotional Grounding",
    readTime: "3 min read",
    summary:
      "Practical ways to steady your mind during uncertain harvest weeks without carrying every worry alone.",
    paragraphs: [
      "Farming depends on weather, prices, and timing that no single person can control. When unseasonal rain damages a standing crop or mandi rates dip, feeling heavy, sleepless, or irritable is a natural human response — not a personal failure.",
      "During hard weeks, separating today's next small step from the entire season's worry helps restore calm. You do not have to solve the whole year in one evening.",
    ],
    practicalSteps: [
      "Share what is weighing on you with one trusted person — a family member, fellow farmer, or village elder.",
      "Break tomorrow into two simple tasks: for example, documenting field damage for PMFBY within 72 hours, and resting by evening.",
      "Call Tele-MANAS (14416) anytime for free, confidential emotional support in regional languages.",
    ],
  },
  {
    id: "wb-sleep-and-rest",
    title: "Rest & Sleep During Peak Sowing and Harvest",
    topic: "Daily Rest",
    readTime: "3 min read",
    summary:
      "Simple habits to protect your body and energy during 5 AM irrigation shifts and long harvest days.",
    paragraphs: [
      "Long hours in heat and dust drain both physical strength and patience. Even a 20-minute shaded rest after midday water checks helps prevent exhaustion and farm accidents.",
      "Keeping heavy financial calculations for daytime rather than late night helps your mind wind down when it is time to sleep.",
    ],
    practicalSteps: [
      "Drink plain water with a pinch of salt and lemon between field rounds.",
      "Step away from loan or mandi price worries for 30 minutes before sleeping.",
      "Use the 4-4-6 breathing timer below whenever your chest feels tight or restless.",
    ],
  },
  {
    id: "wb-talking-family",
    title: "Talking Openly About Farm Debt and Pressure",
    topic: "Family & Community",
    readTime: "4 min read",
    summary:
      "Why silent pressure grows heavier, and how community groups and FPOs lighten the load.",
    paragraphs: [
      "Many farmers try to protect their families by keeping loan stress completely silent. In reality, silence makes stress feel twice as heavy and hides practical options like KCC restructuring or state relief.",
      "Joining a local Farmer Producer Organization (FPO) or cooperative gives you peers facing the same seasons and shared access to storage, inputs, and advice.",
    ],
    practicalSteps: [
      "Speak with your bank branch manager early if a harvest is delayed — banks often have official rescheduling rules after notified calamities.",
      "Visit your local Krishi Vigyan Kendra (KVK) or call Kisan Call Centre (1800-180-1551) for guidance on relief schemes.",
    ],
  },
];

export const FAQS_DATA: FaqItem[] = [
  {
    id: "faq-1",
    category: "Account & Privacy",
    question: "Is BhoomiBandhu free for farmers?",
    answer:
      "Yes. Browsing government schemes, checking eligibility, reading crop insurance and loan guides, using the Crop Advisor, and accessing farmer well-being resources are completely free for farmers.",
  },
  {
    id: "faq-2",
    category: "Government Schemes",
    question: "Can I apply for PM-KISAN or PMFBY directly inside this app?",
    answer:
      "BhoomiBandhu helps you check eligibility, gather the exact documents, and understand every step in plain language. Every scheme detail page links directly to the official Government of India portal (such as pmkisan.gov.in or pmfby.gov.in) so you submit your application safely on official systems.",
  },
  {
    id: "faq-3",
    category: "Storage & Warehouses",
    question: "How does warehouse storage booking work?",
    answer:
      "Choose a warehouse near your mandi, enter your crop type, quantity (in kg, quintal, or ton), and storage duration to see the estimated monthly cost. When you submit a request, the warehouse owner reviews and approves or declines it directly.",
  },
  {
    id: "faq-4",
    category: "Crop Advisor",
    question: "Is the Crop Advisor recommendation a guaranteed yield?",
    answer:
      "No. The Crop Advisor gives an agronomic suggestion based on the soil type, N-P-K levels, temperature, humidity, rainfall, and pH you enter. Always confirm local seed variety suitability with your nearest Krishi Vigyan Kendra (KVK).",
  },
  {
    id: "faq-5",
    category: "AI Farmer Chat",
    question: "When should I use Fast mode vs Deep Reasoning mode in AI Chat?",
    answer:
      "Use Balanced or Fast mode for quick crop questions, definitions, or scheme summaries. Switch to Deep Reasoning (High Thinking) when comparing multiple schemes, planning crop rotation, or analyzing complex soil/storage trade-offs.",
  },
  {
    id: "faq-6",
    category: "Account & Privacy",
    question: "How is my personal farm data kept private?",
    answer:
      "Your name, phone number, email, saved schemes, chat history, and bookings are stored privately under your authenticated account and are never visible to other farmers.",
  },
];

export const SEEDED_PSYCHIATRISTS: PsychiatristProfileItem[] = [
  {
    id: "demo-psychiatrist-1",
    userId: "demo-psychiatrist-1",
    name: "Dr. Ananya Deshmukh",
    qualification: "MD Psychiatry, NIMHANS Fellow",
    specialization: "Rural Stress, Financial Anxiety & Family Support",
    languages: ["Hindi", "Marathi", "English"],
    experienceYears: 9,
    state: "Maharashtra",
    bio: "Works closely with rural families and growers navigating unseasonal crop loss, loan pressure, and sleeplessness with compassionate, confidential guidance.",
    availableForConsult: true,
  },
  {
    id: "psych-harjinder",
    userId: "psych-harjinder",
    name: "Dr. Harjinder Singh Brar",
    qualification: "MD Psychiatry, PGIMER Chandigarh",
    specialization: "Harvest Burnout, Sleep Recovery & Stress Resilience",
    languages: ["Punjabi", "Hindi", "English"],
    experienceYears: 12,
    state: "Punjab",
    bio: "Specializes in practical coping routines and confidential community counseling for farming households across Punjab and Haryana.",
    availableForConsult: true,
  },
  {
    id: "psych-kavitha",
    userId: "psych-kavitha",
    name: "Dr. Kavitha Sundaram",
    qualification: "DPM, M.D. Counseling Psychiatry",
    specialization: "Grief Support, Crisis Calm & Household Wellbeing",
    languages: ["Tamil", "Kannada", "Telugu", "English"],
    experienceYears: 7,
    state: "Tamil Nadu",
    bio: "Provides calm, judgment-free phone and scheduled video check-ins tailored for Southern Indian agricultural communities.",
    availableForConsult: true,
  },
];

export const SEEDED_DEMO_CONSULTATIONS = [
  {
    id: "consult-demo-1",
    farmerId: "demo-farmer-1",
    farmerName: "Harpreet Singh Gill",
    farmerState: "Punjab",
    psychiatristId: "demo-psychiatrist-1",
    psychiatristName: "Dr. Ananya Deshmukh",
    preferredSlot: "Tomorrow · 5:00 PM - 5:30 PM",
    language: "Hindi",
    concernTopic: "Unseasonal rain & harvest loan anxiety",
    notes:
      "Rain delayed our wheat harvesting by 10 days and I have been struggling to sleep thinking about KCC repayment.",
    doctorResponse:
      "Confirmed for tomorrow 5:00 PM. We will go through slow evening wind-down steps and practical ways to share loan timelines calmly with your family.",
    status: "scheduled" as const,
  },
  {
    id: "consult-demo-2",
    farmerId: "farmer-ramesh-mp",
    farmerName: "Rameshwar Patidar",
    farmerState: "Madhya Pradesh",
    psychiatristId: "demo-psychiatrist-1",
    psychiatristName: "Dr. Ananya Deshmukh",
    preferredSlot: "Friday · 11:00 AM - 11:30 AM",
    language: "Hindi",
    concernTopic: "Feeling overwhelmed & irritable at home",
    notes:
      "Soybean market prices dropped sharply this week and I feel constant heaviness in my chest. Would appreciate a quiet talk.",
    status: "requested" as const,
  },
];

export const SEEDED_DEMO_TICKETS = [
  {
    id: "ticket-demo-complaint-1",
    userId: "demo-farmer-1",
    category: "complaint" as const,
    subject: "Warehouse Overcharging / Facility Dispute",
    message:
      "Storage godown billed Rs 18/quintal extra for moisture bagging despite agreed Rs 24/quintal/month booking rate. Requesting immediate fee review.",
    priority: "urgent" as const,
    status: "open" as const,
    createdAtIso: "2026-11-22T02:15:00.000Z",
    updatedAtIso: "2026-11-22T02:15:00.000Z",
  },
  {
    id: "ticket-demo-complaint-2",
    userId: "demo-farmer-1",
    category: "complaint" as const,
    subject: "Scheme / Subsidy Application Grievance",
    message:
      "Kharif PMFBY premium receipt was debited from KCC account but policy number has not reflected in district portal for 9 days.",
    priority: "urgent" as const,
    assignedEmployeeId: "demo-support-1",
    assignedEmployeeName: "Vikram Verma",
    employeeReply:
      "Escalated policy UTR number to district crop insurance nodal officer for manual sync within 24 hours.",
    status: "in_review" as const,
    createdAtIso: "2026-11-19T06:40:00.000Z",
    updatedAtIso: "2026-11-21T11:20:00.000Z",
  },
  {
    id: "ticket-demo-1",
    userId: "demo-farmer-1",
    category: "support" as const,
    subject: "Scheme Application Help",
    message:
      "My PM-KISAN Aadhaar e-KYC shows pending even after OTP verification at CSC. Which bank record should I check?",
    priority: "urgent" as const,
    status: "open" as const,
    createdAtIso: "2026-11-21T08:10:00.000Z",
    updatedAtIso: "2026-11-21T08:10:00.000Z",
  },
  {
    id: "ticket-demo-2",
    userId: "farmer-ramesh-mp",
    category: "support" as const,
    subject: "Warehouse Booking Issue",
    message:
      "Need to adjust wheat storage request from 40 quintals to 55 quintals at Malwa Soy & Wheat Godown.",
    priority: "normal" as const,
    assignedEmployeeId: "demo-support-1",
    assignedEmployeeName: "Vikram Verma",
    employeeReply:
      "We coordinated with Malwa Godown — please cancel the pending 40 quintal request and submit a fresh 55 quintal request so capacity stays reserved.",
    status: "in_review" as const,
    createdAtIso: "2026-11-20T05:30:00.000Z",
    updatedAtIso: "2026-11-20T14:00:00.000Z",
  },
  {
    id: "ticket-demo-3",
    userId: "farmer-lakshmi-tn",
    category: "wellbeing" as const,
    subject: "Need local helpline contact",
    message:
      "Looking for Tamil-speaking mental health support helpline hours for our village FPO women growers group.",
    priority: "normal" as const,
    assignedEmployeeId: "demo-support-1",
    assignedEmployeeName: "Vikram Verma",
    employeeReply:
      "Shared Tele-MANAS 14416 (press 4 for Tamil 24x7 counseling) and scheduled a group orientation note with Dr. Kavitha Sundaram.",
    status: "resolved" as const,
    createdAtIso: "2026-11-17T09:15:00.000Z",
    updatedAtIso: "2026-11-18T11:45:00.000Z",
  },
];
