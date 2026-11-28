import {
  collection,
  doc,
  onSnapshot,
  query,
  where,
  addDoc,
  updateDoc,
  deleteDoc,
  setDoc,
  serverTimestamp,
  type Firestore,
} from "firebase/firestore";
import type { PartnerCompanyItem, SchemeItem } from "../data/bhoomiData";
import { isValidRole, type UserRole } from "../utils/roles";
import { getSafeExternalUrl } from "../utils/safeUrl";
import { handleFirestoreError, OperationType } from "../firebase";

export interface UserProfileData {
  uid: string;
  name: string;
  email: string;
  role: UserRole;
  phone: string;
  state: string;
  district: string;
  landSizeAcres: number;
  primaryCrops: string[];
  specialization?: string;
  qualification?: string;
  department?: string;
  availableForConsult?: boolean;
  notificationsEnabled: boolean;
  mustChangePassword?: boolean;
}

export interface SupportEmployeeRecord {
  id: string;
  uid: string;
  name: string;
  email: string;
  department: string;
  status: "pending_first_login" | "active";
  mustChangePassword: boolean;
  emailDeliveryStatus: "sent" | "outbox_generated";
  lastEmailSubject?: string;
  createdBy: string;
  createdAtLabel: string;
}

export interface AutomatedMailRecord {
  id: string;
  fromAddress: string;
  replyTo: string;
  toEmail: string;
  employeeName: string;
  subject: string;
  bodyPreview: string;
  deliveryMode: "smtp" | "outbox_generated";
  sentAtLabel: string;
}

export interface SavedSchemeRecord {
  id: string;
  userId: string;
  schemeId: string;
  schemeName: string;
  category: string;
}

export interface NotificationRecord {
  id: string;
  userId: string;
  category: "scheme" | "warehouse" | "system";
  title: string;
  description: string;
  read: boolean;
}

export interface AddPartnerCompanyPayload {
  name: string;
  category: "loan" | "insurance";
  interestOrPremium: string;
  coverageOrLimit: string;
  eligibilitySummary: string;
  contactHelpline: string;
  websiteUrl?: string;
}

export const LOCAL_USERS_KEY = "bhoomi_local_users_v1";

export function readStoredLocalUsers(): UserProfileData[] {
  try {
    const raw = window.localStorage.getItem(LOCAL_USERS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed) ? (parsed as UserProfileData[]) : [];
  } catch {
    return [];
  }
}

export function writeStoredLocalUsers(users: UserProfileData[]): void {
  try {
    window.localStorage.setItem(LOCAL_USERS_KEY, JSON.stringify(users));
  } catch {
    // ignore storage quota errors
  }
}

function sanitizeStr(val: string, maxLen: number): string {
  return val.trim().slice(0, maxLen);
}

export function subscribeUserProfile(
  db: Firestore,
  uid: string,
  onData: (profile: UserProfileData | null) => void,
  onError?: (err: Error) => void
): () => void {
  return onSnapshot(
    doc(db, "users", uid),
    (snap) => {
      if (snap.exists()) {
        const data = snap.data();
        onData({
          uid: snap.id,
          name: String(data.name || "User"),
          email: String(data.email || ""),
          role: isValidRole(data.role) ? data.role : "farmer",
          phone: String(data.phone || ""),
          state: String(data.state || "India"),
          district: String(data.district || ""),
          landSizeAcres: Number(data.landSizeAcres ?? 0),
          primaryCrops: Array.isArray(data.primaryCrops)
            ? data.primaryCrops.map(String)
            : [],
          specialization: data.specialization
            ? String(data.specialization)
            : undefined,
          qualification: data.qualification
            ? String(data.qualification)
            : undefined,
          department: data.department ? String(data.department) : undefined,
          availableForConsult:
            typeof data.availableForConsult === "boolean"
              ? data.availableForConsult
              : undefined,
          notificationsEnabled: data.notificationsEnabled !== false,
          mustChangePassword: Boolean(data.mustChangePassword),
        });
      } else {
        onData(null);
      }
    },
    (err) => {
      onError
        ? onError(err)
        : handleFirestoreError(err, OperationType.GET, `users/${uid}`);
    }
  );
}

