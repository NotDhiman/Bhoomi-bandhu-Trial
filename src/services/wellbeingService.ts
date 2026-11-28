import {
  collection,
  doc,
  onSnapshot,
  query,
  where,
  addDoc,
  setDoc,
  updateDoc,
  serverTimestamp,
  type Firestore,
} from "firebase/firestore";
import type { PsychiatristProfileItem } from "../data/bhoomiData";
import { handleFirestoreError, OperationType } from "../firebase";

export interface ConsultationRecord {
  id: string;
  farmerId: string;
  farmerName: string;
  farmerState?: string;
  psychiatristId: string;
  psychiatristName: string;
  preferredSlot: string;
  language: string;
  concernTopic: string;
  notes: string;
  doctorResponse?: string;
  status: "requested" | "scheduled" | "completed" | "cancelled";
}

export interface BookPsychiatristSessionPayload {
  psychiatrist: PsychiatristProfileItem;
  preferredSlot: string;
  language: string;
  concernTopic: string;
  notes: string;
}

export interface UpdateConsultationStatusPayload {
  consultationId: string;
  status: "scheduled" | "completed" | "cancelled";
  doctorResponse?: string;
}

export const PSYCH_PREFS_KEY = "bhoomi_psych_prefs_v1";

export function readPsychPrefsMap(): Record<string, Partial<PsychiatristProfileItem>> {
  try {
    const raw = window.localStorage.getItem(PSYCH_PREFS_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as unknown;
    return parsed && typeof parsed === "object"
      ? (parsed as Record<string, Partial<PsychiatristProfileItem>>)
      : {};
  } catch {
    return {};
  }
}

export function writePsychPrefsMap(
  map: Record<string, Partial<PsychiatristProfileItem>>
): void {
  try {
    window.localStorage.setItem(PSYCH_PREFS_KEY, JSON.stringify(map));
  } catch {
    // ignore storage quota errors
  }
}

function sanitizeStr(val: string, maxLen: number): string {
  return val.trim().slice(0, maxLen);
}

export function subscribePsychiatrists(
  db: Firestore,
  onData: (items: PsychiatristProfileItem[]) => void,
  onError?: (err: Error) => void
): () => void {
  return onSnapshot(
    collection(db, "psychiatrists"),
    (snapshot) => {
      const loaded: PsychiatristProfileItem[] = snapshot.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          userId: String(data.userId || d.id),
          name: String(data.name || ""),
          qualification: String(data.qualification || "MD Psychiatry"),
          specialization: String(
            data.specialization || "Farmer Mental Health & Stress Support"
          ),
          languages: Array.isArray(data.languages)
            ? data.languages.map(String)
            : ["Hindi", "English"],
          experienceYears: Number(data.experienceYears ?? 5),
          state: String(data.state || "India"),
          bio: String(data.bio || ""),
          availableForConsult: data.availableForConsult !== false,
        };
      });
      onData(loaded);
    },
    (err) => {
      console.warn("Psychiatrists listener notice:", err.message);
      onError?.(err);
    }
  );
}

export function subscribeUserConsultations(
  db: Firestore,
  userId: string,
  onData: (items: ConsultationRecord[]) => void,
  onError?: (err: Error) => void
): () => void {
  return onSnapshot(
    query(
      collection(db, "psychiatrist_consultations"),
      where("farmerId", "==", userId)
    ),
    (snap) => {
      const items: ConsultationRecord[] = snap.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          farmerId: String(data.farmerId),
          farmerName: String(data.farmerName),
          farmerState: data.farmerState ? String(data.farmerState) : undefined,
          psychiatristId: String(data.psychiatristId),
          psychiatristName: String(data.psychiatristName),
          preferredSlot: String(data.preferredSlot),
          language: String(data.language),
          concernTopic: String(data.concernTopic),
          notes: String(data.notes),
          doctorResponse: data.doctorResponse
            ? String(data.doctorResponse)
            : undefined,
          status: data.status,
        };
      });
      onData(items);
    },
    (err) => {
      onError
        ? onError(err)
        : handleFirestoreError(
            err,
            OperationType.LIST,
            "psychiatrist_consultations"
          );
    }
  );
}

