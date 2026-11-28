import React, { useMemo, useState } from "react";
import {
  Landmark,
  PauseCircle,
  PlayCircle,
  Plus,
  Shield,
  Trash2,
} from "lucide-react";
import { useAuth } from "../../context/AuthContext";
import { getSafeExternalUrl } from "../../utils/safeUrl";

interface AdminCompaniesTabProps {
  showForm: boolean;
  onSetShowForm: React.Dispatch<React.SetStateAction<boolean>>;
  onNotice: (msg: string) => void;
  onError: (msg: string) => void;
}

export function AdminCompaniesTab({
  showForm,
  onSetShowForm,
  onNotice,
  onError,
}: AdminCompaniesTabProps) {
  const {
    partnerCompanies,
    addPartnerCompany,
    togglePartnerCompanyStatus,
    deletePartnerCompany,
  } = useAuth();

  const [companyFilter, setCompanyFilter] = useState<
    "all" | "loan" | "insurance"
  >("all");
  const [compName, setCompName] = useState("");
  const [compCategory, setCompCategory] = useState<"loan" | "insurance">(
    "loan"
  );
  const [compRate, setCompRate] = useState("");
  const [compLimit, setCompLimit] = useState("");
  const [compEligibility, setCompEligibility] = useState("");
  const [compHelpline, setCompHelpline] = useState("");
  const [compWebsite, setCompWebsite] = useState("");
  const [compSaving, setCompSaving] = useState(false);

  const filteredCompanies = useMemo(() => {
    return partnerCompanies.filter(
      (c) => companyFilter === "all" || c.category === companyFilter
    );
  }, [partnerCompanies, companyFilter]);

  const handleAddCompany = async (e: React.FormEvent) => {
    e.preventDefault();
    onError("");
    onNotice("");
    if (
      compName.trim().length < 2 ||
      compRate.trim().length < 2 ||
      compLimit.trim().length < 2 ||
      compEligibility.trim().length < 2 ||
      compHelpline.trim().length < 2
    ) {
      onError(
        "Please fill in Company Name, Rate/Premium, Coverage/Limit, Eligibility, and Helpline."
      );
      return;
    }
    const rawWebsite = compWebsite.trim();
    const safeWebsite = rawWebsite ? getSafeExternalUrl(rawWebsite) : undefined;
    if (rawWebsite && !safeWebsite) {
      onError(
        "Official Portal URL must be a valid http:// or https:// web address."
      );
      return;
    }

    setCompSaving(true);
    try {
      await addPartnerCompany({
        name: compName.trim(),
        category: compCategory,
        interestOrPremium: compRate.trim(),
        coverageOrLimit: compLimit.trim(),
        eligibilitySummary: compEligibility.trim(),
        contactHelpline: compHelpline.trim(),
        websiteUrl: safeWebsite || undefined,
      });
      onNotice(
        `Added ${compName.trim()} (${compCategory}) to live partner directory.`
      );
      setCompName("");
      setCompRate("");
      setCompLimit("");
      setCompEligibility("");
      setCompHelpline("");
      setCompWebsite("");
      onSetShowForm(false);
    } catch (err) {
      onError(
        err instanceof Error ? err.message : "Could not add partner company."
      );
    } finally {
      setCompSaving(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          {(["all", "loan", "insurance"] as const).map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCompanyFilter(cat)}
              className={`min-h-[38px] px-4 rounded-xl text-xs font-semibold capitalize transition-colors ${
                companyFilter === cat
                  ? "bg-[#2D6A4F] text-white"
                  : "bg-white border border-[#2D6A4F]/20 text-[#1B2A20]"
              }`}
            >
              {cat === "all" ? "All Companies" : `${cat} Providers`}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={() => onSetShowForm((prev) => !prev)}
          className="min-h-[44px] px-5 rounded-xl bg-[#E9A23B] hover:bg-[#DC9428] text-[#1B2A20] font-semibold text-sm inline-flex items-center gap-2 self-start sm:self-auto"
        >
          <Plus className="w-4 h-4" />
          <span>
            {showForm ? "Close Form" : "Add Loan / Insurance Company"}
          </span>
        </button>
      </div>

      {showForm && (
        <form
          onSubmit={handleAddCompany}
          className="bg-white rounded-2xl border border-[#2D6A4F]/20 p-5 md:p-6 space-y-4"
        >
          <h2 className="font-display font-semibold text-lg text-[#1B2A20]">
            Register Partner Loan or Crop Insurance Company
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="comp-name"
                className="block text-xs font-semibold mb-1"
              >
                Company / Bank Name
              </label>
              <input
                id="comp-name"
                type="text"
                value={compName}
                onChange={(e) => setCompName(e.target.value)}
                placeholder="e.g. HDFC Agro Crop Shield"
                className="w-full h-11 px-3.5 rounded-xl bg-[#FAF8F3] border border-[#2D6A4F]/25 text-sm"
              />
            </div>
            <div>
              <label
                htmlFor="comp-category"
                className="block text-xs font-semibold mb-1"
              >
                Category
              </label>
              <select
                id="comp-category"
                value={compCategory}
                onChange={(e) =>
                  setCompCategory(e.target.value as "loan" | "insurance")
                }
                className="w-full h-11 px-3.5 rounded-xl bg-[#FAF8F3] border border-[#2D6A4F]/25 text-sm"
              >
                <option value="loan">Agricultural Loan Company</option>
                <option value="insurance">Crop Insurance Company</option>
              </select>
            </div>
            <div>
              <label
                htmlFor="comp-rate"
                className="block text-xs font-semibold mb-1"
              >
                Interest Rate / Farmer Premium Share
              </label>
              <input
                id="comp-rate"
                type="text"
                value={compRate}
                onChange={(e) => setCompRate(e.target.value)}
                placeholder="e.g. 4% effective p.a. or 2% Kharif"
                className="w-full h-11 px-3.5 rounded-xl bg-[#FAF8F3] border border-[#2D6A4F]/25 text-sm"
              />
            </div>
            <div>
              <label
                htmlFor="comp-limit"
                className="block text-xs font-semibold mb-1"
              >
                Coverage / Loan Limit
              </label>
              <input
                id="comp-limit"
                type="text"
                value={compLimit}
                onChange={(e) => setCompLimit(e.target.value)}
                placeholder="e.g. Up to Rs. 5,00,000"
                className="w-full h-11 px-3.5 rounded-xl bg-[#FAF8F3] border border-[#2D6A4F]/25 text-sm"
              />
            </div>
            <div>
              <label
                htmlFor="comp-helpline"
                className="block text-xs font-semibold mb-1"
              >
                Toll-Free / Helpline
              </label>
              <input
                id="comp-helpline"
                type="text"
                value={compHelpline}
                onChange={(e) => setCompHelpline(e.target.value)}
                placeholder="e.g. 1800-200-4455"
                className="w-full h-11 px-3.5 rounded-xl bg-[#FAF8F3] border border-[#2D6A4F]/25 text-sm"
              />
            </div>
            <div>
              <label
                htmlFor="comp-website"
                className="block text-xs font-semibold mb-1"
              >
                Official Portal URL (optional)
              </label>
              <input
                id="comp-website"
                type="url"
                value={compWebsite}
                onChange={(e) => setCompWebsite(e.target.value)}
                placeholder="https://..."
                className="w-full h-11 px-3.5 rounded-xl bg-[#FAF8F3] border border-[#2D6A4F]/25 text-sm"
              />
            </div>
          </div>
          <div>
            <label
              htmlFor="comp-eligibility"
              className="block text-xs font-semibold mb-1"
            >
              Eligibility Summary
            </label>
            <textarea
              id="comp-eligibility"
              rows={2}
              value={compEligibility}
              onChange={(e) => setCompEligibility(e.target.value)}
              placeholder="Who can apply and what crops/documents are supported..."
              className="w-full p-3 rounded-xl bg-[#FAF8F3] border border-[#2D6A4F]/25 text-sm"
            />
          </div>
          <button
            type="submit"
            disabled={compSaving}
            className="min-h-[44px] px-6 rounded-xl bg-[#2D6A4F] hover:bg-[#23543E] text-white font-semibold text-sm"
          >
            {compSaving ? "Publishing..." : "Publish Partner Company"}
          </button>
        </form>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {filteredCompanies.map((c) => (
          <div
            key={c.id}
            className="bg-white rounded-2xl border border-[#2D6A4F]/15 p-5 flex flex-col justify-between gap-4"
          >
            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold uppercase text-[#2D6A4F] inline-flex items-center gap-1">
                  {c.category === "loan" ? (
                    <Landmark className="w-3.5 h-3.5" />
                  ) : (
                    <Shield className="w-3.5 h-3.5" />
                  )}
                  {c.category}
                </span>
                <span
                  className={`text-xs font-semibold uppercase ${
                    c.status === "active" ? "text-[#2D6A4F]" : "text-amber-700"
                  }`}
                >
                  {c.status}
                </span>
              </div>
              <h3 className="font-display font-semibold text-base text-[#1B2A20]">
                {c.name}
              </h3>
              <p className="text-xs font-medium text-[#1B2A20]">
                Rate / Premium: {c.interestOrPremium}
              </p>
              <p className="text-xs text-[#4A5A4F]">
                Coverage / Limit: {c.coverageOrLimit}
              </p>
              <p className="text-xs text-[#4A5A4F]">{c.eligibilitySummary}</p>
              <p className="text-xs font-mono text-[#2D6A4F]">
                Helpline: {c.contactHelpline}
              </p>
            </div>

            <div className="flex items-center gap-2 pt-2 border-t border-[#2D6A4F]/10">
              <button
                type="button"
                onClick={() =>
                  togglePartnerCompanyStatus(
                    c.id,
                    c.status === "active" ? "paused" : "active"
                  )
                }
                className="min-h-[38px] px-3 rounded-xl border border-[#2D6A4F]/25 text-xs font-semibold text-[#2D6A4F] hover:bg-[#EAF4EE] inline-flex items-center gap-1.5"
              >
                {c.status === "active" ? (
                  <>
                    <PauseCircle className="w-3.5 h-3.5" />
                    <span>Pause</span>
                  </>
                ) : (
                  <>
                    <PlayCircle className="w-3.5 h-3.5" />
                    <span>Activate</span>
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={() => deletePartnerCompany(c.id)}
                className="min-h-[38px] px-3 rounded-xl border border-red-200 text-xs font-semibold text-red-700 hover:bg-red-50 inline-flex items-center gap-1.5"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Remove</span>
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