export function subscribeAllUsers(
  db: Firestore,
  onData: (users: UserProfileData[]) => void,
  onError?: (err: Error) => void
): () => void {
  return onSnapshot(
    collection(db, "users"),
    (snap) => {
      const items: UserProfileData[] = snap.docs.map((d) => {
        const data = d.data();
        return {
          uid: String(data.uid || d.id),
          name: String(data.name || "User"),
          email: String(data.email || ""),
          role: isValidRole(data.role) ? data.role : "farmer",
          phone: String(data.phone || ""),
          state: String(data.state || "India"),
          district: String(data.district || ""),
          landSizeAcres: Number(data.landSizeAcres ?? 0),
          primaryCrops: Array.isArray(data.primaryCrops)
            ? data.primaryCrops.map(String)
            : [],
          specialization: data.specialization
            ? String(data.specialization)
            : undefined,
          qualification: data.qualification
            ? String(data.qualification)
            : undefined,
          department: data.department ? String(data.department) : undefined,
          availableForConsult:
            typeof data.availableForConsult === "boolean"
              ? data.availableForConsult
              : undefined,
          notificationsEnabled: data.notificationsEnabled !== false,
          mustChangePassword: Boolean(data.mustChangePassword),
        };
      });
      onData(items);
    },
    (err) => {
      onError
        ? onError(err)
        : handleFirestoreError(err, OperationType.LIST, "users");
    }
  );
}

export function subscribeSupportEmployees(
  db: Firestore,
  onData: (employees: SupportEmployeeRecord[]) => void,
  onError?: (err: Error) => void
): () => void {
  return onSnapshot(
    collection(db, "support_employees"),
    (snap) => {
      const items: SupportEmployeeRecord[] = snap.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          uid: String(data.uid || d.id),
          name: String(data.name || ""),
          email: String(data.email || ""),
          department: String(
            data.department || "Farmer Help & Operations Desk"
          ),
          status:
            data.status === "active" ? "active" : "pending_first_login",
          mustChangePassword: Boolean(data.mustChangePassword),
          emailDeliveryStatus:
            data.emailDeliveryStatus === "sent" ? "sent" : "outbox_generated",
          lastEmailSubject: data.lastEmailSubject
            ? String(data.lastEmailSubject)
            : undefined,
          createdBy: String(data.createdBy || ""),
          createdAtLabel: "Provisioned",
        };
      });
      onData(items);
    },
    (err) => {
      onError
        ? onError(err)
        : handleFirestoreError(err, OperationType.LIST, "support_employees");
    }
  );
}

export function subscribeMailOutbox(
  db: Firestore,
  onData: (mails: AutomatedMailRecord[]) => void,
  onError?: (err: Error) => void
): () => void {
  return onSnapshot(
    collection(db, "mail_outbox"),
    (snap) => {
      const items: AutomatedMailRecord[] = snap.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          fromAddress: String(
            data.fromAddress ||
              "BhoomiBandhu Support Access <noreply@bhoomibandhu.in>"
          ),
          replyTo: String(data.replyTo || "noreply@bhoomibandhu.in"),
          toEmail: String(data.toEmail || ""),
          employeeName: String(data.employeeName || ""),
          subject: String(data.subject || ""),
          bodyPreview: String(data.bodyPreview || ""),
          deliveryMode:
            data.deliveryMode === "smtp" ? "smtp" : "outbox_generated",
          sentAtLabel: "Automated Dispatch",
        };
      });
      onData(items);
    },
    (err) => {
      onError
        ? onError(err)
        : handleFirestoreError(err, OperationType.LIST, "mail_outbox");
    }
  );
}

export function subscribeUserNotifications(
  db: Firestore,
  userId: string,
  onData: (notifs: NotificationRecord[]) => void,
  onError?: (err: Error) => void
): () => void {
  return onSnapshot(
    query(
      collection(db, "notifications"),
      where("userId", "==", userId)
    ),
    (snap) => {
      const items: NotificationRecord[] = snap.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          userId: String(data.userId),
          category:
            data.category === "warehouse" || data.category === "system"
              ? data.category
              : "scheme",
          title: String(data.title),
          description: String(data.description),
          read: Boolean(data.read),
        };
      });
      onData(items);
    },
    (err) => {
      onError
        ? onError(err)
        : handleFirestoreError(err, OperationType.LIST, "notifications");
    }
  );
}