export function subscribePsychiatristRequests(
  db: Firestore,
  psychiatristId: string,
  onData: (items: ConsultationRecord[]) => void,
  onError?: (err: Error) => void
): () => void {
  return onSnapshot(
    query(
      collection(db, "psychiatrist_consultations"),
      where("psychiatristId", "==", psychiatristId)
    ),
    (snap) => {
      const items: ConsultationRecord[] = snap.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          farmerId: String(data.farmerId),
          farmerName: String(data.farmerName),
          farmerState: data.farmerState ? String(data.farmerState) : undefined,
          psychiatristId: String(data.psychiatristId),
          psychiatristName: String(data.psychiatristName),
          preferredSlot: String(data.preferredSlot),
          language: String(data.language),
          concernTopic: String(data.concernTopic),
          notes: String(data.notes),
          doctorResponse: data.doctorResponse
            ? String(data.doctorResponse)
            : undefined,
          status: data.status,
        };
      });
      onData(items);
    },
    (err) => {
      onError
        ? onError(err)
        : handleFirestoreError(
            err,
            OperationType.LIST,
            "psychiatrist_consultations"
          );
    }
  );
}

export function subscribeAllConsultations(
  db: Firestore,
  onData: (items: ConsultationRecord[]) => void,
  onError?: (err: Error) => void
): () => void {
  return onSnapshot(
    collection(db, "psychiatrist_consultations"),
    (snap) => {
      const items: ConsultationRecord[] = snap.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          farmerId: String(data.farmerId),
          farmerName: String(data.farmerName),
          farmerState: data.farmerState ? String(data.farmerState) : undefined,
          psychiatristId: String(data.psychiatristId),
          psychiatristName: String(data.psychiatristName),
          preferredSlot: String(data.preferredSlot),
          language: String(data.language),
          concernTopic: String(data.concernTopic),
          notes: String(data.notes),
          doctorResponse: data.doctorResponse
            ? String(data.doctorResponse)
            : undefined,
          status: data.status,
        };
      });
      onData(items);
    },
    (err) => {
      onError
        ? onError(err)
        : handleFirestoreError(
            err,
            OperationType.LIST,
            "psychiatrist_consultations"
          );
    }
  );
}

export async function bookPsychiatristSessionFirestore(
  db: Firestore,
  userId: string,
  farmerName: string,
  farmerState: string,
  payload: BookPsychiatristSessionPayload
): Promise<void> {
  try {
    await addDoc(collection(db, "psychiatrist_consultations"), {
      farmerId: userId,
      farmerName: sanitizeStr(farmerName || "Farmer", 100),
      farmerState: sanitizeStr(farmerState || "India", 80),
      psychiatristId: sanitizeStr(payload.psychiatrist.userId, 128),
      psychiatristName: sanitizeStr(payload.psychiatrist.name, 100),
      preferredSlot: sanitizeStr(payload.preferredSlot, 60),
      language: sanitizeStr(payload.language, 40),
      concernTopic: sanitizeStr(payload.concernTopic, 120),
      notes: sanitizeStr(payload.notes, 1000),
      status: "requested",
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(
      err,
      OperationType.CREATE,
      "psychiatrist_consultations"
    );
  }
}

export async function updateConsultationStatusFirestore(
  db: Firestore,
  consultationId: string,
  status: "scheduled" | "completed" | "cancelled",
  doctorResponse?: string
): Promise<void> {
  const updatePayload: Record<string, unknown> = {
    status,
    updatedAt: serverTimestamp(),
  };
  if (doctorResponse !== undefined && doctorResponse.trim()) {
    updatePayload.doctorResponse = sanitizeStr(doctorResponse, 1000);
  }
  try {
    await updateDoc(
      doc(db, "psychiatrist_consultations", consultationId),
      updatePayload
    );
  } catch (err) {
    handleFirestoreError(
      err,
      OperationType.UPDATE,
      `psychiatrist_consultations/${consultationId}`
    );
  }
}

export async function savePsychiatristProfileFirestore(
  db: Firestore,
  userId: string,
  profileData: {
    name: string;
    qualification?: string;
    specialization?: string;
    languages: string[];
    experienceYears: number;
    state: string;
    bio?: string;
    availableForConsult: boolean;
  }
): Promise<void> {
  try {
    await setDoc(
      doc(db, "psychiatrists", userId),
      {
        userId,
        name: sanitizeStr(profileData.name, 100),
        qualification: sanitizeStr(
          profileData.qualification || "MD Psychiatry",
          100
        ),
        specialization: sanitizeStr(
          profileData.specialization || "Rural Stress & Farmer Well-Being",
          120
        ),
        languages: profileData.languages,
        experienceYears: profileData.experienceYears,
        state: sanitizeStr(profileData.state || "India", 80),
        bio: profileData.bio || "Confidential consultation specialist on BhoomiBandhu.",
        availableForConsult: profileData.availableForConsult,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      },
      { merge: true }
    );
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `psychiatrists/${userId}`);
  }
}
