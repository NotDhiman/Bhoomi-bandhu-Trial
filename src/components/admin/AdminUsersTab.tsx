import React, { useMemo, useState } from "react";
import { Eye, Search, Users } from "lucide-react";
import { useAuth, type UserProfileData } from "../../context/AuthContext";
import { getRoleDisplayLabel, type UserRole } from "../../utils/roles";

interface AdminUsersTabProps {
  roleCounts: {
    farmer: number;
    warehouse_owner: number;
    psychiatrist: number;
    support_staff: number;
  };
}

export function AdminUsersTab({ roleCounts }: AdminUsersTabProps) {
  const {
    allUsers,
    warehouses,
    allBookings,
    allConsultations,
    allSupportTickets,
    adminUpdateUserRole,
  } = useAuth();

  const [userSearch, setUserSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState<"all" | UserRole>("all");
  const [inspectedUser, setInspectedUser] = useState<UserProfileData | null>(
    null
  );

  const filteredUsers = useMemo(() => {
    const q = userSearch.trim().toLowerCase();
    return allUsers.filter((u) => {
      if (roleFilter !== "all" && u.role !== roleFilter) return false;
      if (!q) return true;
      return (
        u.name.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        u.state.toLowerCase().includes(q) ||
        u.district.toLowerCase().includes(q)
      );
    });
  }, [allUsers, userSearch, roleFilter]);

  const inspectedUserWarehouses = inspectedUser
    ? warehouses.filter((w) => w.ownerId === inspectedUser.uid)
    : [];
  const inspectedUserBookings = inspectedUser
    ? allBookings.filter(
        (b) =>
          b.farmerId === inspectedUser.uid ||
          b.warehouseOwnerId === inspectedUser.uid
      )
    : [];
  const inspectedUserConsults = inspectedUser
    ? allConsultations.filter(
        (c) =>
          c.farmerId === inspectedUser.uid ||
          c.psychiatristId === inspectedUser.uid
      )
    : [];
  const inspectedUserTickets = inspectedUser
    ? allSupportTickets.filter((t) => t.userId === inspectedUser.uid)
    : [];

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      <div className="lg:col-span-7 space-y-4">
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-[#4A5A4F] absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={userSearch}
              onChange={(e) => setUserSearch(e.target.value)}
              placeholder="Search user name, email, or state..."
              className="w-full h-11 pl-10 pr-4 rounded-xl bg-white border border-[#2D6A4F]/20 text-sm"
            />
          </div>
          <select
            aria-label="Filter users by role"
            value={roleFilter}
            onChange={(e) =>
              setRoleFilter(e.target.value as "all" | UserRole)
            }
            className="h-11 px-3.5 rounded-xl bg-white border border-[#2D6A4F]/20 text-sm font-medium"
          >
            <option value="all">All Roles ({allUsers.length})</option>
            <option value="farmer">Farmers ({roleCounts.farmer})</option>
            <option value="warehouse_owner">
              Warehouse Owners ({roleCounts.warehouse_owner})
            </option>
            <option value="psychiatrist">
              Psychiatrists ({roleCounts.psychiatrist})
            </option>
            <option value="support_staff">
              Support Employees ({roleCounts.support_staff})
            </option>
          </select>
        </div>

        <div className="bg-white rounded-2xl border border-[#2D6A4F]/15 divide-y divide-[#2D6A4F]/10">
          {filteredUsers.length === 0 ? (
            <p className="p-6 text-sm text-[#4A5A4F]">
              No user accounts matched this filter.
            </p>
          ) : (
            filteredUsers.map((u) => (
              <div
                key={u.uid}
                className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <p className="text-xs font-semibold uppercase text-[#2D6A4F]">
                    {getRoleDisplayLabel(u.role, false)} · {u.state}
                  </p>
                  <p className="font-semibold text-sm text-[#1B2A20] truncate">
                    {u.name}
                  </p>
                  <p className="text-xs text-[#4A5A4F] truncate">{u.email}</p>
                </div>
                <button
                  type="button"
                  onClick={() => setInspectedUser(u)}
                  className="min-h-[38px] px-3.5 rounded-xl border border-[#2D6A4F]/25 text-xs font-semibold text-[#2D6A4F] hover:bg-[#EAF4EE] inline-flex items-center gap-1.5 shrink-0 self-start sm:self-auto"
                >
                  <Eye className="w-3.5 h-3.5" />
                  <span>Inspect Data</span>
                </button>
              </div>
            ))
          )}
        </div>
      </div>

      <aside className="lg:col-span-5 bg-white rounded-2xl border border-[#2D6A4F]/15 p-5 space-y-4">
        {!inspectedUser ? (
          <div className="py-8 text-center space-y-2">
            <Users className="w-8 h-8 text-[#2D6A4F] mx-auto" />
            <p className="font-display font-semibold text-base text-[#1B2A20]">
              User Data Inspector
            </p>
            <p className="text-xs text-[#4A5A4F]">
              Select any Farmer, Warehouse Owner, Psychiatrist, or Support
              Employee on the left to inspect their profile, role, bookings,
              consultations, and tickets.
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="border-b border-[#2D6A4F]/10 pb-3">
              <p className="text-xs font-semibold uppercase text-[#2D6A4F]">
                {getRoleDisplayLabel(inspectedUser.role, false)}
              </p>
              <h2 className="font-display font-bold text-lg text-[#1B2A20]">
                {inspectedUser.name}
              </h2>
              <p className="text-xs text-[#4A5A4F] break-all">
                {inspectedUser.email}
              </p>
            </div>

            <div className="text-xs space-y-1.5 text-[#4A5A4F]">
              <p>
                <strong className="text-[#1B2A20]">Phone:</strong>{" "}
                {inspectedUser.phone || "Not set"}
              </p>
              <p>
                <strong className="text-[#1B2A20]">Location:</strong>{" "}
                {inspectedUser.district ? `${inspectedUser.district}, ` : ""}
                {inspectedUser.state}
              </p>
              {inspectedUser.role === "farmer" && (
                <>
                  <p>
                    <strong className="text-[#1B2A20]">Land Holding:</strong>{" "}
                    {inspectedUser.landSizeAcres} acres
                  </p>
                  <p>
                    <strong className="text-[#1B2A20]">Crops:</strong>{" "}
                    {inspectedUser.primaryCrops.join(", ") || "Not listed"}
                  </p>
                </>
              )}
              {inspectedUser.role === "psychiatrist" && (
                <>
                  <p>
                    <strong className="text-[#1B2A20]">Qualification:</strong>{" "}
                    {inspectedUser.qualification || "MD Psychiatry"}
                  </p>
                  <p>
                    <strong className="text-[#1B2A20]">Specialization:</strong>{" "}
                    {inspectedUser.specialization || "Rural Mental Health"}
                  </p>
                </>
              )}
              {inspectedUser.role === "support_staff" && (
                <p>
                  <strong className="text-[#1B2A20]">Department:</strong>{" "}
                  {inspectedUser.department || "Support Operations"}
                </p>
              )}
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#1B2A20] mb-1">
                Assign Role
              </label>
              <select
                value={inspectedUser.role}
                onChange={(e) => {
                  const nextRole = e.target.value as UserRole;
                  adminUpdateUserRole(inspectedUser.uid, nextRole);
                  setInspectedUser({ ...inspectedUser, role: nextRole });
                }}
                className="w-full h-10 px-3 rounded-xl bg-[#FAF8F3] border border-[#2D6A4F]/25 text-xs font-semibold"
              >
                <option value="farmer">Farmer</option>
                <option value="warehouse_owner">Warehouse Owner</option>
                <option value="psychiatrist">Psychiatrist</option>
                <option value="support_staff">Company Support Employee</option>
              </select>
            </div>

            <div className="space-y-2 pt-2 border-t border-[#2D6A4F]/10 text-xs">
              <p className="font-semibold text-[#2D6A4F]">
                Linked Activity Records
              </p>
              <p className="text-[#4A5A4F]">
                Warehouses owned:{" "}
                <strong className="text-[#1B2A20]">
                  {inspectedUserWarehouses.length}
                </strong>
              </p>
              <p className="text-[#4A5A4F]">
                Storage bookings:{" "}
                <strong className="text-[#1B2A20]">
                  {inspectedUserBookings.length}
                </strong>
              </p>
              <p className="text-[#4A5A4F]">
                Psychiatrist consultations:{" "}
                <strong className="text-[#1B2A20]">
                  {inspectedUserConsults.length}
                </strong>
              </p>
              <p className="text-[#4A5A4F]">
                Support tickets:{" "}
                <strong className="text-[#1B2A20]">
                  {inspectedUserTickets.length}
                </strong>
              </p>
            </div>
          </div>
        )}
      </aside>
    </div>
  );
}
