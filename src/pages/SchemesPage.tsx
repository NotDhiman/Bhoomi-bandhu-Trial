import React, { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  BookOpen,
  BookmarkCheck,
  ChevronRight,
  FileCheck2,
  Search,
} from "lucide-react";
import { SCHEMES_DATA, type SchemeItem } from "../data/bhoomiData";
import { useAuth } from "../context/AuthContext";
import { useLanguage } from "../context/LanguageContext";
import { usePageMeta } from "../utils/seo";

const CATEGORIES: Array<"All" | SchemeItem["category"]> = [
  "All",
  "Income Support",
  "Crop Insurance",
  "Soil & Inputs",
  "Loan & Credit",
  "Equipment & Irrigation",
];

function getSchemeTheme(category: SchemeItem["category"]) {
  switch (category) {
    case "Income Support":
      return {
        border: "border-l-emerald-500",
        pill: "bg-emerald-100 text-emerald-800",
        iconBg: "bg-emerald-100 text-emerald-700",
        highlight: "bg-emerald-50 text-emerald-900 border-emerald-200",
      };
    case "Crop Insurance":
      return {
        border: "border-l-sky-500",
        pill: "bg-sky-100 text-sky-800",
        iconBg: "bg-sky-100 text-sky-700",
        highlight: "bg-sky-50 text-sky-900 border-sky-200",
      };
    case "Soil & Inputs":
      return {
        border: "border-l-teal-500",
        pill: "bg-teal-100 text-teal-800",
        iconBg: "bg-teal-100 text-teal-700",
        highlight: "bg-teal-50 text-teal-900 border-teal-200",
      };
    case "Loan & Credit":
      return {
        border: "border-l-amber-500",
        pill: "bg-amber-100 text-amber-900",
        iconBg: "bg-amber-100 text-amber-700",
        highlight: "bg-amber-50 text-amber-900 border-amber-200",
      };
    case "Equipment & Irrigation":
      return {
        border: "border-l-orange-500",
        pill: "bg-orange-100 text-orange-900",
        iconBg: "bg-orange-100 text-orange-700",
        highlight: "bg-orange-50 text-orange-900 border-orange-200",
      };
    default:
      return {
        border: "border-l-[#2D6A4F]",
        pill: "bg-[#EAF4EE] text-[#2D6A4F]",
        iconBg: "bg-[#EAF4EE] text-[#2D6A4F]",
        highlight: "bg-[#EAF4EE] text-[#1B4332] border-[#2D6A4F]/20",
      };
  }
}

