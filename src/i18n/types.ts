export type LanguageCode =
  | "en"
  | "hi"
  | "gu"
  | "mr"
  | "ur"
  | "pa"
  | "bn"
  | "ta"
  | "kn"
  | "ml"
  | "te";

export interface LanguageOption {
  code: LanguageCode;
  englishName: string;
  nativeName: string;
  shortBadge: string;
}

export const SUPPORTED_LANGUAGES: LanguageOption[] = [
  { code: "en", englishName: "English", nativeName: "English", shortBadge: "EN" },
  { code: "hi", englishName: "Hindi", nativeName: "हिन्दी", shortBadge: "हिं" },
  { code: "gu", englishName: "Gujarati", nativeName: "ગુજરાતી", shortBadge: "ગુ" },
  { code: "mr", englishName: "Marathi", nativeName: "मराठी", shortBadge: "म" },
  { code: "ur", englishName: "Urdu", nativeName: "اردو", shortBadge: "ار" },
  { code: "pa", englishName: "Punjabi", nativeName: "ਪੰਜਾਬੀ", shortBadge: "ਪੰ" },
  { code: "bn", englishName: "Bengali", nativeName: "বাংলা", shortBadge: "বা" },
  { code: "ta", englishName: "Tamil", nativeName: "தமிழ்", shortBadge: "த" },
  { code: "kn", englishName: "Kannada", nativeName: "ಕನ್ನಡ", shortBadge: "ಕ" },
  { code: "ml", englishName: "Malayalam", nativeName: "മലയാളം", shortBadge: "മ" },
  { code: "te", englishName: "Telugu", nativeName: "తెలుగు", shortBadge: "తె" },
];

export const TRANSLATION_KEYS = [
  "nav.dashboard",
  "nav.schemes",
  "nav.eligibility",
  "nav.warehouses",
  "nav.insurance",
  "nav.loans",
  "nav.cropAdvisor",
  "nav.chat",
  "nav.wellbeing",
  "nav.notifications",
  "nav.help",
  "nav.profile",
  "nav.admin",
  "nav.homeTab",
  "nav.servicesTab",
  "nav.chatTab",
  "nav.profileTab",
  "header.howItWorks",
  "header.searchPlaceholder",
  "header.signIn",
  "header.loginSignup",
  "header.logout",
  "header.changeLanguage",
  "header.selectLanguage",
  "dashboard.tagline",
  "dashboard.namaste",
  "dashboard.heroFarmerDesc",
  "dashboard.heroOwnerDesc",
  "dashboard.checkEligibility",
  "dashboard.viewScheme",
  "dashboard.rabiKharif",
  "dashboard.heroRightTitle",
  "dashboard.openCropAdvisor",
  "dashboard.servicesTitle",
  "dashboard.viewAllModules",
  "dashboard.recentActivity",
  "dashboard.askAiTitle",
  "dashboard.askAiDesc",
  "dashboard.startAiChat",
  "dashboard.cardSchemes",
  "dashboard.cardSchemesDesc",
  "dashboard.cardInsurance",
  "dashboard.cardInsuranceDesc",
  "dashboard.cardStorage",
  "dashboard.cardStorageDesc",
  "dashboard.cardLoans",
  "dashboard.cardLoansDesc",
  "dashboard.cardCropAdvisor",
  "dashboard.cardCropAdvisorDesc",
  "dashboard.cardAiChat",
  "dashboard.cardAiChatDesc",
  "dashboard.cardWellbeing",
  "dashboard.cardWellbeingDesc",
  "dashboard.cardHelp",
  "dashboard.cardHelpDesc",
  "services.title",
  "services.subtitle",
  "search.title",
  "search.subtitle",
  "search.placeholder",
  "search.popular",
  "cropAdvisor.title",
  "cropAdvisor.subtitle",
  "cropAdvisor.locationLabel",
  "cropAdvisor.locationPlaceholder",
  "cropAdvisor.fetchBtn",
  "cropAdvisor.fetchingBtn",
  "cropAdvisor.quickRegions",
  "cropAdvisor.optionalSoil",
  "cropAdvisor.checkAnother",
  "cropAdvisor.askAiAboutCrop",
  "chat.title",
  "chat.subtitle",
  "chat.welcome",
  "chat.placeholder",
  "chat.send",
] as const;

export type TranslationKey = (typeof TRANSLATION_KEYS)[number];
export type TranslationDictionary = Record<TranslationKey, string>;
