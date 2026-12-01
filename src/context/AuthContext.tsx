import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import {
  deleteApp,
  initializeApp,
} from "firebase/app";
import {
  createUserWithEmailAndPassword,
  getAuth,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  updatePassword,
  updateProfile,
  type User,
} from "firebase/auth";
import {
  doc,
  getDoc,
  onSnapshot,
  serverTimestamp,
  setDoc,
  updateDoc,
} from "firebase/firestore";
import firebaseConfig from "../../firebase-applet-config.json";
import {
  auth,
  db,
  googleProvider,
  handleFirestoreError,
  OperationType,
} from "../firebase";
import {
  SEEDED_DEMO_BOOKINGS,
  SEEDED_DEMO_CONSULTATIONS,
  SEEDED_DEMO_TICKETS,
  SEEDED_PARTNER_COMPANIES,
  SEEDED_PSYCHIATRISTS,
  SEEDED_WAREHOUSES,
  type PartnerCompanyItem,
  type PsychiatristProfileItem,
  type SchemeItem,
  type WarehouseItem,
} from "../data/bhoomiData";
import {
  ADMIN_BOOTSTRAP_EMAIL,
  isValidRole,
  type DemoAccountCredential,
  type UserRole,
} from "../utils/roles";
import {
  buildNoReplyAccessEmail,
  validateEmployeeProvisionInput,
  validateFirstLoginPasswordChange,
} from "../utils/employeeAccess";
import {
  createLocalAuthRecord,
  normalizeAuthEmail,
  sanitizePublicSignupRole,
  toSessionCredential,
  verifyLocalAuthRecord,
  type StoredLocalAuthRecord,
} from "../utils/appAuth";
import {
  normalizePsychiatristSettings,
  validatePsychiatristSettings,
  type PsychiatristSettingsPayload,
} from "../utils/psychiatristSettings";
import { validateWarehouseUpdateInput } from "../utils/warehouseDashboard";
import { getSafeExternalUrl } from "../utils/safeUrl";

// Re-export domain types for backward compatibility across the app
export type { UserRole } from "../utils/roles";
export type {
  UserProfileData,
  SupportEmployeeRecord,
  AutomatedMailRecord,
  SavedSchemeRecord,
  NotificationRecord,
} from "../services/userService";
export type { BookingRecord } from "../services/warehouseService";
export type { SupportTicketRecord } from "../services/ticketService";
export type { ConsultationRecord } from "../services/wellbeingService";

// Service imports
import {
  type BookingRecord,
  readStoredDemoWarehouses,
  writeStoredDemoWarehouses,
  subscribeWarehouses,
  subscribeUserBookings,
  subscribeOwnerBookings,
  subscribeAllBookings,
  createWarehouseBookingFirestore,
  updateBookingStatusFirestore,
  createWarehouseListingFirestore,
  updateWarehouseListingFirestore,
} from "../services/warehouseService";
import {
  type SupportTicketRecord,
  subscribeUserTickets,
  subscribeStaffTickets,
  submitSupportTicketFirestore,
  updateSupportTicketFirestore,
} from "../services/ticketService";
import {
  type ConsultationRecord,
  readPsychPrefsMap,
  writePsychPrefsMap,
  subscribePsychiatrists,
  subscribeUserConsultations,
  subscribePsychiatristRequests,
  subscribeAllConsultations,
  bookPsychiatristSessionFirestore,
  updateConsultationStatusFirestore,
  savePsychiatristProfileFirestore,
} from "../services/wellbeingService";
import {
  type UserProfileData,
  type SupportEmployeeRecord,
  type AutomatedMailRecord,
  type SavedSchemeRecord,
  type NotificationRecord,
  readStoredLocalUsers,
  writeStoredLocalUsers,
  subscribeAllUsers,
  subscribeSupportEmployees,
  subscribeMailOutbox,
  subscribeUserNotifications,
  subscribeSavedSchemes,
  subscribePartnerCompanies,
  updateUserProfileFirestore,
  adminUpdateUserRoleFirestore,
  markNotificationReadFirestore,
  saveSchemeFirestore,
  deleteSavedSchemeFirestore,
  addPartnerCompanyFirestore,
  togglePartnerCompanyStatusFirestore,
  deletePartnerCompanyFirestore,
  createSupportEmployeeFirestore,
} from "../services/userService";

export interface AuthUserSummary {
  uid: string;
  email: string;
  displayName: string;
  emailVerified: boolean;
  isDemoSession?: boolean;
}

