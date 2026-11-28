import {
  collection,
  doc,
  onSnapshot,
  query,
  where,
  addDoc,
  updateDoc,
  serverTimestamp,
  type Firestore,
} from "firebase/firestore";
import { handleFirestoreError, OperationType } from "../firebase";
import { parseFirestoreTimestampToIso } from "../utils/supportTicketStats";

export interface SupportTicketRecord {
  id: string;
  userId: string;
  category: "support" | "complaint" | "wellbeing";
  subject: string;
  message: string;
  priority?: "normal" | "urgent";
  assignedEmployeeId?: string;
  assignedEmployeeName?: string;
  employeeReply?: string;
  status: "open" | "in_review" | "resolved";
  createdAtIso?: string;
  updatedAtIso?: string;
}

export interface SubmitSupportTicketPayload {
  category: "support" | "complaint" | "wellbeing";
  subject: string;
  message: string;
  priority?: "normal" | "urgent";
}

export interface UpdateSupportTicketPayload {
  ticketId: string;
  status: "open" | "in_review" | "resolved";
  employeeReply?: string;
  priority?: "normal" | "urgent";
  claimTicket?: boolean;
}

function sanitizeStr(val: string, maxLen: number): string {
  return val.trim().slice(0, maxLen);
}

export function subscribeUserTickets(
  db: Firestore,
  userId: string,
  onData: (items: SupportTicketRecord[]) => void,
  onError?: (err: Error) => void
): () => void {
  return onSnapshot(
    query(collection(db, "support_tickets"), where("userId", "==", userId)),
    (snap) => {
      const items: SupportTicketRecord[] = snap.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          userId: String(data.userId),
          category:
            data.category === "complaint"
              ? "complaint"
              : data.category === "wellbeing"
              ? "wellbeing"
              : "support",
          subject: String(data.subject),
          message: String(data.message),
          priority: data.priority === "urgent" ? "urgent" : "normal",
          assignedEmployeeId: data.assignedEmployeeId
            ? String(data.assignedEmployeeId)
            : undefined,
          assignedEmployeeName: data.assignedEmployeeName
            ? String(data.assignedEmployeeName)
            : undefined,
          employeeReply: data.employeeReply
            ? String(data.employeeReply)
            : undefined,
          status: data.status,
          createdAtIso: parseFirestoreTimestampToIso(data.createdAt),
          updatedAtIso: parseFirestoreTimestampToIso(data.updatedAt),
        };
      });
      onData(items);
    },
    (err) => {
      onError
        ? onError(err)
        : handleFirestoreError(err, OperationType.LIST, "support_tickets");
    }
  );
}

export function subscribeStaffTickets(
  db: Firestore,
  onData: (items: SupportTicketRecord[]) => void,
  onError?: (err: Error) => void
): () => void {
  return onSnapshot(
    collection(db, "support_tickets"),
    (snap) => {
      const items: SupportTicketRecord[] = snap.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          userId: String(data.userId),
          category:
            data.category === "complaint"
              ? "complaint"
              : data.category === "wellbeing"
              ? "wellbeing"
              : "support",
          subject: String(data.subject),
          message: String(data.message),
          priority: data.priority === "urgent" ? "urgent" : "normal",
          assignedEmployeeId: data.assignedEmployeeId
            ? String(data.assignedEmployeeId)
            : undefined,
          assignedEmployeeName: data.assignedEmployeeName
            ? String(data.assignedEmployeeName)
            : undefined,
          employeeReply: data.employeeReply
            ? String(data.employeeReply)
            : undefined,
          status: data.status,
          createdAtIso: parseFirestoreTimestampToIso(data.createdAt),
          updatedAtIso: parseFirestoreTimestampToIso(data.updatedAt),
        };
      });
      onData(items);
    },
    (err) => {
      onError
        ? onError(err)
        : handleFirestoreError(err, OperationType.LIST, "support_tickets");
    }
  );
}

export async function submitSupportTicketFirestore(
  db: Firestore,
  userId: string,
  payload: SubmitSupportTicketPayload
): Promise<void> {
  const priority =
    payload.category === "complaint" || payload.priority === "urgent"
      ? "urgent"
      : "normal";

  try {
    await addDoc(collection(db, "support_tickets"), {
      userId,
      category: payload.category,
      subject: sanitizeStr(payload.subject, 120),
      message: sanitizeStr(payload.message, 1000),
      priority,
      status: "open",
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, "support_tickets");
  }
}

export async function updateSupportTicketFirestore(
  db: Firestore,
  staffUserId: string,
  staffName: string,
  payload: UpdateSupportTicketPayload
): Promise<void> {
  const updatePayload: Record<string, unknown> = {
    status: payload.status,
    updatedAt: serverTimestamp(),
  };
  if (payload.priority) updatePayload.priority = payload.priority;
  if (payload.employeeReply !== undefined && payload.employeeReply.trim()) {
    updatePayload.employeeReply = sanitizeStr(payload.employeeReply, 1000);
  }
  if (payload.claimTicket) {
    updatePayload.assignedEmployeeId = staffUserId;
    updatePayload.assignedEmployeeName = staffName;
  }
  try {
    await updateDoc(
      doc(db, "support_tickets", payload.ticketId),
      updatePayload
    );
  } catch (err) {
    handleFirestoreError(
      err,
      OperationType.UPDATE,
      `support_tickets/${payload.ticketId}`
    );
  }
}
