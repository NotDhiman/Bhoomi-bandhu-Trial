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
import type { WarehouseItem } from "../data/bhoomiData";
import { handleFirestoreError, OperationType } from "../firebase";

export interface BookingRecord {
  id: string;
  farmerId: string;
  farmerName: string;
  warehouseId: string;
  warehouseOwnerId: string;
  warehouseName: string;
  cropType: string;
  quantity: number;
  unit: "kg" | "quintal" | "ton";
  startDate: string;
  durationMonths: number;
  estimatedCostInr: number;
  notes?: string;
  status: "pending" | "approved" | "rejected" | "cancelled";
}

export interface CreateWarehouseBookingPayload {
  warehouse: WarehouseItem;
  cropType: string;
  quantity: number;
  unit: "kg" | "quintal" | "ton";
  startDate: string;
  durationMonths: number;
  estimatedCostInr: number;
  notes: string;
}

export interface CreateWarehouseListingPayload {
  name: string;
  cityState: string;
  totalCapacityMt: number;
  availableCapacityMt: number;
  pricePerQuintalMonth: number;
  facilities: string[];
  description: string;
}

export interface UpdateWarehouseListingPayload {
  warehouseId: string;
  availableCapacityMt: number;
  pricePerQuintalMonth: number;
  status: "active" | "paused";
}

export const DEMO_WAREHOUSES_KEY = "bhoomi_demo_warehouses_v1";

export function readStoredDemoWarehouses(): WarehouseItem[] {
  try {
    const raw = window.localStorage.getItem(DEMO_WAREHOUSES_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed) ? (parsed as WarehouseItem[]) : [];
  } catch {
    return [];
  }
}

export function writeStoredDemoWarehouses(items: WarehouseItem[]): void {
  try {
    window.localStorage.setItem(DEMO_WAREHOUSES_KEY, JSON.stringify(items));
  } catch {
    // ignore storage quota errors
  }
}

function sanitizeStr(val: string, maxLen: number): string {
  return val.trim().slice(0, maxLen);
}

export function subscribeWarehouses(
  db: Firestore,
  onData: (items: WarehouseItem[]) => void,
  onError?: (err: Error) => void
): () => void {
  return onSnapshot(
    collection(db, "warehouses"),
    (snapshot) => {
      const loaded: WarehouseItem[] = snapshot.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          ownerId: String(data.ownerId || ""),
          name: String(data.name || ""),
          cityState: String(data.cityState || ""),
          distanceKm: Number(data.distanceKm ?? 5.5),
          totalCapacityMt: Number(data.totalCapacityMt ?? 500),
          availableCapacityMt: Number(data.availableCapacityMt ?? 200),
          pricePerQuintalMonth: Number(data.pricePerQuintalMonth ?? 20),
          rating: 4.7,
          facilities: Array.isArray(data.facilities)
            ? data.facilities.map(String)
            : ["Dry Grain Storage"],
          description: String(data.description || ""),
          status: data.status === "paused" ? "paused" : "active",
          mapX: 52,
          mapY: 42,
          isCatalog: false,
        };
      });
      onData(loaded);
    },
    (err) => {
      console.warn("Warehouses listener notice:", err.message);
      onError?.(err);
    }
  );
}

export function subscribeUserBookings(
  db: Firestore,
  userId: string,
  onData: (items: BookingRecord[]) => void,
  onError?: (err: Error) => void
): () => void {
  return onSnapshot(
    query(collection(db, "bookings"), where("farmerId", "==", userId)),
    (snap) => {
      const items: BookingRecord[] = snap.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          farmerId: String(data.farmerId),
          farmerName: String(data.farmerName),
          warehouseId: String(data.warehouseId),
          warehouseOwnerId: String(data.warehouseOwnerId),
          warehouseName: String(data.warehouseName),
          cropType: String(data.cropType),
          quantity: Number(data.quantity),
          unit: data.unit,
          startDate: String(data.startDate),
          durationMonths: Number(data.durationMonths),
          estimatedCostInr: Number(data.estimatedCostInr),
          notes: data.notes ? String(data.notes) : undefined,
          status: data.status,
        };
      });
      onData(items);
    },
    (err) => {
      onError ? onError(err) : handleFirestoreError(err, OperationType.LIST, "bookings");
    }
  );
}

