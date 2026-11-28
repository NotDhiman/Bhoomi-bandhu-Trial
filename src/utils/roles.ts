export type UserRole =
  | "farmer"
  | "warehouse_owner"
  | "psychiatrist"
  | "support_staff";

export type EffectivePortalRole = UserRole | "admin";

export const ADMIN_BOOTSTRAP_EMAIL = "pranav25dhiman1107@gmail.com";

export interface DemoAccountCredential {
  id: string;
  role: UserRole;
  isAdminDemo?: boolean;
  label: string;
  badge: string;
  name: string;
  email: string;
  password: string;
  state: string;
  district: string;
  phone: string;
  landSizeAcres: number;
  primaryCrops: string[];
  specialization?: string;
  qualification?: string;
  department?: string;
  summary: string;
}

export function getRoleDisplayLabel(
  role?: UserRole | null,
  isAdmin?: boolean
): string {
  if (isAdmin) return "Administrator";
  switch (role) {
    case "warehouse_owner":
      return "Warehouse Owner";
    case "psychiatrist":
      return "Psychiatrist";
    case "support_staff":
      return "Support Employee";
    case "farmer":
    default:
      return "Farmer";
  }
}

export function getDefaultRouteForRole(
  role?: UserRole | null,
  isAdmin?: boolean
): string {
  if (isAdmin) return "/admin";
  switch (role) {
    case "psychiatrist":
      return "/psychiatrist";
    case "support_staff":
      return "/support-desk";
    case "warehouse_owner":
    case "farmer":
    default:
      return "/";
  }
}

export const ADMIN_ALLOWED_PREFIXES = [
  "/admin",
  "/psychiatrist",
  "/support-desk",
  "/notifications",
  "/profile",
] as const;

const FARMER_ONLY_PREFIXES = [
  "/schemes",
  "/eligibility",
  "/crop-advisor",
  "/chat",
  "/wellbeing",
  "/services",
] as const;

export function canAccessRoute(
  role: UserRole | undefined | null,
  isAdmin: boolean,
  path: string
): boolean {
  if (isAdmin) {
    return ADMIN_ALLOWED_PREFIXES.some((prefix) => path.startsWith(prefix));
  }
  if (path.startsWith("/admin")) {
    return false;
  }
  if (path.startsWith("/psychiatrist")) {
    return role === "psychiatrist";
  }
  if (path.startsWith("/support-desk")) {
    return role === "support_staff";
  }
  if (path.startsWith("/wellbeing")) {
    return role === "farmer";
  }
  if (
    role === "warehouse_owner" &&
    FARMER_ONLY_PREFIXES.some((prefix) => path.startsWith(prefix))
  ) {
    return false;
  }
  return true;
}

export function isValidRole(value: unknown): value is UserRole {
  return (
    value === "farmer" ||
    value === "warehouse_owner" ||
    value === "psychiatrist" ||
    value === "support_staff"
  );
}
