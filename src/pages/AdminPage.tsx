import React, { useMemo, useState } from "react";
import {
  Building2,
  CheckCircle2,
  Headphones,
  Lock,
  Shield,
  Stethoscope,
  Users,
  Warehouse,
} from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { isActiveComplaint } from "../utils/supportTicketStats";
import { AdminCompaniesTab } from "../components/admin/AdminCompaniesTab";
import { AdminOverviewTab } from "../components/admin/AdminOverviewTab";
import { AdminPsychiatristsTab } from "../components/admin/AdminPsychiatristsTab";
import { AdminTicketsTab } from "../components/admin/AdminTicketsTab";
import { AdminUsersTab } from "../components/admin/AdminUsersTab";
import { AdminWarehousesTab } from "../components/admin/AdminWarehousesTab";
import type { AdminTab } from "../components/admin/types";
import { usePageMeta } from "../utils/seo";

export function AdminPage() {
  usePageMeta({
    title: "Admin Portal | BhoomiBandhu",
    description: "Internal BhoomiBandhu administrator console.",
    noIndex: true,
  });
  const { isAdmin, isDemoMode, allUsers, allSupportTickets } = useAuth();

  const [activeTab, setActiveTab] = useState<AdminTab>("overview");
  const [notice, setNotice] = useState("");
  const [errorMsg, setErrorMsg] = useState("");
  const [showCompanyForm, setShowCompanyForm] = useState(false);

  const activeComplaintsCount = useMemo(
    () => allSupportTickets.filter((t) => isActiveComplaint(t)).length,
    [allSupportTickets]
  );

  const roleCounts = useMemo(
    () => ({
      farmer: allUsers.filter((u) => u.role === "farmer").length,
      warehouse_owner: allUsers.filter((u) => u.role === "warehouse_owner")
        .length,
      psychiatrist: allUsers.filter((u) => u.role === "psychiatrist").length,
      support_staff: allUsers.filter((u) => u.role === "support_staff").length,
    }),
    [allUsers]
  );

  if (!isAdmin) {
    return (
      <div className="max-w-lg mx-auto bg-white rounded-2xl border border-[#2D6A4F]/15 p-8 text-center space-y-3">
        <Lock className="w-10 h-10 text-[#2D6A4F] mx-auto" />
        <h1 className="text-xl font-display font-bold text-[#1B2A20]">
          Admin Access Required
        </h1>
        <p className="text-sm text-[#4A5A4F]">
          This section is restricted to verified BhoomiBandhu administrators.
        </p>
      </div>
    );
  }

  const tabs: Array<{
    id: AdminTab;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
  }> = [
    { id: "overview", label: "Overview", icon: Shield },
    { id: "companies", label: "Loan & Insurance Companies", icon: Building2 },
    { id: "users", label: "All Users & Data", icon: Users },
    {
      id: "psychiatrists",
      label: "Psychiatrists & Mental Health",
      icon: Stethoscope,
    },
    { id: "warehouses", label: "Warehouses & Bookings", icon: Warehouse },
    { id: "tickets", label: "Support Tickets", icon: Headphones },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <p className="text-xs font-semibold text-[#2D6A4F]">
            {isDemoMode
              ? "Admin Sandbox Preview"
              : "Live Verified Administrator Console"}
          </p>
          <h1 className="text-2xl md:text-3xl font-display font-bold text-[#1B2A20]">
            Admin Portal Dashboard
          </h1>
          <p className="text-sm text-[#4A5A4F]">
            Manage loan &amp; insurance partner companies, inspect all users and
            data, oversee psychiatrists, warehouses, and support operations.
          </p>
        </div>
      </div>

      {/* Navigation Tabs */}
      <div
        role="tablist"
        aria-label="Admin Portal sections"
        className="flex flex-wrap items-center gap-2"
      >
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setActiveTab(tab.id)}
              className={`min-h-[42px] px-4 rounded-xl text-xs sm:text-sm font-semibold inline-flex items-center gap-2 whitespace-nowrap shrink-0 transition-colors ${
                active
                  ? "bg-[#2D6A4F] text-white"
                  : "bg-white border border-[#2D6A4F]/20 text-[#1B2A20] hover:bg-[#EAF4EE]"
              }`}
            >
              <Icon className="w-4 h-4 shrink-0" />
              <span>
                {tab.label}
                {tab.id === "tickets" && activeComplaintsCount > 0
                  ? ` (${activeComplaintsCount} Priority)`
                  : ""}
              </span>
            </button>
          );
        })}
      </div>

      {notice && (
        <div
          role="status"
          className="p-3.5 rounded-xl bg-[#EAF4EE] border border-[#2D6A4F]/25 text-sm font-medium text-[#1B2A20] flex items-center gap-2"
        >
          <CheckCircle2 className="w-4 h-4 text-[#2D6A4F] shrink-0" />
          <span>{notice}</span>
        </div>
      )}

      {errorMsg && (
        <div
          role="alert"
          className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-sm text-red-800"
        >
          {errorMsg}
        </div>
      )}

      {activeTab === "overview" && (
        <AdminOverviewTab
          roleCounts={roleCounts}
          onSelectTab={setActiveTab}
          onAddCompanyClick={() => {
            setActiveTab("companies");
            setShowCompanyForm(true);
          }}
        />
      )}

      {activeTab === "companies" && (
        <AdminCompaniesTab
          showForm={showCompanyForm}
          onSetShowForm={setShowCompanyForm}
          onNotice={setNotice}
          onError={setErrorMsg}
        />
      )}

      {activeTab === "users" && <AdminUsersTab roleCounts={roleCounts} />}

      {activeTab === "psychiatrists" && <AdminPsychiatristsTab />}

      {activeTab === "warehouses" && <AdminWarehousesTab />}

      {activeTab === "tickets" && (
        <AdminTicketsTab activeComplaintsCount={activeComplaintsCount} />
      )}
    </div>
  );
}
