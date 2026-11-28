import React, { useMemo, useState } from "react";
import { AlertTriangle, CheckCircle2, Flag } from "lucide-react";
import { useAuth } from "../../context/AuthContext";
import {
  isActiveComplaint,
  isComplaintTicket,
  prioritizeSupportTickets,
} from "../../utils/supportTicketStats";

interface AdminTicketsTabProps {
  activeComplaintsCount: number;
}

export function AdminTicketsTab({
  activeComplaintsCount,
}: AdminTicketsTabProps) {
  const { allSupportTickets, updateSupportTicket } = useAuth();
  const [ticketFilter, setTicketFilter] = useState<"all" | "complaints">(
    "all"
  );

  const prioritizedAdminTickets = useMemo(() => {
    const base =
      ticketFilter === "complaints"
        ? allSupportTickets.filter((t) => isComplaintTicket(t))
        : allSupportTickets;
    return prioritizeSupportTickets(base);
  }, [allSupportTickets, ticketFilter]);

  return (
    <section className="bg-white rounded-2xl border border-[#2D6A4F]/15 p-5 space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="font-display font-semibold text-lg text-[#1B2A20]">
            Complaints, Support &amp; Well-Being Requests (
            {prioritizedAdminTickets.length})
          </h2>
          <p className="text-xs text-[#4A5A4F]">
            Active complaints are automatically highlighted and sorted to the
            top for priority handling.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setTicketFilter("all")}
            className={`min-h-[36px] px-3.5 rounded-xl text-xs font-semibold transition-colors ${
              ticketFilter === "all"
                ? "bg-[#2D6A4F] text-white"
                : "bg-[#FAF8F3] border border-[#2D6A4F]/20 text-[#1B2A20]"
            }`}
          >
            All ({allSupportTickets.length})
          </button>
          <button
            type="button"
            onClick={() => setTicketFilter("complaints")}
            className={`min-h-[36px] px-3.5 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 transition-colors ${
              ticketFilter === "complaints"
                ? "bg-red-700 text-white"
                : "bg-red-50 border border-red-200 text-red-800 hover:bg-red-100"
            }`}
          >
            <Flag className="w-3.5 h-3.5" />
            <span>
              Complaints (
              {allSupportTickets.filter((t) => isComplaintTicket(t)).length})
            </span>
          </button>
        </div>
      </div>

      {activeComplaintsCount > 0 && (
        <div className="rounded-xl bg-red-50 border border-red-200 p-3.5 flex items-center gap-2.5 text-xs font-semibold text-red-900">
          <AlertTriangle className="w-4 h-4 text-red-700 shrink-0" />
          <span>
            {activeComplaintsCount} Active Priority Complaint
            {activeComplaintsCount > 1 ? "s" : ""} highlighted below ahead of
            general requests.
          </span>
        </div>
      )}

      {prioritizedAdminTickets.length === 0 ? (
        <p className="text-sm text-[#4A5A4F]">No matching tickets found.</p>
      ) : (
        <div className="space-y-3">
          {prioritizedAdminTickets.map((t) => {
            const isComplaint = isComplaintTicket(t);
            const activeComplaint = isActiveComplaint(t);
            return (
              <div
                key={t.id}
                className={`p-4 rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                  activeComplaint
                    ? "bg-red-50/55 border-2 border-red-300"
                    : "bg-[#FAF8F3]/60 border border-[#2D6A4F]/15"
                }`}
              >
                <div className="space-y-1">
                  {activeComplaint && (
                    <p className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide text-red-800">
                      <AlertTriangle className="w-3.5 h-3.5 text-red-700 shrink-0" />
                      <span>High Priority Complaint · Action Needed</span>
                    </p>
                  )}
                  <p
                    className={`text-xs font-semibold uppercase ${
                      activeComplaint ? "text-red-800" : "text-[#2D6A4F]"
                    }`}
                  >
                    {isComplaint ? "Complaint" : t.category} ·{" "}
                    {t.status.replace("_", " ")}
                    {t.priority === "urgent" ? " · Urgent" : ""}
                    {t.assignedEmployeeName
                      ? ` · Assigned: ${t.assignedEmployeeName}`
                      : ""}
                  </p>
                  <p className="font-semibold text-sm text-[#1B2A20]">
                    {t.subject}
                  </p>
                  <p className="text-xs text-[#4A5A4F]">{t.message}</p>
                  {t.employeeReply && (
                    <p className="text-xs text-[#1B2A20] bg-[#EAF4EE] px-2.5 py-1.5 rounded-lg mt-1">
                      Reply: {t.employeeReply}
                    </p>
                  )}
                </div>
                {t.status !== "resolved" && (
                  <button
                    type="button"
                    onClick={() =>
                      updateSupportTicket({
                        ticketId: t.id,
                        status: "resolved",
                        claimTicket: !t.assignedEmployeeId,
                        employeeReply:
                          t.employeeReply || "Resolved by BhoomiBandhu Admin.",
                      })
                    }
                    className={`min-h-[38px] px-4 rounded-xl text-white text-xs font-semibold inline-flex items-center gap-1.5 self-start sm:self-auto shrink-0 ${
                      activeComplaint
                        ? "bg-red-700 hover:bg-red-800"
                        : "bg-[#2D6A4F] hover:bg-[#24553F]"
                    }`}
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>
                      {activeComplaint ? "Resolve Complaint" : "Mark Resolved"}
                    </span>
                  </button>
                )}
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