interface AuthContextValue {
  user: AuthUserSummary | null;
  profile: UserProfileData | null;
  authReady: boolean;
  isAdmin: boolean;
  isDemoMode: boolean;
  savedSchemes: SavedSchemeRecord[];
  bookings: BookingRecord[];
  ownerIncomingBookings: BookingRecord[];
  warehouses: WarehouseItem[];
  partnerCompanies: PartnerCompanyItem[];
  psychiatrists: PsychiatristProfileItem[];
  consultations: ConsultationRecord[];
  psychiatristRequests: ConsultationRecord[];
  notifications: NotificationRecord[];
  supportTickets: SupportTicketRecord[];
  allSupportTickets: SupportTicketRecord[];
  allUsers: UserProfileData[];
  allBookings: BookingRecord[];
  allConsultations: ConsultationRecord[];
  supportEmployees: SupportEmployeeRecord[];
  mailOutbox: AutomatedMailRecord[];
  signInWithGoogle: (
    preferredRole?: UserRole,
    preferredState?: string,
    preferredDistrict?: string
  ) => Promise<void>;
  signUpWithEmail: (params: {
    name: string;
    email: string;
    password: string;
    role: UserRole;
    state?: string;
    district?: string;
    specialization?: string;
    qualification?: string;
    department?: string;
  }) => Promise<void>;
  logInWithEmail: (email: string, password: string) => Promise<void>;
  resetPassword: (email: string) => Promise<void>;
  logOut: () => Promise<void>;
  updateUserProfile: (updates: Partial<UserProfileData>) => Promise<void>;
  toggleSaveScheme: (scheme: SchemeItem) => Promise<boolean>;
  isSchemeSaved: (schemeId: string) => boolean;
  createWarehouseBooking: (payload: {
    warehouse: WarehouseItem;
    cropType: string;
    quantity: number;
    unit: "kg" | "quintal" | "ton";
    startDate: string;
    durationMonths: number;
    estimatedCostInr: number;
    notes: string;
  }) => Promise<void>;
  updateBookingStatus: (
    bookingId: string,
    status: "approved" | "rejected" | "cancelled"
  ) => Promise<void>;
  createWarehouseListing: (payload: {
    name: string;
    cityState: string;
    totalCapacityMt: number;
    availableCapacityMt: number;
    pricePerQuintalMonth: number;
    facilities: string[];
    description: string;
  }) => Promise<void>;
  updateWarehouseListing: (payload: {
    warehouseId: string;
    availableCapacityMt: number;
    pricePerQuintalMonth: number;
    status: "active" | "paused";
  }) => Promise<void>;
  submitSupportTicket: (payload: {
    category: "support" | "complaint" | "wellbeing";
    subject: string;
    message: string;
    priority?: "normal" | "urgent";
  }) => Promise<void>;
  updateSupportTicket: (payload: {
    ticketId: string;
    status: "open" | "in_review" | "resolved";
    employeeReply?: string;
    priority?: "normal" | "urgent";
    claimTicket?: boolean;
  }) => Promise<void>;
  bookPsychiatristSession: (payload: {
    psychiatrist: PsychiatristProfileItem;
    preferredSlot: string;
    language: string;
    concernTopic: string;
    notes: string;
  }) => Promise<void>;
  updateConsultationStatus: (payload: {
    consultationId: string;
    status: "scheduled" | "completed" | "cancelled";
    doctorResponse?: string;
  }) => Promise<void>;
  togglePsychiatristAvailability: (available: boolean) => Promise<void>;
  updatePsychiatristSettings: (
    payload: PsychiatristSettingsPayload
  ) => Promise<void>;
  addPartnerCompany: (payload: {
    name: string;
    category: "loan" | "insurance";
    interestOrPremium: string;
    coverageOrLimit: string;
    eligibilitySummary: string;
    contactHelpline: string;
    websiteUrl?: string;
  }) => Promise<void>;
  togglePartnerCompanyStatus: (
    companyId: string,
    nextStatus: "active" | "paused"
  ) => Promise<void>;
  deletePartnerCompany: (companyId: string) => Promise<void>;
  adminUpdateUserRole: (uid: string, nextRole: UserRole) => Promise<void>;
  markNotificationRead: (notifId: string) => Promise<void>;
  provisionSupportEmployee: (payload: {
    name: string;
    email: string;
    department?: string;
    tempPassword: string;
  }) => Promise<{
    employee: SupportEmployeeRecord;
    emailRecord: AutomatedMailRecord;
  }>;
  completeFirstLoginPasswordChange: (payload: {
    newPassword: string;
    confirmPassword: string;
  }) => Promise<void>;
  getAuthToken: (forceRefresh?: boolean) => Promise<string | null>;
  getAuthHeaders: (forceRefresh?: boolean) => Promise<Record<string, string>>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

function sanitizeStr(val: string, maxLen: number): string {
  return val.trim().slice(0, maxLen);
}

function buildInitialDemoUsers(): UserProfileData[] {
  return [
    {
      uid: "farmer-ramesh-mp",
      name: "Rameshwar Patidar",
      email: "rameshwar.patidar@example.in",
      role: "farmer",
      phone: "+91 98261 22410",
      state: "Madhya Pradesh",
      district: "Indore",
      landSizeAcres: 5.5,
      primaryCrops: ["Soybean", "Wheat"],
      notificationsEnabled: true,
    },
    {
      uid: "farmer-lakshmi-tn",
      name: "Lakshmi Narayanan",
      email: "lakshmi.fpo@example.in",
      role: "farmer",
      phone: "+91 94430 88211",
      state: "Tamil Nadu",
      district: "Thanjavur",
      landSizeAcres: 3.0,
      primaryCrops: ["Paddy", "Groundnut"],
      notificationsEnabled: true,
    },
    {
      uid: "psych-harjinder",
      name: "Dr. Harjinder Singh Brar",
      email: "dr.harjinder@bhoomibandhu.in",
      role: "psychiatrist",
      phone: "+91 98155 60122",
      state: "Punjab",
      district: "Chandigarh",
      landSizeAcres: 0,
      primaryCrops: [],
      specialization: "Harvest Burnout, Sleep Recovery & Stress Resilience",
      qualification: "MD Psychiatry, PGIMER Chandigarh",
      availableForConsult: true,
      notificationsEnabled: true,
    },
  ];
}

const ACTIVE_SESSION_KEY = "bhoomi_active_session_v1";
const LOCAL_ACCOUNTS_KEY = "bhoomi_local_accounts_v1";

function readStoredSession(): DemoAccountCredential | null {
  try {
    const raw = window.localStorage.getItem(ACTIVE_SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as DemoAccountCredential;
    return parsed?.id && parsed?.email ? parsed : null;
  } catch {
    return null;
  }
}

function writeStoredSession(cred: DemoAccountCredential | null) {
  try {
    if (!cred) {
      window.localStorage.removeItem(ACTIVE_SESSION_KEY);
      return;
    }
    window.localStorage.setItem(
      ACTIVE_SESSION_KEY,
      JSON.stringify({ ...cred, password: "" })
    );
  } catch {
    // ignore storage quota errors
  }
}

function readLocalAuthRecords(): StoredLocalAuthRecord[] {
  try {
    const raw = window.localStorage.getItem(LOCAL_ACCOUNTS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed) ? (parsed as StoredLocalAuthRecord[]) : [];
  } catch {
    return [];
  }
}

function writeLocalAuthRecords(records: StoredLocalAuthRecord[]) {
  try {
    window.localStorage.setItem(LOCAL_ACCOUNTS_KEY, JSON.stringify(records));
  } catch {
    // ignore storage quota errors
  }
}

async function parseAuthApiJson<T>(
  res: Response,
  fallbackError: string
): Promise<{ data: T | null; errorText: string | null }> {
  const raw = await res.text().catch(() => "");
  let parsed: (T & { error?: string; message?: string }) | null = null;
  if (raw) {
    try {
      parsed = JSON.parse(raw) as T & { error?: string; message?: string };
    } catch {
      parsed = null;
    }
  }
  if (!res.ok) {
    const serverMsg =
      parsed?.error ||
      parsed?.message ||
      (raw && !raw.trim().startsWith("<") ? raw.trim().slice(0, 180) : "") ||
      `${fallbackError} (HTTP ${res.status})`;
    return { data: parsed, errorText: serverMsg };
  }
  if (!parsed) {
    return {
      data: null,
      errorText: `Unexpected server response (HTTP ${res.status}).`,
    };
  }
  return { data: parsed, errorText: null };
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [demoAccount, setDemoAccountState] =
    useState<DemoAccountCredential | null>(() => readStoredSession());
  const setDemoAccount = (
    next:
      | DemoAccountCredential
      | null
      | ((prev: DemoAccountCredential | null) => DemoAccountCredential | null)
  ) => {
    setDemoAccountState((prev) => {
      const resolved = typeof next === "function" ? next(prev) : next;
      writeStoredSession(resolved);
      return resolved;
    });
  };
  const [profile, setProfile] = useState<UserProfileData | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [firebaseAdmin, setFirebaseAdmin] = useState(false);
  const pendingGoogleRoleRef = useRef<UserRole>("farmer");
  const pendingGoogleStateRef = useRef<string>("");
  const pendingGoogleDistrictRef = useRef<string>("");
  const serverSessionTokenRef = useRef<string | null>(
    typeof window !== "undefined"
      ? window.localStorage.getItem("bhoomi_session_token_v1")
      : null
  );

  const getAuthToken = useCallback(
    async (forceRefresh = false): Promise<string | null> => {
      const activeFbUser = auth.currentUser ?? firebaseUser;
      if (activeFbUser) {
        try {
          const idToken = await activeFbUser.getIdToken(forceRefresh);
          if (idToken) return idToken;
        } catch {
          // Fall back to serverSessionTokenRef if available
        }
      }
      if (serverSessionTokenRef.current) {
        return serverSessionTokenRef.current;
      }
      const stored =
        typeof window !== "undefined"
          ? window.localStorage.getItem("bhoomi_session_token_v1")
          : null;
      if (stored) {
        serverSessionTokenRef.current = stored;
        return stored;
      }
      return null;
    },
    [firebaseUser]
  );

  const getAuthHeaders = useCallback(
    async (forceRefresh = true): Promise<Record<string, string>> => {
      const token = await getAuthToken(forceRefresh);
      return token ? { Authorization: `Bearer ${token}` } : {};
    },
    [getAuthToken]
  );

  // Live Firestore collections
  const [savedSchemes, setSavedSchemes] = useState<SavedSchemeRecord[]>([]);
  const [bookings, setBookings] = useState<BookingRecord[]>([]);
  const [ownerIncomingBookings, setOwnerIncomingBookings] = useState<
    BookingRecord[]
  >([]);
  const [firestoreWarehouses, setFirestoreWarehouses] = useState<
    WarehouseItem[]
  >([]);
  const [firestoreCompanies, setFirestoreCompanies] = useState<
    PartnerCompanyItem[]
  >([]);
  const [firestorePsychiatrists, setFirestorePsychiatrists] = useState<
    PsychiatristProfileItem[]
  >([]);
  const [farmerConsultations, setFarmerConsultations] = useState<
    ConsultationRecord[]
  >([]);
  const [psychiatristRequests, setPsychiatristRequests] = useState<
    ConsultationRecord[]
  >([]);
  const [notifications, setNotifications] = useState<NotificationRecord[]>([]);
  const [supportTickets, setSupportTickets] = useState<SupportTicketRecord[]>(
    []
  );
  const [staffTickets, setStaffTickets] = useState<SupportTicketRecord[]>([]);
  const [adminUsers, setAdminUsers] = useState<UserProfileData[]>([]);
  const [adminBookings, setAdminBookings] = useState<BookingRecord[]>([]);
  const [adminConsultations, setAdminConsultations] = useState<
    ConsultationRecord[]
  >([]);
  const [adminSupportEmployees, setAdminSupportEmployees] = useState<
    SupportEmployeeRecord[]
  >([]);
  const [adminMailOutbox, setAdminMailOutbox] = useState<AutomatedMailRecord[]>(
    []
  );

  // Interactive Sandbox State (persists across role switches and reloads in the same browser)
  const [demoUsers, setDemoUsers] = useState<UserProfileData[]>(() => {
    const base = buildInitialDemoUsers();
    const persisted = readStoredLocalUsers();
    const merged = [...persisted];
    for (const b of base) {
      if (!merged.some((u) => u.uid === b.uid)) {
        merged.push(b);
      }
    }
    return merged;
  });
  const [demoProvisionedAccounts, setDemoProvisionedAccounts] = useState<
    DemoAccountCredential[]
  >([]);
  const [demoSupportEmployees, setDemoSupportEmployees] = useState<
    SupportEmployeeRecord[]
  >([]);
  const [demoMailOutbox, setDemoMailOutbox] = useState<AutomatedMailRecord[]>(
    []
  );
  const [demoCompanies, setDemoCompanies] = useState<PartnerCompanyItem[]>(
    () => SEEDED_PARTNER_COMPANIES
  );
  const [demoPsychiatrists, setDemoPsychiatrists] = useState<
    PsychiatristProfileItem[]
  >(() => SEEDED_PSYCHIATRISTS);
  const [demoConsultations, setDemoConsultations] = useState<
    ConsultationRecord[]
  >(() => SEEDED_DEMO_CONSULTATIONS);
  const [demoTickets, setDemoTickets] = useState<SupportTicketRecord[]>(
    () => SEEDED_DEMO_TICKETS
  );
  const [demoBookings, setDemoBookings] = useState<BookingRecord[]>(
    () => SEEDED_DEMO_BOOKINGS
  );
  const [demoWarehouses, setDemoWarehouses] = useState<WarehouseItem[]>(() =>
    readStoredDemoWarehouses()
  );
  const [demoSavedSchemes, setDemoSavedSchemes] = useState<SavedSchemeRecord[]>(
    [
      {
        id: "saved-demo-1",
        userId: "demo-farmer-1",
        schemeId: "pm-kisan",
        schemeName: "Pradhan Mantri Kisan Samman Nidhi (PM-KISAN)",
        category: "Income Support",
      },
    ]
  );
  const [demoNotifications, setDemoNotifications] = useState<
    NotificationRecord[]
  >([
    {
      id: "notif-demo-1",
      userId: "demo-farmer-1",
      category: "system",
      title: "Welcome to BhoomiBandhu",
      description:
        "Explore government schemes, live crop weather advice, and confidential psychiatrist consultations.",
      read: false,
    },
  ]);

  const isDemoMode = demoAccount !== null && !firebaseUser;
  const isAdmin = firebaseAdmin;

  const user: AuthUserSummary | null = useMemo(() => {
    if (firebaseUser) {
      return {
        uid: firebaseUser.uid,
        email: firebaseUser.email || "",
        displayName: firebaseUser.displayName || "",
        emailVerified: firebaseUser.emailVerified,
        isDemoSession: false,
      };
    }
    if (demoAccount) {
      return {
        uid: demoAccount.id,
        email: demoAccount.email,
        displayName: demoAccount.name,
        emailVerified: true,
        isDemoSession: true,
      };
    }
    return null;
  }, [firebaseUser, demoAccount]);

  // Public non-PII listeners (warehouses, partner companies, psychiatrists)
  useEffect(() => {
    const unsubWh = subscribeWarehouses(db, setFirestoreWarehouses);
    const unsubCompanies = subscribePartnerCompanies(db, setFirestoreCompanies);
    const unsubPsych = subscribePsychiatrists(db, setFirestorePsychiatrists);

    return () => {
      unsubWh();
      unsubCompanies();
      unsubPsych();
    };
  }, []);

  // Auth listener
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (fbUser) => {
      setFirebaseUser(fbUser);
      if (!fbUser) {
        setFirebaseAdmin(false);
        setSavedSchemes([]);
        setBookings([]);
        setOwnerIncomingBookings([]);
        setFarmerConsultations([]);
        setPsychiatristRequests([]);
        setNotifications([]);
        setSupportTickets([]);
        setStaffTickets([]);
        setAdminUsers([]);
        setAdminBookings([]);
        setAdminConsultations([]);
        setAdminSupportEmployees([]);
        setAdminMailOutbox([]);
        setAuthReady(true);
        return;
      }

      // Firebase login supersedes demo session
      setDemoAccount(null);

      const isBootstrapAdmin =
        fbUser.emailVerified && fbUser.email === ADMIN_BOOTSTRAP_EMAIL;
      let adminDocExists = false;
      try {
        const adminSnap = await getDoc(doc(db, "admins", fbUser.uid));
        adminDocExists = adminSnap.exists();
      } catch {
        adminDocExists = false;
      }
      setFirebaseAdmin(isBootstrapAdmin || adminDocExists);

      try {
        const userRef = doc(db, "users", fbUser.uid);
        const snap = await getDoc(userRef);
        if (!snap.exists()) {
          const fallbackName =
            fbUser.displayName?.trim() ||
            fbUser.email?.split("@")[0] ||
            "Kisan Friend";
          const chosenRole = pendingGoogleRoleRef.current;
          const safeRole: UserRole =
            chosenRole === "warehouse_owner" || chosenRole === "psychiatrist"
              ? chosenRole
              : "farmer";
          await setDoc(userRef, {
            uid: fbUser.uid,
            name: sanitizeStr(fallbackName, 100),
            email: sanitizeStr(fbUser.email || "user@bhoomibandhu.in", 160),
            role: safeRole,
            phone: "",
            state: sanitizeStr(pendingGoogleStateRef.current || "", 80),
            district: sanitizeStr(pendingGoogleDistrictRef.current || "", 80),
            landSizeAcres: safeRole === "farmer" ? 2.5 : 0,
            primaryCrops: safeRole === "farmer" ? ["Wheat", "Paddy"] : [],
            ...(safeRole === "psychiatrist"
              ? { availableForConsult: true }
              : {}),
            notificationsEnabled: true,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
      } catch (err) {
        console.warn("Profile init notice:", err);
      }

      setAuthReady(true);
    });

    return () => unsub();
  }, []);

  const effectiveProfile: UserProfileData | null = useMemo(() => {
    if (isDemoMode && demoAccount) {
      if (demoAccount.isAdminDemo) {
        return {
          uid: demoAccount.id,
          name: demoAccount.name,
          email: demoAccount.email,
          role: "farmer",
          phone: demoAccount.phone,
          state: demoAccount.state,
          district: demoAccount.district,
          landSizeAcres: 0,
          primaryCrops: [],
          department: demoAccount.department,
          notificationsEnabled: true,
        };
      }
      const found = demoUsers.find((u) => u.uid === demoAccount.id);
      if (found) return found;
      return {
        uid: demoAccount.id,
        name: demoAccount.name,
        email: demoAccount.email,
        role: demoAccount.role,
        phone: demoAccount.phone,
        state: demoAccount.state,
        district: demoAccount.district,
        landSizeAcres: demoAccount.landSizeAcres,
        primaryCrops: demoAccount.primaryCrops,
        specialization: demoAccount.specialization,
        qualification: demoAccount.qualification,
        department: demoAccount.department,
        availableForConsult: demoAccount.role === "psychiatrist" ? true : undefined,
        notificationsEnabled: true,
      };
    }
    return profile;
  }, [isDemoMode, demoAccount, demoUsers, profile]);

  // User-scoped Firestore listeners (strictly when signed into Firebase)
  useEffect(() => {
    if (!authReady || !firebaseUser) return;

    const unsubProfile = onSnapshot(
      doc(db, "users", firebaseUser.uid),
      (snap) => {
        if (snap.exists()) {
          const d = snap.data();
          const roleVal: UserRole = isValidRole(d.role) ? d.role : "farmer";
          setProfile({
            uid: String(d.uid || firebaseUser.uid),
            name: String(d.name || firebaseUser.displayName || "Farmer"),
            email: String(d.email || firebaseUser.email || ""),
            role: roleVal,
            phone: String(d.phone || ""),
            state: String(d.state || ""),
            district: String(d.district || ""),
            landSizeAcres: Number(d.landSizeAcres ?? 2.5),
            primaryCrops: Array.isArray(d.primaryCrops)
              ? d.primaryCrops.map(String)
              : [],
            specialization: d.specialization
              ? String(d.specialization)
              : undefined,
            qualification: d.qualification
              ? String(d.qualification)
              : undefined,
            department: d.department ? String(d.department) : undefined,
            availableForConsult:
              typeof d.availableForConsult === "boolean"
                ? d.availableForConsult
                : undefined,
            notificationsEnabled: d.notificationsEnabled !== false,
            mustChangePassword: Boolean(d.mustChangePassword),
          });
        }
      },
      (err) =>
        handleFirestoreError(
          err,
          OperationType.GET,
          `users/${firebaseUser.uid}`
        )
    );

    const unsubSaved = subscribeSavedSchemes(
      db,
      firebaseUser.uid,
      setSavedSchemes
    );
    const unsubBookings = subscribeUserBookings(
      db,
      firebaseUser.uid,
      setBookings
    );
    const unsubOwnerBookings = subscribeOwnerBookings(
      db,
      firebaseUser.uid,
      setOwnerIncomingBookings
    );
    const unsubConsultations = subscribeUserConsultations(
      db,
      firebaseUser.uid,
      setFarmerConsultations
    );
    const unsubPsychRequests = subscribePsychiatristRequests(
      db,
      firebaseUser.uid,
      setPsychiatristRequests
    );
    const unsubNotifs = subscribeUserNotifications(
      db,
      firebaseUser.uid,
      setNotifications
    );
    const unsubTickets = subscribeUserTickets(
      db,
      firebaseUser.uid,
      setSupportTickets
    );

    return () => {
      unsubProfile();
      unsubSaved();
      unsubBookings();
      unsubOwnerBookings();
      unsubConsultations();
      unsubPsychRequests();
      unsubNotifs();
      unsubTickets();
    };
  }, [authReady, firebaseUser]);

  // Role-elevated Firebase listeners (Support Staff & Admin)
  useEffect(() => {
    if (!authReady || !firebaseUser) return;
    const isStaff = profile?.role === "support_staff";
    const unsubs: Array<() => void> = [];

    if (firebaseAdmin || isStaff) {
      unsubs.push(subscribeStaffTickets(db, setStaffTickets));
    } else {
      setStaffTickets([]);
    }

    if (firebaseAdmin) {
      unsubs.push(subscribeAllUsers(db, setAdminUsers));
      unsubs.push(subscribeSupportEmployees(db, setAdminSupportEmployees));
      unsubs.push(subscribeMailOutbox(db, setAdminMailOutbox));
      unsubs.push(subscribeAllBookings(db, setAdminBookings));
      unsubs.push(subscribeAllConsultations(db, setAdminConsultations));
    } else {
      setAdminUsers([]);
      setAdminBookings([]);
      setAdminConsultations([]);
      setAdminSupportEmployees([]);
      setAdminMailOutbox([]);
    }

    return () => {
      for (const u of unsubs) u();
    };
  }, [authReady, firebaseUser, firebaseAdmin, profile?.role]);

  // Merged lists for UI
  const warehouses = useMemo(() => {
    const merged = isDemoMode
      ? [...demoWarehouses]
      : [...firestoreWarehouses];
    for (const seeded of SEEDED_WAREHOUSES) {
      if (!merged.some((w) => w.id === seeded.id)) {
        merged.push(seeded);
      }
    }
    return merged;
  }, [isDemoMode, demoWarehouses, firestoreWarehouses]);

  const partnerCompanies = useMemo(() => {
    if (isDemoMode) return demoCompanies;
    const merged = [...firestoreCompanies];
    for (const seeded of SEEDED_PARTNER_COMPANIES) {
      if (!merged.some((c) => c.id === seeded.id)) {
        merged.push(seeded);
      }
    }
    return merged;
  }, [isDemoMode, demoCompanies, firestoreCompanies]);

  const psychiatrists = useMemo(() => {
    const prefsMap = readPsychPrefsMap();
    const applyPrefs = (item: PsychiatristProfileItem): PsychiatristProfileItem => {
      const saved = prefsMap[item.userId] || prefsMap[item.id];
      return saved ? { ...item, ...saved } : item;
    };
    if (isDemoMode) return demoPsychiatrists.map(applyPrefs);
    const merged = [...firestorePsychiatrists];
    for (const seeded of SEEDED_PSYCHIATRISTS) {
      if (!merged.some((p) => p.id === seeded.id)) {
        merged.push(seeded);
      }
    }
    return merged.map(applyPrefs);
  }, [isDemoMode, demoPsychiatrists, firestorePsychiatrists]);

  const effectiveSavedSchemes = isDemoMode
    ? demoSavedSchemes.filter((s) => s.userId === user?.uid)
    : savedSchemes;

  const effectiveBookings = isDemoMode
    ? demoBookings.filter((b) => b.farmerId === user?.uid)
    : bookings;

  const effectiveOwnerBookings = isDemoMode
    ? demoBookings.filter((b) => b.warehouseOwnerId === user?.uid)
    : ownerIncomingBookings;

  const effectiveConsultations = isDemoMode
    ? demoConsultations.filter((c) => c.farmerId === user?.uid)
    : farmerConsultations;

  const effectivePsychRequests = isDemoMode
    ? demoConsultations.filter((c) => c.psychiatristId === user?.uid)
    : psychiatristRequests;

  const effectiveNotifications = isDemoMode
    ? demoNotifications.filter((n) => n.userId === user?.uid)
    : notifications;

  const effectiveSupportTickets = isDemoMode
    ? demoTickets.filter((t) => t.userId === user?.uid)
    : supportTickets;

  const effectiveAllSupportTickets = isDemoMode ? demoTickets : staffTickets;
  const effectiveAllUsers = isDemoMode ? demoUsers : adminUsers;
  const effectiveAllBookings = isDemoMode ? demoBookings : adminBookings;
  const effectiveAllConsultations = isDemoMode
    ? demoConsultations
    : adminConsultations;

  const effectiveSupportEmployees = useMemo(() => {
    if (isDemoMode) return demoSupportEmployees;
    const merged = [...adminSupportEmployees];
    for (const u of adminUsers) {
      if (
        u.role === "support_staff" &&
        !merged.some(
          (emp) =>
            emp.uid === u.uid ||
            emp.email.toLowerCase() === u.email.toLowerCase()
        )
      ) {
        merged.push({
          id: u.uid,
          uid: u.uid,
          name: u.name,
          email: u.email,
          department: u.department || "Farmer Help & Operations Desk",
          status: u.mustChangePassword ? "pending_first_login" : "active",
          mustChangePassword: Boolean(u.mustChangePassword),
          emailDeliveryStatus: "sent",
          createdBy: "admin",
          createdAtLabel: "Directory User",
        });
      }
    }
    return merged;
  }, [isDemoMode, demoSupportEmployees, adminSupportEmployees, adminUsers]);

  const effectiveMailOutbox = isDemoMode ? demoMailOutbox : adminMailOutbox;

  const isOperationNotAllowed = (err: unknown): boolean => {
    const code =
      typeof err === "object" && err !== null && "code" in err
        ? String((err as { code?: unknown }).code || "")
        : "";
    const msg = err instanceof Error ? err.message : String(err);
    return (
      code.includes("auth/operation-not-allowed") ||
      msg.includes("auth/operation-not-allowed")
    );
  };

  // Auth methods
  const signInWithGoogle = async (
    preferredRole: UserRole = "farmer",
    preferredState = "",
    preferredDistrict = ""
  ) => {
    setDemoAccount(null);
    const safeRole: UserRole =
      preferredRole === "warehouse_owner" || preferredRole === "psychiatrist"
        ? preferredRole
        : "farmer";
    const cleanState = sanitizeStr(preferredState, 80);
    const cleanDistrict = sanitizeStr(preferredDistrict, 80);
    pendingGoogleRoleRef.current = safeRole;
    pendingGoogleStateRef.current = cleanState;
    pendingGoogleDistrictRef.current = cleanDistrict;
    const cred = await signInWithPopup(auth, googleProvider);
    const displayName = sanitizeStr(
      cred.user.displayName || cred.user.email?.split("@")[0] || "Kisan Friend",
      100
    );

    try {
      const idToken = await cred.user.getIdToken();
      if (idToken) {
        const syncRes = await fetch("/api/auth/sync-google", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${idToken}`,
          },
          body: JSON.stringify({
            name: displayName,
            role: safeRole,
            state: cleanState,
            district: cleanDistrict,
          }),
        });
        if (syncRes.ok) {
          const syncData = (await syncRes.json()) as { sessionToken?: string };
          if (typeof syncData.sessionToken === "string" && syncData.sessionToken) {
            serverSessionTokenRef.current = syncData.sessionToken;
            if (typeof window !== "undefined") {
              window.localStorage.setItem(
                "bhoomi_session_token_v1",
                syncData.sessionToken
              );
            }
          }
        }
      }
    } catch {
      // Non-blocking PostgreSQL sync; Firebase Auth session remains active
    }

    const userRef = doc(db, "users", cred.user.uid);
    const snap = await getDoc(userRef);
    if (!snap.exists()) {
      await setDoc(userRef, {
        uid: cred.user.uid,
        name: displayName,
        email: sanitizeStr(cred.user.email || "", 160),
        role: safeRole,
        phone: "",
        state: cleanState,
        district: cleanDistrict,
        landSizeAcres: safeRole === "farmer" ? 2.5 : 0,
        primaryCrops: safeRole === "farmer" ? ["Wheat"] : [],
        ...(safeRole === "psychiatrist" ? { availableForConsult: true } : {}),
        notificationsEnabled: true,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      if (safeRole === "psychiatrist") {
        await setDoc(doc(db, "psychiatrists", cred.user.uid), {
          userId: cred.user.uid,
          name: displayName,
          qualification: "MD Psychiatry",
          specialization: "Farmer Mental Health & Stress Support",
          languages: ["Hindi", "English"],
          experienceYears: 5,
          state: cleanState || "India",
          bio: "Confidential rural mental health specialist.",
          availableForConsult: true,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
    }
  };

  const persistLocalUserProfile = (nextProfile: UserProfileData) => {
    setDemoUsers((prev) => {
      const updated = [
        nextProfile,
        ...prev.filter((u) => u.uid !== nextProfile.uid),
      ];
      writeStoredLocalUsers(
        updated.filter((u) => u.uid.startsWith("app_") || u.uid.startsWith("local-") || u.uid.startsWith("emp_"))
      );
      return updated;
    });
  };

  const signUpWithEmail: AuthContextValue["signUpWithEmail"] = async ({
    name,
    email,
    password,
    role,
    state = "",
    district = "",
    specialization,
    qualification,
    department,
  }) => {
    setDemoAccount(null);
    const cleanName = sanitizeStr(name, 100);
    const cleanEmail = sanitizeStr(normalizeAuthEmail(email), 160);
    const cleanState = sanitizeStr(state, 80);
    const cleanDistrict = sanitizeStr(district, 80);
    const safeRole: UserRole = sanitizePublicSignupRole(role);

    if (cleanEmail === ADMIN_BOOTSTRAP_EMAIL) {
      throw new Error(
        "This administrator email is reserved. Please click 'Continue with Google' below to sign in."
      );
    }

    const existingLocal = readLocalAuthRecords();
    const duplicateInApp =
      demoProvisionedAccounts.some(
        (acc) => acc.email.toLowerCase() === cleanEmail
      ) ||
      existingLocal.some(
        (rec) => rec.credential.email.toLowerCase() === cleanEmail
      );
    if (duplicateInApp) {
      throw new Error(
        "An account with this email already exists. Please log in instead."
      );
    }

    const generatedUid = `app_${safeRole}_${Date.now()}`;
    let accountCred: DemoAccountCredential = {
      id: generatedUid,
      role: safeRole,
      label:
        safeRole === "warehouse_owner"
          ? "Warehouse Account"
          : safeRole === "psychiatrist"
          ? "Doctor Account"
          : "Farmer Account",
      badge:
        safeRole === "warehouse_owner"
          ? "Warehouse"
          : safeRole === "psychiatrist"
          ? "Doctor"
          : "Farmer",
      name: cleanName,
      email: cleanEmail,
      password: "",
      state: cleanState,
      district: cleanDistrict,
      phone: "",
      landSizeAcres: safeRole === "farmer" ? 2.5 : 0,
      primaryCrops: safeRole === "farmer" ? ["Wheat"] : [],
      specialization: specialization?.trim()
        ? sanitizeStr(specialization, 100)
        : safeRole === "psychiatrist"
        ? "Rural Stress & Farmer Well-Being"
        : undefined,
      qualification: qualification?.trim()
        ? sanitizeStr(qualification, 100)
        : safeRole === "psychiatrist"
        ? "MD Psychiatry"
        : undefined,
      department: department?.trim() ? sanitizeStr(department, 80) : undefined,
      summary: "Registered BhoomiBandhu account.",
    };

    let regRes: Response;
    try {
      regRes = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: cleanName,
          email: cleanEmail,
          password,
          role: safeRole,
          state: cleanState,
          district: cleanDistrict,
          specialization: accountCred.specialization,
          qualification: accountCred.qualification,
          department: accountCred.department,
        }),
      });
    } catch {
      throw new Error(
        "Unable to reach the authentication server. Please verify the API server is running and try again."
      );
    }

    const { data: regData, errorText } = await parseAuthApiJson<{
      account?: Omit<DemoAccountCredential, "password">;
      sessionToken?: string;
    }>(regRes, "Registration failed");

    if (errorText || !regData) {
      throw new Error(errorText || "Registration failed.");
    }

    if (typeof regData.sessionToken === "string" && regData.sessionToken) {
      serverSessionTokenRef.current = regData.sessionToken;
      if (typeof window !== "undefined") {
        window.localStorage.setItem(
          "bhoomi_session_token_v1",
          regData.sessionToken
        );
      }
    }
    if (regData.account) {
      accountCred = toSessionCredential(regData.account);
    }

    const appProfile: UserProfileData = {
      uid: accountCred.id,
      name: cleanName,
      email: cleanEmail,
      role: safeRole,
      phone: "",
      state: cleanState,
      district: cleanDistrict,
      landSizeAcres: safeRole === "farmer" ? 2.5 : 0,
      primaryCrops: safeRole === "farmer" ? ["Wheat"] : [],
      specialization: accountCred.specialization,
      qualification: accountCred.qualification,
      department: accountCred.department,
      availableForConsult: safeRole === "psychiatrist" ? true : undefined,
      notificationsEnabled: true,
    };

    persistLocalUserProfile(appProfile);

    if (safeRole === "psychiatrist") {
      setDemoPsychiatrists((prev) => [
        {
          id: accountCred.id,
          userId: accountCred.id,
          name: cleanName,
          qualification: accountCred.qualification || "MD Psychiatry",
          specialization:
            accountCred.specialization ||
            "Rural Stress & Farmer Well-Being",
          languages: ["Hindi", "English"],
          experienceYears: 5,
          state: cleanState || "India",
          bio: "Confidential consultation specialist on BhoomiBandhu.",
          availableForConsult: true,
        },
        ...prev.filter((p) => p.userId !== accountCred.id),
      ]);
    }

    setDemoNotifications((prev) => [
      {
        id: `notif-welcome-${Date.now()}`,
        userId: accountCred.id,
        category: "system",
        title: "Welcome to BhoomiBandhu",
        description:
          "Your account is active. Explore schemes, crop weather advisor, regional warehouses, and support tools.",
        read: false,
      },
      ...prev,
    ]);

    setDemoAccount(accountCred);
    setAuthReady(true);
  };

  const logInWithEmail = async (email: string, password: string) => {
    const cleanEmail = normalizeAuthEmail(email);

    let authRes: Response | null = null;
    try {
      authRes = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: cleanEmail, password }),
      });
    } catch {
      throw new Error(
        "Unable to reach the authentication server. Please verify the API server is running and try again."
      );
    }

    if (authRes.ok) {
      const { data: authData, errorText } = await parseAuthApiJson<{
        account?: Omit<DemoAccountCredential, "password">;
        sessionToken?: string;
      }>(authRes, "Sign in failed");
      if (errorText || !authData) {
        throw new Error(errorText || "Sign in failed.");
      }
      if (typeof authData.sessionToken === "string" && authData.sessionToken) {
        serverSessionTokenRef.current = authData.sessionToken;
        if (typeof window !== "undefined") {
          window.localStorage.setItem(
            "bhoomi_session_token_v1",
            authData.sessionToken
          );
        }
      }
      if (authData.account) {
        const sessionCred = toSessionCredential(authData.account);
        setDemoAccount(sessionCred);
        setAuthReady(true);
        return;
      }
    }

    if (authRes.status !== 404) {
      const { errorText } = await parseAuthApiJson<Record<string, unknown>>(
        authRes,
        "Incorrect email or password. Please check your credentials and try again."
      );
      throw new Error(
        errorText ||
          "Incorrect email or password. Please check your credentials and try again."
      );
    }

    try {
      const { signInWithEmailAndPassword } = await import("firebase/auth");
      await signInWithEmailAndPassword(auth, cleanEmail, password);
    } catch {
      throw new Error("Invalid email or password. Please verify your credentials.");
    }
  };

  const resetPassword = async (email: string) => {
    const cleanEmail = normalizeAuthEmail(email);
    const res = await fetch("/api/auth/reset-password", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: cleanEmail }),
    });
    if (!res.ok) {
      const errBody = (await res.json().catch(() => ({}))) as {
        error?: string;
      };
      throw new Error(
        errBody.error || "Please enter a valid email address."
      );
    }
  };

  const logOut = async () => {
    serverSessionTokenRef.current = null;
    if (typeof window !== "undefined") {
      window.localStorage.removeItem("bhoomi_session_token_v1");
    }
    setDemoAccount(null);
    setProfile(null);
    if (firebaseUser) {
      await signOut(auth);
    }
  };

  const updateUserProfile = async (updates: Partial<UserProfileData>) => {
    if (!effectiveProfile && !user) {
      throw new Error("Please sign in to save your profile.");
    }

    const baseProfile: UserProfileData = effectiveProfile || {
      uid: user!.uid,
      name: user!.displayName || "User",
      email: user!.email || "",
      role: "farmer",
      phone: "",
      state: "",
      district: "",
      landSizeAcres: 2.5,
      primaryCrops: ["Wheat"],
      notificationsEnabled: true,
    };

    const updatedProfile: UserProfileData = {
      ...baseProfile,
      name: sanitizeStr(updates.name ?? baseProfile.name, 100),
      phone: sanitizeStr(updates.phone ?? baseProfile.phone, 24),
      state: sanitizeStr(updates.state ?? baseProfile.state, 80),
      district: sanitizeStr(updates.district ?? baseProfile.district, 80),
      landSizeAcres: Number(
        updates.landSizeAcres ?? baseProfile.landSizeAcres
      ),
      primaryCrops: (updates.primaryCrops ?? baseProfile.primaryCrops)
        .slice(0, 10)
        .map((c) => sanitizeStr(c, 40)),
      specialization:
        updates.specialization !== undefined
          ? sanitizeStr(updates.specialization, 100)
          : baseProfile.specialization,
      qualification:
        updates.qualification !== undefined
          ? sanitizeStr(updates.qualification, 100)
          : baseProfile.qualification,
      department:
        updates.department !== undefined
          ? sanitizeStr(updates.department, 80)
          : baseProfile.department,
      notificationsEnabled:
        updates.notificationsEnabled ?? baseProfile.notificationsEnabled,
    };

    const hasSessionToken = Boolean(
      serverSessionTokenRef.current ||
        (typeof window !== "undefined" &&
          window.localStorage.getItem("bhoomi_session_token_v1"))
    );

    if (auth.currentUser && !hasSessionToken) {
      try {
        const idToken = await auth.currentUser.getIdToken(true);
        if (idToken) {
          const syncRes = await fetch("/api/auth/sync-google", {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              Authorization: `Bearer ${idToken}`,
            },
            body: JSON.stringify({
              name: updatedProfile.name,
              role: baseProfile.role,
              state: updatedProfile.state,
              district: updatedProfile.district,
            }),
          });
          if (syncRes.ok) {
            const syncData = (await syncRes.json()) as { sessionToken?: string };
            if (typeof syncData.sessionToken === "string" && syncData.sessionToken) {
              serverSessionTokenRef.current = syncData.sessionToken;
              if (typeof window !== "undefined") {
                window.localStorage.setItem(
                  "bhoomi_session_token_v1",
                  syncData.sessionToken
                );
              }
            }
          }
        }
      } catch {
        // Proceed with Firebase ID token on /api/auth/profile
      }
    }

    const authHeaders = await getAuthHeaders(true);
    if (authHeaders.Authorization) {
      const res = await fetch("/api/auth/profile", {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          ...authHeaders,
        },
        body: JSON.stringify({
          name: updatedProfile.name,
          phone: updatedProfile.phone,
          state: updatedProfile.state,
          district: updatedProfile.district,
          landSizeAcres: updatedProfile.landSizeAcres,
          primaryCrops: updatedProfile.primaryCrops,
          notificationsEnabled: updatedProfile.notificationsEnabled,
        }),
      });
      if (!res.ok) {
        const errData = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(errData.error || "Unable to save profile.");
      }
    }

    // Update React state immediately
    setProfile(updatedProfile);
    persistLocalUserProfile(updatedProfile);
    setDemoAccount((prev) =>
      prev
        ? {
            ...prev,
            name: updatedProfile.name,
            state: updatedProfile.state,
            district: updatedProfile.district,
            phone: updatedProfile.phone,
          }
        : prev
    );

    if (auth.currentUser && user) {
      await updateUserProfileFirestore(db, user.uid, updates);
    }
  };

  const isSchemeSaved = (schemeId: string) =>
    effectiveSavedSchemes.some((s) => s.schemeId === schemeId);

  const toggleSaveScheme = async (scheme: SchemeItem): Promise<boolean> => {
    if (!user) throw new Error("AUTH_REQUIRED");
    const existing = effectiveSavedSchemes.find(
      (s) => s.schemeId === scheme.id
    );
    if (isDemoMode) {
      if (existing) {
        setDemoSavedSchemes((prev) => prev.filter((s) => s.id !== existing.id));
        return false;
      }
      setDemoSavedSchemes((prev) => [
        ...prev,
        {
          id: `saved-${Date.now()}`,
          userId: user.uid,
          schemeId: scheme.id,
          schemeName: scheme.name,
          category: scheme.category,
        },
      ]);
      setDemoNotifications((prev) => [
        {
          id: `notif-${Date.now()}`,
          userId: user.uid,
          category: "scheme",
          title: `Saved: ${scheme.shortName}`,
          description: "Added to your saved schemes list for easy reference.",
          read: false,
        },
        ...prev,
      ]);
      return true;
    }

    if (existing) {
      await deleteSavedSchemeFirestore(db, existing.id);
      return false;
    } else {
      await saveSchemeFirestore(db, user.uid, scheme);
      return true;
    }
  };

  const createWarehouseBooking: AuthContextValue["createWarehouseBooking"] =
    async (payload) => {
      if (!user) throw new Error("AUTH_REQUIRED");
      if (isDemoMode) {
        const newBk: BookingRecord = {
          id: `booking-${Date.now()}`,
          farmerId: user.uid,
          farmerName: sanitizeStr(profile?.name || user.displayName || "Farmer", 100),
          warehouseId: payload.warehouse.id,
          warehouseOwnerId: payload.warehouse.ownerId,
          warehouseName: payload.warehouse.name,
          cropType: sanitizeStr(payload.cropType, 60),
          quantity: Number(payload.quantity),
          unit: payload.unit,
          startDate: sanitizeStr(payload.startDate, 20),
          durationMonths: Math.trunc(payload.durationMonths),
          estimatedCostInr: Number(payload.estimatedCostInr),
          notes: payload.notes.trim()
            ? sanitizeStr(payload.notes, 400)
            : undefined,
          status: "pending",
        };
        setDemoBookings((prev) => [newBk, ...prev]);
        setDemoNotifications((prev) => [
          {
            id: `notif-${Date.now()}`,
            userId: user.uid,
            category: "warehouse",
            title: `Storage request sent: ${payload.warehouse.name}`,
            description: `${payload.quantity} ${payload.unit} of ${payload.cropType} for ${payload.durationMonths} month(s).`,
            read: false,
          },
          ...prev,
        ]);
        return;
      }

      await createWarehouseBookingFirestore(
        db,
        user.uid,
        profile?.name || user.displayName || "Farmer",
        payload
      );
    };

  const updateBookingStatus: AuthContextValue["updateBookingStatus"] = async (
    bookingId,
    status
  ) => {
    if (!user) throw new Error("AUTH_REQUIRED");
    if (isDemoMode) {
      setDemoBookings((prev) =>
        prev.map((b) => (b.id === bookingId ? { ...b, status } : b))
      );
      return;
    }
    await updateBookingStatusFirestore(db, bookingId, status);
  };

  const createWarehouseListing: AuthContextValue["createWarehouseListing"] =
    async (payload) => {
      if (!user) throw new Error("AUTH_REQUIRED");
      if (isDemoMode) {
        const newItem: WarehouseItem = {
          id: `wh-demo-${Date.now()}`,
          ownerId: user.uid,
          name: sanitizeStr(payload.name, 120),
          cityState: sanitizeStr(payload.cityState, 120),
          distanceKm: 4.5,
          totalCapacityMt: Number(payload.totalCapacityMt),
          availableCapacityMt: Number(payload.availableCapacityMt),
          pricePerQuintalMonth: Number(payload.pricePerQuintalMonth),
          rating: 4.8,
          facilities: payload.facilities
            .slice(0, 8)
            .map((f) => sanitizeStr(f, 40)),
          description: sanitizeStr(payload.description, 600),
          status: "active",
          mapX: 52,
          mapY: 42,
          isCatalog: false,
        };
        setDemoWarehouses((prev) => {
          const next = [newItem, ...prev];
          writeStoredDemoWarehouses(next);
          return next;
        });
        return;
      }
      await createWarehouseListingFirestore(db, user.uid, payload);
    };

  const updateWarehouseListing: AuthContextValue["updateWarehouseListing"] =
    async ({
      warehouseId,
      availableCapacityMt,
      pricePerQuintalMonth,
      status,
    }) => {
      if (!user) throw new Error("AUTH_REQUIRED");
      const target = warehouses.find((w) => w.id === warehouseId);
      if (!target) throw new Error("Warehouse not found.");
      const check = validateWarehouseUpdateInput({
        totalCapacityMt: target.totalCapacityMt,
        availableCapacityMt,
        pricePerQuintalMonth,
      });
      if (!check.valid) {
        throw new Error(check.error || "Invalid warehouse update values.");
      }

      if (isDemoMode) {
        setDemoWarehouses((prev) => {
          const exists = prev.some((w) => w.id === warehouseId);
          const updatedItem: WarehouseItem = {
            ...target,
            availableCapacityMt: Number(availableCapacityMt),
            pricePerQuintalMonth: Number(pricePerQuintalMonth),
            status,
          };
          const next = exists
            ? prev.map((w) => (w.id === warehouseId ? updatedItem : w))
            : [updatedItem, ...prev];
          writeStoredDemoWarehouses(next);
          return next;
        });
        return;
      }

      await updateWarehouseListingFirestore(db, warehouseId, {
        availableCapacityMt,
        pricePerQuintalMonth,
        status,
      });
    };

  const submitSupportTicket: AuthContextValue["submitSupportTicket"] = async (
    payload
  ) => {
    if (!user) throw new Error("AUTH_REQUIRED");
    const priority =
      payload.category === "complaint" || payload.priority === "urgent"
        ? "urgent"
        : "normal";
    if (isDemoMode) {
      const nowIso = new Date().toISOString();
      setDemoTickets((prev) => [
        {
          id: `ticket-${Date.now()}`,
          userId: user.uid,
          category: payload.category,
          subject: sanitizeStr(payload.subject, 120),
          message: sanitizeStr(payload.message, 1000),
          priority,
          status: "open",
          createdAtIso: nowIso,
          updatedAtIso: nowIso,
        },
        ...prev,
      ]);
      return;
    }
    await submitSupportTicketFirestore(db, user.uid, payload);
  };

  const updateSupportTicket: AuthContextValue["updateSupportTicket"] = async ({
    ticketId,
    status,
    employeeReply,
    priority,
    claimTicket,
  }) => {
    if (!user) throw new Error("AUTH_REQUIRED");
    const staffName = sanitizeStr(
      profile?.name || user.displayName || "Support Employee",
      100
    );
    if (isDemoMode) {
      const nowIso = new Date().toISOString();
      setDemoTickets((prev) =>
        prev.map((t) => {
          if (t.id !== ticketId) return t;
          return {
            ...t,
            status,
            updatedAtIso: nowIso,
            ...(priority ? { priority } : {}),
            ...(employeeReply !== undefined
              ? { employeeReply: sanitizeStr(employeeReply, 1000) }
              : {}),
            ...(claimTicket || !t.assignedEmployeeId
              ? {
                  assignedEmployeeId: user.uid,
                  assignedEmployeeName: staffName,
                }
              : {}),
          };
        })
      );
      return;
    }

    await updateSupportTicketFirestore(db, user.uid, staffName, {
      ticketId,
      status,
      employeeReply,
      priority,
      claimTicket,
    });
  };

  const bookPsychiatristSession: AuthContextValue["bookPsychiatristSession"] =
    async (payload) => {
      if (!user) throw new Error("AUTH_REQUIRED");
      const farmerName = sanitizeStr(
        profile?.name || user.displayName || "Farmer",
        100
      );
      const farmerState = sanitizeStr(profile?.state || "India", 80);
      if (isDemoMode) {
        setDemoConsultations((prev) => [
          {
            id: `consult-${Date.now()}`,
            farmerId: user.uid,
            farmerName,
            farmerState,
            psychiatristId: payload.psychiatrist.userId,
            psychiatristName: payload.psychiatrist.name,
            preferredSlot: sanitizeStr(payload.preferredSlot, 60),
            language: sanitizeStr(payload.language, 40),
            concernTopic: sanitizeStr(payload.concernTopic, 120),
            notes: sanitizeStr(payload.notes, 1000),
            status: "requested",
          },
          ...prev,
        ]);
        return;
      }

      await bookPsychiatristSessionFirestore(
        db,
        user.uid,
        farmerName,
        farmerState,
        payload
      );
    };

  const updateConsultationStatus: AuthContextValue["updateConsultationStatus"] =
    async ({ consultationId, status, doctorResponse }) => {
      if (!user) throw new Error("AUTH_REQUIRED");
      if (isDemoMode) {
        setDemoConsultations((prev) =>
          prev.map((c) =>
            c.id === consultationId
              ? {
                  ...c,
                  status,
                  ...(doctorResponse !== undefined && doctorResponse.trim()
                    ? { doctorResponse: sanitizeStr(doctorResponse, 1000) }
                    : {}),
                }
              : c
          )
        );
        return;
      }

      await updateConsultationStatusFirestore(
        db,
        consultationId,
        status,
        doctorResponse
      );
    };

  const togglePsychiatristAvailability = async (available: boolean) => {
    if (!user) throw new Error("AUTH_REQUIRED");
    const prefsMap = readPsychPrefsMap();
    const nextPrefs = {
      ...prefsMap,
      [user.uid]: {
        ...(prefsMap[user.uid] || {}),
        availableForConsult: available,
      },
    };
    writePsychPrefsMap(nextPrefs);

    if (isDemoMode) {
      setDemoPsychiatrists((prev) =>
        prev.map((p) =>
          p.userId === user.uid ? { ...p, availableForConsult: available } : p
        )
      );
      setDemoUsers((prev) => {
        const updated = prev.map((u) =>
          u.uid === user.uid ? { ...u, availableForConsult: available } : u
        );
        writeStoredLocalUsers(
          updated.filter(
            (u) =>
              u.uid.startsWith("app_") ||
              u.uid.startsWith("local-") ||
              u.uid.startsWith("emp_")
          )
        );
        return updated;
      });
      return;
    }

    try {
      await updateDoc(doc(db, "users", user.uid), {
        availableForConsult: available,
        updatedAt: serverTimestamp(),
      });
      await updateDoc(doc(db, "psychiatrists", user.uid), {
        availableForConsult: available,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(
        err,
        OperationType.UPDATE,
        `psychiatrists/${user.uid}`
      );
    }
  };

  const updatePsychiatristSettings: AuthContextValue["updatePsychiatristSettings"] =
    async (payload) => {
      if (!user || !effectiveProfile) throw new Error("AUTH_REQUIRED");
      const check = validatePsychiatristSettings(payload);
      if (!check.valid) {
        throw new Error(
          check.error || "Please verify your consultation settings."
        );
      }
      const clean = normalizePsychiatristSettings(payload);

      const prefsMap = readPsychPrefsMap();
      const updatedPatch: Partial<PsychiatristProfileItem> = {
        availableForConsult: clean.availableForConsult,
        languages: clean.languages,
        experienceYears: clean.experienceYears,
        bio: clean.bio,
        consultMode: clean.consultMode,
        sessionDurationMins: clean.sessionDurationMins,
        preferredSlots: clean.preferredSlots,
        ...(clean.qualification ? { qualification: clean.qualification } : {}),
        ...(clean.specialization
          ? { specialization: clean.specialization }
          : {}),
      };
      writePsychPrefsMap({
        ...prefsMap,
        [user.uid]: {
          ...(prefsMap[user.uid] || {}),
          ...updatedPatch,
        },
      });

      if (isDemoMode) {
        setDemoPsychiatrists((prev) => {
          const exists = prev.some((p) => p.userId === user.uid);
          if (exists) {
            return prev.map((p) =>
              p.userId === user.uid ? { ...p, ...updatedPatch } : p
            );
          }
          return [
            {
              id: user.uid,
              userId: user.uid,
              name: effectiveProfile.name,
              qualification:
                clean.qualification ||
                effectiveProfile.qualification ||
                "MD Psychiatry",
              specialization:
                clean.specialization ||
                effectiveProfile.specialization ||
                "Rural Stress & Farmer Well-Being",
              languages: clean.languages,
              experienceYears: clean.experienceYears,
              state: effectiveProfile.state || "India",
              bio: clean.bio,
              availableForConsult: clean.availableForConsult,
              consultMode: clean.consultMode,
              sessionDurationMins: clean.sessionDurationMins,
              preferredSlots: clean.preferredSlots,
            },
            ...prev,
          ];
        });

        persistLocalUserProfile({
          ...effectiveProfile,
          availableForConsult: clean.availableForConsult,
          ...(clean.qualification
            ? { qualification: clean.qualification }
            : {}),
          ...(clean.specialization
            ? { specialization: clean.specialization }
            : {}),
        });
        return;
      }

      try {
        await updateDoc(doc(db, "users", user.uid), {
          availableForConsult: clean.availableForConsult,
          ...(clean.qualification
            ? { qualification: clean.qualification }
            : {}),
          ...(clean.specialization
            ? { specialization: clean.specialization }
            : {}),
          updatedAt: serverTimestamp(),
        });
        await savePsychiatristProfileFirestore(db, user.uid, {
          name: effectiveProfile.name,
          qualification: clean.qualification || effectiveProfile.qualification,
          specialization: clean.specialization || effectiveProfile.specialization,
          languages: clean.languages,
          experienceYears: clean.experienceYears,
          state: effectiveProfile.state || "India",
          bio: clean.bio,
          availableForConsult: clean.availableForConsult,
        });
      } catch (err) {
        handleFirestoreError(
          err,
          OperationType.UPDATE,
          `psychiatrists/${user.uid}`
        );
      }
    };

  const addPartnerCompany: AuthContextValue["addPartnerCompany"] = async (
    payload
  ) => {
    if (!user || !isAdmin) throw new Error("ADMIN_REQUIRED");
    const rawWebsite = payload.websiteUrl?.trim() || "";
    const safeWebsite = rawWebsite ? getSafeExternalUrl(rawWebsite) : null;
    if (rawWebsite && !safeWebsite) {
      throw new Error(
        "Please enter a valid http:// or https:// website URL."
      );
    }

    if (isDemoMode) {
      setDemoCompanies((prev) => [
        {
          id: `comp-${Date.now()}`,
          name: sanitizeStr(payload.name, 120),
          category: payload.category,
          interestOrPremium: sanitizeStr(payload.interestOrPremium, 100),
          coverageOrLimit: sanitizeStr(payload.coverageOrLimit, 120),
          eligibilitySummary: sanitizeStr(payload.eligibilitySummary, 300),
          contactHelpline: sanitizeStr(payload.contactHelpline, 60),
          websiteUrl: safeWebsite ? sanitizeStr(safeWebsite, 200) : undefined,
          status: "active",
          createdBy: user.uid,
        },
        ...prev,
      ]);
      return;
    }

    await addPartnerCompanyFirestore(db, user.uid, payload);
  };

  const togglePartnerCompanyStatus = async (
    companyId: string,
    nextStatus: "active" | "paused"
  ) => {
    if (!user || !isAdmin) throw new Error("ADMIN_REQUIRED");
    if (isDemoMode) {
      setDemoCompanies((prev) =>
        prev.map((c) => (c.id === companyId ? { ...c, status: nextStatus } : c))
      );
      return;
    }
    await togglePartnerCompanyStatusFirestore(db, companyId, nextStatus);
  };

  const deletePartnerCompany = async (companyId: string) => {
    if (!user || !isAdmin) throw new Error("ADMIN_REQUIRED");
    if (isDemoMode) {
      setDemoCompanies((prev) => prev.filter((c) => c.id !== companyId));
      return;
    }
    await deletePartnerCompanyFirestore(db, companyId);
  };

  const adminUpdateUserRole = async (uid: string, nextRole: UserRole) => {
    if (!user || !isAdmin) throw new Error("ADMIN_REQUIRED");
    if (isDemoMode) {
      setDemoUsers((prev) =>
        prev.map((u) => (u.uid === uid ? { ...u, role: nextRole } : u))
      );
      return;
    }
    await adminUpdateUserRoleFirestore(db, uid, nextRole);
  };

  const markNotificationRead = async (notifId: string) => {
    if (!user) return;
    if (isDemoMode) {
      setDemoNotifications((prev) =>
        prev.map((n) => (n.id === notifId ? { ...n, read: true } : n))
      );
      return;
    }
    await markNotificationReadFirestore(db, notifId);
  };

  const provisionSupportEmployee: AuthContextValue["provisionSupportEmployee"] =
    async ({ name, email, department, tempPassword }) => {
      if (!user || !isAdmin) throw new Error("ADMIN_REQUIRED");

      const cleanName = sanitizeStr(name, 100);
      const cleanEmail = sanitizeStr(email.trim().toLowerCase(), 160);
      const cleanDept = sanitizeStr(
        department?.trim() || "Farmer Help & Operations Desk",
        80
      );

      const check = validateEmployeeProvisionInput({
        name: cleanName,
        email: cleanEmail,
        tempPassword,
        department: cleanDept,
      });
      if (!check.valid) {
        throw new Error(check.error || "Invalid support employee details.");
      }

      const duplicate = effectiveSupportEmployees.some(
        (e) => e.email.toLowerCase() === cleanEmail
      );
      if (duplicate) {
        throw new Error(
          `A support employee with email ${cleanEmail} already exists.`
        );
      }

      const portalUrl =
        typeof window !== "undefined"
          ? window.location.origin
          : "https://bhoomibandhu.in";

      let deliveryMode: "smtp" | "outbox_generated" = "outbox_generated";
      let generatedMail = buildNoReplyAccessEmail({
        employeeName: cleanName,
        employeeEmail: cleanEmail,
        tempPassword,
        department: cleanDept,
        portalUrl,
      });

      const idToken = firebaseUser ? await firebaseUser.getIdToken() : null;
      const mailRes = await fetch("/api/admin/send-employee-access-email", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(idToken ? { Authorization: `Bearer ${idToken}` } : {}),
        },
        body: JSON.stringify({
          employeeName: cleanName,
          employeeEmail: cleanEmail,
          tempPassword,
          department: cleanDept,
          portalUrl,
          previewOnly: isDemoMode,
        }),
      });
      if (mailRes.ok) {
        const mailJson = (await mailRes.json()) as {
          deliveryMode?: "smtp" | "outbox_generated";
          emailRecord?: typeof generatedMail;
        };
        if (mailJson.deliveryMode === "smtp") {
          deliveryMode = "smtp";
        }
        if (mailJson.emailRecord) {
          generatedMail = mailJson.emailRecord;
        }
      }

      const nowLabel = new Date().toLocaleTimeString([], {
        hour: "2-digit",
        minute: "2-digit",
      });

      if (isDemoMode) {
        const newUid = `emp_${Date.now()}`;
        const cred: DemoAccountCredential = {
          id: newUid,
          role: "support_staff",
          label: "Support Employee",
          badge: "Support Staff",
          name: cleanName,
          email: cleanEmail,
          password: tempPassword,
          state: "India",
          district: "",
          phone: "",
          landSizeAcres: 0,
          primaryCrops: [],
          department: cleanDept,
          summary:
            "Admin-provisioned Support Desk employee (must update password on first login).",
        };

        await fetch("/api/auth/register", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            id: newUid,
            name: cleanName,
            email: cleanEmail,
            password: tempPassword,
            role: "support_staff",
            state: "India",
            district: "",
            department: cleanDept,
            mustChangePassword: true,
          }),
        }).catch(() => undefined);

        const { password: _unusedPwd, ...credSafe } = cred;
        const localRec = await createLocalAuthRecord(
          credSafe,
          tempPassword,
          true
        );
        writeLocalAuthRecords([
          localRec,
          ...readLocalAuthRecords().filter(
            (r) => r.credential.email.toLowerCase() !== cleanEmail
          ),
        ]);

        const empRecord: SupportEmployeeRecord = {
          id: newUid,
          uid: newUid,
          name: cleanName,
          email: cleanEmail,
          department: cleanDept,
          status: "pending_first_login",
          mustChangePassword: true,
          emailDeliveryStatus:
            deliveryMode === "smtp" ? "sent" : "outbox_generated",
          lastEmailSubject: generatedMail.subject,
          createdBy: user.uid,
          createdAtLabel: `Added ${nowLabel}`,
        };

        const outboxRecord: AutomatedMailRecord = {
          id: `mail-${Date.now()}`,
          fromAddress: generatedMail.fromAddress,
          replyTo: generatedMail.replyTo,
          toEmail: generatedMail.toEmail,
          employeeName: generatedMail.employeeName,
          subject: generatedMail.subject,
          bodyPreview: generatedMail.bodyText,
          deliveryMode,
          sentAtLabel: nowLabel,
        };

        setDemoProvisionedAccounts((prev) => [cred, ...prev]);
        persistLocalUserProfile({
          uid: newUid,
          name: cleanName,
          email: cleanEmail,
          role: "support_staff",
          phone: "",
          state: "India",
          district: "",
          landSizeAcres: 0,
          primaryCrops: [],
          department: cleanDept,
          notificationsEnabled: true,
          mustChangePassword: true,
        });
        setDemoSupportEmployees((prev) => [empRecord, ...prev]);
        setDemoMailOutbox((prev) => [outboxRecord, ...prev]);

        return { employee: empRecord, emailRecord: outboxRecord };
      }

      // Live Firebase mode: register scrypt auth credentials + Firestore records
      let newUid = `emp_${Date.now()}`;
      const secondaryApp = initializeApp(
        firebaseConfig,
        `bhoomi-emp-provision-${Date.now()}`
      );
      try {
        const secondaryAuth = getAuth(secondaryApp);
        const cred = await createUserWithEmailAndPassword(
          secondaryAuth,
          cleanEmail,
          tempPassword
        );
        await updateProfile(cred.user, { displayName: cleanName });
        newUid = cred.user.uid;
        await signOut(secondaryAuth);
      } catch (err) {
        if (!isOperationNotAllowed(err)) {
          throw err;
        }
        await fetch("/api/auth/register", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            ...(idToken ? { Authorization: `Bearer ${idToken}` } : {}),
          },
          body: JSON.stringify({
            id: newUid,
            name: cleanName,
            email: cleanEmail,
            password: tempPassword,
            role: "support_staff",
            state: "India",
            district: "",
            department: cleanDept,
            mustChangePassword: true,
          }),
        }).catch(() => undefined);

        const localRec = await createLocalAuthRecord(
          {
            id: newUid,
            role: "support_staff",
            label: "Support Employee",
            badge: "Support Staff",
            name: cleanName,
            email: cleanEmail,
            state: "India",
            district: "",
            phone: "",
            landSizeAcres: 0,
            primaryCrops: [],
            department: cleanDept,
            summary:
              "Admin-provisioned Support Desk employee (must update password on first login).",
          },
          tempPassword,
          true
        );
        writeLocalAuthRecords([
          localRec,
          ...readLocalAuthRecords().filter(
            (r) => r.credential.email.toLowerCase() !== cleanEmail
          ),
        ]);
      } finally {
        await deleteApp(secondaryApp);
      }

      try {
        const { employeeDocId, mailDocId } =
          await createSupportEmployeeFirestore(db, user.uid, newUid, {
            cleanName,
            cleanEmail,
            cleanDept,
            deliveryMode,
            generatedMail,
          });

        return {
          employee: {
            id: employeeDocId,
            uid: newUid,
            name: cleanName,
            email: cleanEmail,
            department: cleanDept,
            status: "pending_first_login",
            mustChangePassword: true,
            emailDeliveryStatus:
              deliveryMode === "smtp" ? "sent" : "outbox_generated",
            lastEmailSubject: generatedMail.subject,
            createdBy: user.uid,
            createdAtLabel: `Added ${nowLabel}`,
          },
          emailRecord: {
            id: mailDocId,
            fromAddress: generatedMail.fromAddress,
            replyTo: generatedMail.replyTo,
            toEmail: generatedMail.toEmail,
            employeeName: generatedMail.employeeName,
            subject: generatedMail.subject,
            bodyPreview: generatedMail.bodyText,
            deliveryMode,
            sentAtLabel: nowLabel,
          },
        };
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `support_employees/${newUid}`);
        throw err;
      }
    };

  const completeFirstLoginPasswordChange: AuthContextValue["completeFirstLoginPasswordChange"] =
    async ({ newPassword, confirmPassword }) => {
      if (!user || !effectiveProfile) {
        throw new Error("Please log in first.");
      }

      const currentDemoCred = isDemoMode
        ? demoProvisionedAccounts.find((a) => a.id === user.uid)
        : undefined;

      const check = validateFirstLoginPasswordChange({
        currentTempPassword: currentDemoCred?.password,
        newPassword,
        confirmPassword,
      });
      if (!check.valid) {
        throw new Error(check.error || "Invalid new password.");
      }

      if (isDemoMode) {
        const changeRes = await fetch("/api/auth/change-password", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            ...(serverSessionTokenRef.current
              ? { Authorization: `Bearer ${serverSessionTokenRef.current}` }
              : {}),
          },
          body: JSON.stringify({
            email: effectiveProfile.email,
            ...(currentDemoCred?.password
              ? { currentPassword: currentDemoCred.password }
              : {}),
            newPassword,
          }),
        }).catch(() => null);
        if (changeRes?.ok) {
          const changeData = (await changeRes.json().catch(() => ({}))) as {
            sessionToken?: string;
          };
          if (
            typeof changeData.sessionToken === "string" &&
            changeData.sessionToken
          ) {
            serverSessionTokenRef.current = changeData.sessionToken;
          }
        }

        const existingLocal = readLocalAuthRecords();
        const existingRec = existingLocal.find(
          (r) =>
            r.credential.email.toLowerCase() ===
            effectiveProfile.email.toLowerCase()
        );
        if (existingRec) {
          const updatedRec = await createLocalAuthRecord(
            existingRec.credential,
            newPassword,
            false
          );
          writeLocalAuthRecords([
            updatedRec,
            ...existingLocal.filter(
              (r) =>
                r.credential.email.toLowerCase() !==
                effectiveProfile.email.toLowerCase()
            ),
          ]);
        }

        setDemoProvisionedAccounts((prev) =>
          prev.map((a) =>
            a.id === user.uid ? { ...a, password: newPassword } : a
          )
        );
        setDemoUsers((prev) => {
          const updated = prev.map((u) =>
            u.uid === user.uid ? { ...u, mustChangePassword: false } : u
          );
          writeStoredLocalUsers(
            updated.filter(
              (u) =>
                u.uid.startsWith("app_") ||
                u.uid.startsWith("local-") ||
                u.uid.startsWith("emp_")
            )
          );
          return updated;
        });
        setDemoSupportEmployees((prev) =>
          prev.map((emp) =>
            emp.uid === user.uid
              ? {
                  ...emp,
                  mustChangePassword: false,
                  status: "active",
                }
              : emp
          )
        );
        return;
      }

      if (!firebaseUser) {
        throw new Error("Active session required to update password.");
      }

      await updatePassword(firebaseUser, newPassword);

      try {
        await updateDoc(doc(db, "users", firebaseUser.uid), {
          mustChangePassword: false,
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(
          err,
          OperationType.UPDATE,
          `users/${firebaseUser.uid}`
        );
      }

      try {
        await updateDoc(doc(db, "support_employees", firebaseUser.uid), {
          status: "active",
          mustChangePassword: false,
          updatedAt: serverTimestamp(),
        });
      } catch {
        // Ignore if user record was not created via support_employees
      }
    };

  return (
    <AuthContext.Provider
      value={{
        user,
        profile: effectiveProfile,
        authReady,
        isAdmin,
        isDemoMode,
        savedSchemes: effectiveSavedSchemes,
        bookings: effectiveBookings,
        ownerIncomingBookings: effectiveOwnerBookings,
        warehouses,
        partnerCompanies,
        psychiatrists,
        consultations: effectiveConsultations,
        psychiatristRequests: effectivePsychRequests,
        notifications: effectiveNotifications,
        supportTickets: effectiveSupportTickets,
        allSupportTickets: effectiveAllSupportTickets,
        allUsers: effectiveAllUsers,
        allBookings: effectiveAllBookings,
        allConsultations: effectiveAllConsultations,
        supportEmployees: effectiveSupportEmployees,
        mailOutbox: effectiveMailOutbox,
        signInWithGoogle,
        signUpWithEmail,
        logInWithEmail,
        resetPassword,
        logOut,
        updateUserProfile,
        toggleSaveScheme,
        isSchemeSaved,
        createWarehouseBooking,
        updateBookingStatus,
        createWarehouseListing,
        updateWarehouseListing,
        submitSupportTicket,
        updateSupportTicket,
        bookPsychiatristSession,
        updateConsultationStatus,
        togglePsychiatristAvailability,
        updatePsychiatristSettings,
        addPartnerCompany,
        togglePartnerCompanyStatus,
        deletePartnerCompany,
        adminUpdateUserRole,
        markNotificationRead,
        provisionSupportEmployee,
        completeFirstLoginPasswordChange,
        getAuthToken,
        getAuthHeaders,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used inside AuthProvider");
  }
  return ctx;
}
