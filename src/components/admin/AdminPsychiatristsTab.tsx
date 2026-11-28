import React from "react";
import { useAuth } from "../../context/AuthContext";

export function AdminPsychiatristsTab() {
  const { psychiatrists, allConsultations } = useAuth();

  return (
    <div className="space-y-6">
      <section className="space-y-3">
        <h2 className="font-display font-semibold text-lg text-[#1B2A20]">
          Registered Mental Health Specialists ({psychiatrists.length})
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {psychiatrists.map((doc) => (
            <div
              key={doc.id}
              className="bg-white rounded-2xl border border-[#2D6A4F]/15 p-5 space-y-1.5"
            >
              <p className="text-xs font-semibold uppercase text-[#2D6A4F]">
                {doc.availableForConsult ? "Available" : "Paused"} · {doc.state}
              </p>
              <h3 className="font-display font-semibold text-base text-[#1B2A20]">
                {doc.name}
              </h3>
              <p className="text-xs font-medium text-[#2D6A4F]">
                {doc.qualification}
              </p>
              <p className="text-xs text-[#4A5A4F]">{doc.specialization}</p>
              <p className="text-xs text-[#4A5A4F]">
                Languages: {doc.languages.join(", ")}
              </p>
            </div>
          ))}
        </div>
      </section>

      <section className="bg-white rounded-2xl border border-[#2D6A4F]/15 p-5 space-y-3">
        <h2 className="font-display font-semibold text-lg text-[#1B2A20]">
          Consultation Logs ({allConsultations.length})
        </h2>
        {allConsultations.length === 0 ? (
          <p className="text-sm text-[#4A5A4F]">No consultations booked yet.</p>
        ) : (
          <div className="divide-y divide-[#2D6A4F]/10">
            {allConsultations.map((c) => (
              <div key={c.id} className="py-3 space-y-1">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="font-semibold text-sm text-[#1B2A20]">
                    {c.farmerName} → {c.psychiatristName}
                  </p>
                  <span className="text-xs font-semibold uppercase text-[#2D6A4F]">
                    {c.status}
                  </span>
                </div>
                <p className="text-xs text-[#4A5A4F]">
                  Topic: {c.concernTopic} · Slot: {c.preferredSlot} ·{" "}
                  {c.language}
                </p>
                {c.doctorResponse && (
                  <p className="text-xs text-[#1B2A20] bg-[#EAF4EE] p-2.5 rounded-lg">
                    Doctor Note: {c.doctorResponse}
                  </p>
                )}
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
