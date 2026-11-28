import React from "react";
import { Building2, Stethoscope, Users } from "lucide-react";
import { useAuth } from "../../context/AuthContext";
import { SupportTicketStatusWidget } from "../SupportTicketStatusWidget";
import { isActiveComplaint } from "../../utils/supportTicketStats";
import type { AdminTab } from "./types";

interface AdminOverviewTabProps {
  roleCounts: {
    farmer: number;
    warehouse_owner: number;
    psychiatrist: number;
    support_staff: number;
  };
  onSelectTab: (tab: AdminTab) => void;
  onAddCompanyClick: () => void;
}

export function AdminOverviewTab({
  roleCounts,
  onSelectTab,
  onAddCompanyClick,
}: AdminOverviewTabProps) {
  const {
    allUsers,
    partnerCompanies,
    psychiatrists,
    allConsultations,
    warehouses,
    allBookings,
    allSupportTickets,
  } = useAuth();

  const activeComplaintsCount = allSupportTickets.filter((t) =>
    isActiveComplaint(t)
  ).length;

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 lg:grid-cols-3 gap-4">
        <div className="bg-white rounded-2xl border border-[#2D6A4F]/15 p-5">
          <p className="text-xs font-semibold text-[#2D6A4F]">
            Registered Users
          </p>
          <p className="text-2xl font-display font-bold text-[#1B2A20] tabular-nums mt-1">
            {allUsers.length}
          </p>
          <p className="text-xs text-[#4A5A4F] mt-1">
            {roleCounts.farmer} Farmers · {roleCounts.warehouse_owner} Owners ·{" "}
            {roleCounts.psychiatrist} Psychiatrists · {roleCounts.support_staff}{" "}
            Support
          </p>
        </div>

        <div className="bg-white rounded-2xl border border-[#2D6A4F]/15 p-5">
          <p className="text-xs font-semibold text-[#2D6A4F]">
            Loan &amp; Insurance Companies
          </p>
          <p className="text-2xl font-display font-bold text-[#1B2A20] tabular-nums mt-1">
            {partnerCompanies.length}
          </p>
          <p className="text-xs text-[#4A5A4F] mt-1">
            {partnerCompanies.filter((c) => c.category === "loan").length} Loan ·{" "}
            {partnerCompanies.filter((c) => c.category === "insurance").length}{" "}
            Insurance
          </p>
        </div>

        <div className="bg-white rounded-2xl border border-[#2D6A4F]/15 p-5">
          <p className="text-xs font-semibold text-[#2D6A4F]">
            Psychiatrists &amp; Care
          </p>
          <p className="text-2xl font-display font-bold text-[#1B2A20] tabular-nums mt-1">
            {psychiatrists.length} Specialists
          </p>
          <p className="text-xs text-[#4A5A4F] mt-1">
            {allConsultations.length} consultation records
          </p>
        </div>

        <div className="bg-white rounded-2xl border border-[#2D6A4F]/15 p-5">
          <p className="text-xs font-semibold text-[#2D6A4F]">
            Active Warehouses
          </p>
          <p className="text-2xl font-display font-bold text-[#1B2A20] tabular-nums mt-1">
            {warehouses.length}
          </p>
          <p className="text-xs text-[#4A5A4F] mt-1">
            {allBookings.length} total storage bookings
          </p>
        </div>

        <div
          className={`rounded-2xl p-5 border ${
            activeComplaintsCount > 0
              ? "bg-red-50/50 border-2 border-red-300"
              : "bg-white border-[#2D6A4F]/15"
          }`}
        >
          <p
            className={`text-xs font-semibold ${
              activeComplaintsCount > 0 ? "text-red-800" : "text-[#2D6A4F]"
            }`}
          >
            Open Tickets &amp; Complaints
          </p>
          <p className="text-2xl font-display font-bold text-[#1B2A20] tabular-nums mt-1">
            {allSupportTickets.filter((t) => t.status !== "resolved").length}
          </p>
          <p className="text-xs text-[#4A5A4F] mt-1">
            {activeComplaintsCount > 0 ? (
              <span className="font-semibold text-red-800">
                {activeComplaintsCount} priority complaint
                {activeComplaintsCount > 1 ? "s" : ""} active ·{" "}
              </span>
            ) : null}
            {allSupportTickets.length} total logged
          </p>
        </div>
      </div>

      <SupportTicketStatusWidget
        tickets={allSupportTickets}
        onInspectTickets={() => onSelectTab("tickets")}
      />

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <button
          type="button"
          onClick={onAddCompanyClick}
          className="p-5 rounded-2xl bg-[#EAF4EE] border border-[#2D6A4F]/20 text-left hover:border-[#2D6A4F] transition-colors space-y-1.5"
        >
          <Building2 className="w-5 h-5 text-[#2D6A4F]" />
          <p className="font-display font-semibold text-base text-[#1B2A20]">
            + Add Loan / Insurance Company
          </p>
          <p className="text-xs text-[#4A5A4F]">
            Publish new banks or crop insurance companies to farmer portals.
          </p>
        </button>

        <button
          type="button"
          onClick={() => onSelectTab("users")}
          className="p-5 rounded-2xl bg-white border border-[#2D6A4F]/15 text-left hover:border-[#2D6A4F] transition-colors space-y-1.5"
        >
          <Users className="w-5 h-5 text-[#2D6A4F]" />
          <p className="font-display font-semibold text-base text-[#1B2A20]">
            Inspect Users &amp; Data
          </p>
          <p className="text-xs text-[#4A5A4F]">
            View farmers, warehouse owners, psychiatrists &amp; support staff.
          </p>
        </button>

        <button
          type="button"
          onClick={() => onSelectTab("psychiatrists")}
          className="p-5 rounded-2xl bg-white border border-[#2D6A4F]/15 text-left hover:border-[#2D6A4F] transition-colors space-y-1.5"
        >
          <Stethoscope className="w-5 h-5 text-[#2D6A4F]" />
          <p className="font-display font-semibold text-base text-[#1B2A20]">
            Psychiatrist &amp; Mental Health Data
          </p>
          <p className="text-xs text-[#4A5A4F]">
            Monitor specialist availability and consultation sessions.
          </p>
        </button>
      </div>
    </div>
  );
}