export function subscribeSavedSchemes(
  db: Firestore,
  userId: string,
  onData: (schemes: SavedSchemeRecord[]) => void,
  onError?: (err: Error) => void
): () => void {
  return onSnapshot(
    query(
      collection(db, "saved_schemes"),
      where("userId", "==", userId)
    ),
    (snap) => {
      const items: SavedSchemeRecord[] = snap.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          userId: String(data.userId),
          schemeId: String(data.schemeId),
          schemeName: String(data.schemeName),
          category: String(data.category),
        };
      });
      onData(items);
    },
    (err) => {
      onError
        ? onError(err)
        : handleFirestoreError(err, OperationType.LIST, "saved_schemes");
    }
  );
}

export function subscribePartnerCompanies(
  db: Firestore,
  onData: (companies: PartnerCompanyItem[]) => void,
  onError?: (err: Error) => void
): () => void {
  return onSnapshot(
    collection(db, "partner_companies"),
    (snapshot) => {
      const loaded: PartnerCompanyItem[] = snapshot.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          name: String(data.name || ""),
          category: data.category === "insurance" ? "insurance" : "loan",
          interestOrPremium: String(data.interestOrPremium || ""),
          coverageOrLimit: String(data.coverageOrLimit || ""),
          eligibilitySummary: String(data.eligibilitySummary || ""),
          contactHelpline: String(data.contactHelpline || ""),
          websiteUrl: data.websiteUrl ? String(data.websiteUrl) : undefined,
          status: data.status === "paused" ? "paused" : "active",
          createdBy: String(data.createdBy || ""),
        };
      });
      onData(loaded);
    },
    (err) => {
      console.warn("Partner companies listener notice:", err.message);
      onError?.(err);
    }
  );
}

export async function updateUserProfileFirestore(
  db: Firestore,
  uid: string,
  updates: Partial<UserProfileData>
): Promise<void> {
  const patch: Record<string, unknown> = {
    updatedAt: serverTimestamp(),
  };
  if (updates.name !== undefined) patch.name = sanitizeStr(updates.name, 100);
  if (updates.phone !== undefined) patch.phone = sanitizeStr(updates.phone, 24);
  if (updates.state !== undefined) patch.state = sanitizeStr(updates.state, 80);
  if (updates.district !== undefined) patch.district = sanitizeStr(updates.district, 80);
  if (updates.landSizeAcres !== undefined) patch.landSizeAcres = Number(updates.landSizeAcres);
  if (updates.primaryCrops !== undefined) patch.primaryCrops = updates.primaryCrops.slice(0, 10);
  if (updates.specialization !== undefined) patch.specialization = sanitizeStr(updates.specialization, 100);
  if (updates.qualification !== undefined) patch.qualification = sanitizeStr(updates.qualification, 100);
  if (updates.department !== undefined) patch.department = sanitizeStr(updates.department, 80);
  if (updates.availableForConsult !== undefined) patch.availableForConsult = Boolean(updates.availableForConsult);
  if (updates.notificationsEnabled !== undefined) patch.notificationsEnabled = Boolean(updates.notificationsEnabled);
  if (updates.mustChangePassword !== undefined) patch.mustChangePassword = Boolean(updates.mustChangePassword);

  try {
    await updateDoc(doc(db, "users", uid), patch);
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `users/${uid}`);
  }
}