export function SchemesPage() {
  usePageMeta({
    title: "Government Schemes for Farmers | BhoomiBandhu",
    description:
      "Browse central and state government agricultural schemes including PM-KISAN, PMFBY, Soil Health Card, and irrigation subsidies.",
    canonicalPath: "/schemes",
  });
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState<
    "All" | SchemeItem["category"]
  >("All");
  const { isSchemeSaved } = useAuth();
  const { t } = useLanguage();

  const filteredSchemes = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return SCHEMES_DATA.filter((scheme) => {
      const catMatch =
        selectedCategory === "All" || scheme.category === selectedCategory;
      if (!catMatch) return false;
      if (!q) return true;
      return (
        scheme.name.toLowerCase().includes(q) ||
        scheme.shortName.toLowerCase().includes(q) ||
        scheme.summary.toLowerCase().includes(q) ||
        scheme.category.toLowerCase().includes(q) ||
        scheme.benefitHighlight.toLowerCase().includes(q)
      );
    });
  }, [searchQuery, selectedCategory]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl md:text-3xl font-display font-bold text-[#1B2A20]">
            {t("schemes.title")}
          </h1>
          <p className="text-sm text-[#4A5A4F] mt-1">
            {t("schemes.subtitle")}
          </p>
        </div>

        <Link
          to="/eligibility"
          className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[#E9A23B] hover:bg-[#DC9428] text-[#1B2A20] font-semibold text-sm inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap shrink-0"
        >
          <FileCheck2 className="w-4 h-4" />
          <span>{t("schemes.checkEligibility")}</span>
        </Link>
      </div>

      {/* Search + Category Filter Chips */}
      <div className="space-y-3">
        <div className="relative">
          <label htmlFor="schemes-search-input" className="sr-only">
            {t("schemes.searchPlaceholder")}
          </label>
          <Search className="w-5 h-5 text-[#4A5A4F] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            id="schemes-search-input"
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={t("schemes.searchPlaceholder")}
            className="w-full h-12 pl-11 pr-4 rounded-xl bg-white border border-[#2D6A4F]/20 text-base text-[#1B2A20] focus:outline-none focus:ring-2 focus:ring-[#2D6A4F]/30"
          />
        </div>

        <div className="flex items-center gap-2 overflow-x-auto pb-1">
          {CATEGORIES.map((category) => (
            <button
              key={category}
              type="button"
              onClick={() => setSelectedCategory(category)}
              className={`min-h-[40px] px-4 py-1.5 rounded-xl text-sm font-medium whitespace-nowrap shrink-0 transition-colors ${
                selectedCategory === category
                  ? "bg-[#2D6A4F] text-white"
                  : "bg-white border border-[#2D6A4F]/25 text-[#1B2A20] hover:bg-[#EAF4EE]"
              }`}
            >
              {category === "All" ? t("schemes.allCategory") : category}
            </button>
          ))}
        </div>
      </div>

      {/* Schemes List */}
      {filteredSchemes.length === 0 ? (
        <div className="bg-white rounded-2xl border border-[#2D6A4F]/15 p-8 text-center space-y-2">
          <p className="font-semibold text-[#1B2A20]">
            {t("schemes.emptyTitle")}
          </p>
          <button
            type="button"
            onClick={() => {
              setSearchQuery("");
              setSelectedCategory("All");
            }}
            className="text-sm font-semibold text-[#2D6A4F] hover:underline"
          >
            {t("schemes.resetFilters")}
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filteredSchemes.map((scheme) => {
            const saved = isSchemeSaved(scheme.id);
            const theme = getSchemeTheme(scheme.category);
            return (
              <Link
                key={scheme.id}
                to={`/schemes/${scheme.id}`}
                className={`group bg-white rounded-2xl border border-[#2D6A4F]/12 border-l-4 ${theme.border} p-5 shadow-xs hover:shadow-lg transition-all duration-300 ease-out hover:-translate-y-1 flex items-start justify-between gap-4`}
              >
                <div className="flex items-start gap-3.5 min-w-0">
                  <div
                    className={`w-11 h-11 rounded-2xl flex items-center justify-center shrink-0 transition-transform duration-300 group-hover:scale-110 ${theme.iconBg}`}
                  >
                    <BookOpen className="w-5 h-5" />
                  </div>
                  <div className="space-y-2 min-w-0">
                    <div className="flex flex-wrap items-center gap-2 text-xs font-semibold">
                      <span className={`px-2.5 py-0.5 rounded-full ${theme.pill}`}>
                        {scheme.category}
                      </span>
                      {saved && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#EAF4EE] text-[#1E4D38]">
                          <BookmarkCheck className="w-3.5 h-3.5" />
                          {t("schemes.savedBadge")}
                        </span>
                      )}
                    </div>
                    <h2 className="font-display font-bold text-base md:text-lg text-[#1B2A20]">
                      {scheme.name}
                    </h2>
                    <p className="text-sm text-[#4A5A4F] line-clamp-2 leading-relaxed">
                      {scheme.summary}
                    </p>
                    <div className="pt-0.5">
                      <span
                        className={`inline-flex items-center px-3 py-1 rounded-full text-xs font-bold border ${theme.highlight}`}
                      >
                        {scheme.benefitHighlight}
                      </span>
                    </div>
                  </div>
                </div>
                <ChevronRight className="w-5 h-5 text-[#2D6A4F] shrink-0 mt-1 transition-transform duration-200 group-hover:translate-x-0.5" />
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
