import React from "react";
import { useAuth } from "../../context/AuthContext";

export function AdminWarehousesTab() {
  const { warehouses, allBookings, updateBookingStatus } = useAuth();

  return (
    <div className="space-y-6">
      <section className="space-y-3">
        <h2 className="font-display font-semibold text-lg text-[#1B2A20]">
          Warehouse Directory ({warehouses.length})
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {warehouses.map((w) => (
            <div
              key={w.id}
              className="bg-white rounded-2xl border border-[#2D6A4F]/15 p-5 space-y-1"
            >
              <p className="text-xs font-semibold uppercase text-[#2D6A4F]">
                {w.status} · Owner ID: {w.ownerId}
              </p>
              <h3 className="font-display font-semibold text-base text-[#1B2A20]">
                {w.name}
              </h3>
              <p className="text-xs text-[#4A5A4F]">{w.cityState}</p>
              <p className="text-sm font-medium text-[#1B2A20] tabular-nums pt-1">
                {w.availableCapacityMt} / {w.totalCapacityMt} MT free · Rs.{" "}
                {w.pricePerQuintalMonth}/quintal/mo
              </p>
            </div>
          ))}
        </div>
      </section>

      <section className="bg-white rounded-2xl border border-[#2D6A4F]/15 p-5 space-y-3">
        <h2 className="font-display font-semibold text-lg text-[#1B2A20]">
          Storage Bookings ({allBookings.length})
        </h2>
        {allBookings.length === 0 ? (
          <p className="text-sm text-[#4A5A4F]">
            No storage bookings submitted yet.
          </p>
        ) : (
          <div className="divide-y divide-[#2D6A4F]/10">
            {allBookings.map((b) => (
              <div
                key={b.id}
                className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
              >
                <div>
                  <p className="font-semibold text-sm text-[#1B2A20]">
                    {b.farmerName} → {b.warehouseName} ({b.quantity} {b.unit}{" "}
                    {b.cropType})
                  </p>
                  <p className="text-xs text-[#4A5A4F] tabular-nums">
                    Start {b.startDate} · {b.durationMonths} mo · Rs.{" "}
                    {b.estimatedCostInr.toLocaleString("en-IN")} · Status:{" "}
                    <strong className="uppercase text-[#2D6A4F]">
                      {b.status}
                    </strong>
                  </p>
                </div>
                {b.status === "pending" && (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => updateBookingStatus(b.id, "approved")}
                      className="min-h-[36px] px-3 rounded-xl bg-[#2D6A4F] text-white text-xs font-semibold"
                    >
                      Approve
                    </button>
                    <button
                      type="button"
                      onClick={() => updateBookingStatus(b.id, "rejected")}
                      className="min-h-[36px] px-3 rounded-xl border border-red-200 text-red-700 text-xs font-semibold"
                    >
                      Decline
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