export async function adminUpdateUserRoleFirestore(
  db: Firestore,
  uid: string,
  nextRole: UserRole
): Promise<void> {
  try {
    await updateDoc(doc(db, "users", uid), {
      role: nextRole,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `users/${uid}`);
  }
}

export async function markNotificationReadFirestore(
  db: Firestore,
  notifId: string
): Promise<void> {
  try {
    await updateDoc(doc(db, "notifications", notifId), {
      read: true,
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `notifications/${notifId}`);
  }
}

export async function saveSchemeFirestore(
  db: Firestore,
  userId: string,
  scheme: SchemeItem
): Promise<void> {
  try {
    await addDoc(collection(db, "saved_schemes"), {
      userId,
      schemeId: scheme.id,
      schemeName: sanitizeStr(scheme.name, 120),
      category: scheme.category,
      createdAt: serverTimestamp(),
    });
    await addDoc(collection(db, "notifications"), {
      userId,
      category: "scheme",
      title: `Scheme Bookmarked: ${sanitizeStr(scheme.shortName || scheme.name, 80)}`,
      description: "Quick access saved to your BhoomiBandhu dashboard.",
      read: false,
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, "saved_schemes");
  }
}

export async function deleteSavedSchemeFirestore(
  db: Firestore,
  savedDocId: string
): Promise<void> {
  try {
    await deleteDoc(doc(db, "saved_schemes", savedDocId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `saved_schemes/${savedDocId}`);
  }
}

export async function addPartnerCompanyFirestore(
  db: Firestore,
  userId: string,
  payload: AddPartnerCompanyPayload
): Promise<void> {
  const rawWebsite = payload.websiteUrl?.trim() || "";
  const safeWebsite = rawWebsite ? getSafeExternalUrl(rawWebsite) : null;

  try {
    await addDoc(collection(db, "partner_companies"), {
      name: sanitizeStr(payload.name, 120),
      category: payload.category,
      interestOrPremium: sanitizeStr(payload.interestOrPremium, 100),
      coverageOrLimit: sanitizeStr(payload.coverageOrLimit, 100),
      eligibilitySummary: sanitizeStr(payload.eligibilitySummary, 300),
      contactHelpline: sanitizeStr(payload.contactHelpline, 60),
      ...(safeWebsite ? { websiteUrl: safeWebsite } : {}),
      status: "active",
      createdBy: userId,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, "partner_companies");
  }
}

export async function togglePartnerCompanyStatusFirestore(
  db: Firestore,
  companyId: string,
  nextStatus: "active" | "paused"
): Promise<void> {
  try {
    await updateDoc(doc(db, "partner_companies", companyId), {
      status: nextStatus,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `partner_companies/${companyId}`);
  }
}

export async function deletePartnerCompanyFirestore(
  db: Firestore,
  companyId: string
): Promise<void> {
  try {
    await deleteDoc(doc(db, "partner_companies", companyId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `partner_companies/${companyId}`);
  }
}

export async function createSupportEmployeeFirestore(
  db: Firestore,
  adminUid: string,
  newUid: string,
  employeeData: {
    cleanName: string;
    cleanEmail: string;
    cleanDept: string;
    deliveryMode: "smtp" | "outbox_generated";
    generatedMail: {
      fromAddress: string;
      replyTo: string;
      toEmail: string;
      employeeName: string;
      subject: string;
      bodyText: string;
    };
  }
): Promise<{ employeeDocId: string; mailDocId: string }> {
  const { cleanName, cleanEmail, cleanDept, deliveryMode, generatedMail } =
    employeeData;

  await setDoc(doc(db, "users", newUid), {
    uid: newUid,
    name: cleanName,
    email: cleanEmail,
    role: "support_staff",
    department: cleanDept,
    phone: "",
    state: "India",
    district: "",
    landSizeAcres: 0,
    primaryCrops: [],
    availableForConsult: false,
    notificationsEnabled: true,
    mustChangePassword: true,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  await setDoc(doc(db, "support_employees", newUid), {
    uid: newUid,
    name: cleanName,
    email: cleanEmail,
    department: cleanDept,
    status: "pending_first_login",
    mustChangePassword: true,
    emailDeliveryStatus:
      deliveryMode === "smtp" ? "sent" : "outbox_generated",
    lastEmailSubject: generatedMail.subject,
    createdBy: adminUid,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  const mailDocRef = await addDoc(collection(db, "mail_outbox"), {
    fromAddress: generatedMail.fromAddress,
    replyTo: generatedMail.replyTo,
    toEmail: generatedMail.toEmail,
    employeeName: generatedMail.employeeName,
    subject: generatedMail.subject,
    bodyPreview: generatedMail.bodyText,
    deliveryMode,
    createdBy: adminUid,
    createdAt: serverTimestamp(),
  });

  return { employeeDocId: newUid, mailDocId: mailDocRef.id };
}