export function subscribeOwnerBookings(
  db: Firestore,
  ownerId: string,
  onData: (items: BookingRecord[]) => void,
  onError?: (err: Error) => void
): () => void {
  return onSnapshot(
    query(collection(db, "bookings"), where("warehouseOwnerId", "==", ownerId)),
    (snap) => {
      const items: BookingRecord[] = snap.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          farmerId: String(data.farmerId),
          farmerName: String(data.farmerName),
          warehouseId: String(data.warehouseId),
          warehouseOwnerId: String(data.warehouseOwnerId),
          warehouseName: String(data.warehouseName),
          cropType: String(data.cropType),
          quantity: Number(data.quantity),
          unit: data.unit,
          startDate: String(data.startDate),
          durationMonths: Number(data.durationMonths),
          estimatedCostInr: Number(data.estimatedCostInr),
          notes: data.notes ? String(data.notes) : undefined,
          status: data.status,
        };
      });
      onData(items);
    },
    (err) => {
      onError ? onError(err) : handleFirestoreError(err, OperationType.LIST, "bookings");
    }
  );
}

export function subscribeAllBookings(
  db: Firestore,
  onData: (items: BookingRecord[]) => void,
  onError?: (err: Error) => void
): () => void {
  return onSnapshot(
    collection(db, "bookings"),
    (snap) => {
      const items: BookingRecord[] = snap.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          farmerId: String(data.farmerId),
          farmerName: String(data.farmerName),
          warehouseId: String(data.warehouseId),
          warehouseOwnerId: String(data.warehouseOwnerId),
          warehouseName: String(data.warehouseName),
          cropType: String(data.cropType),
          quantity: Number(data.quantity),
          unit: data.unit,
          startDate: String(data.startDate),
          durationMonths: Number(data.durationMonths),
          estimatedCostInr: Number(data.estimatedCostInr),
          notes: data.notes ? String(data.notes) : undefined,
          status: data.status,
        };
      });
      onData(items);
    },
    (err) => {
      onError ? onError(err) : handleFirestoreError(err, OperationType.LIST, "bookings");
    }
  );
}

export async function createWarehouseBookingFirestore(
  db: Firestore,
  userId: string,
  farmerName: string,
  payload: CreateWarehouseBookingPayload
): Promise<void> {
  try {
    await addDoc(collection(db, "bookings"), {
      farmerId: userId,
      farmerName: sanitizeStr(farmerName || "Farmer", 100),
      warehouseId: sanitizeStr(payload.warehouse.id, 128),
      warehouseOwnerId: sanitizeStr(payload.warehouse.ownerId, 128),
      warehouseName: sanitizeStr(payload.warehouse.name, 120),
      cropType: sanitizeStr(payload.cropType, 60),
      quantity: Number(payload.quantity),
      unit: payload.unit,
      startDate: sanitizeStr(payload.startDate, 20),
      durationMonths: Math.trunc(payload.durationMonths),
      estimatedCostInr: Number(payload.estimatedCostInr),
      ...(payload.notes.trim() ? { notes: sanitizeStr(payload.notes, 400) } : {}),
      status: "pending",
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    await addDoc(collection(db, "notifications"), {
      userId,
      category: "warehouse",
      title: `Storage request sent: ${sanitizeStr(payload.warehouse.name, 80)}`,
      description: `${payload.quantity} ${payload.unit} of ${payload.cropType} for ${payload.durationMonths} month(s).`,
      read: false,
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, "bookings");
  }
}

export async function updateBookingStatusFirestore(
  db: Firestore,
  bookingId: string,
  status: "approved" | "rejected" | "cancelled"
): Promise<void> {
  try {
    await updateDoc(doc(db, "bookings", bookingId), {
      status,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `bookings/${bookingId}`);
  }
}

export async function createWarehouseListingFirestore(
  db: Firestore,
  userId: string,
  payload: CreateWarehouseListingPayload
): Promise<void> {
  try {
    await addDoc(collection(db, "warehouses"), {
      ownerId: userId,
      name: sanitizeStr(payload.name, 120),
      cityState: sanitizeStr(payload.cityState, 120),
      distanceKm: 4.5,
      totalCapacityMt: Number(payload.totalCapacityMt),
      availableCapacityMt: Number(payload.availableCapacityMt),
      pricePerQuintalMonth: Number(payload.pricePerQuintalMonth),
      facilities: payload.facilities.slice(0, 8).map((f) => sanitizeStr(f, 40)),
      description: sanitizeStr(payload.description, 600),
      status: "active",
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, "warehouses");
  }
}

export async function updateWarehouseListingFirestore(
  db: Firestore,
  warehouseId: string,
  payload: {
    availableCapacityMt: number;
    pricePerQuintalMonth: number;
    status: "active" | "paused";
  }
): Promise<void> {
  try {
    await updateDoc(doc(db, "warehouses", warehouseId), {
      availableCapacityMt: Number(payload.availableCapacityMt),
      pricePerQuintalMonth: Number(payload.pricePerQuintalMonth),
      status: payload.status,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `warehouses/${warehouseId}`);
  }
}
