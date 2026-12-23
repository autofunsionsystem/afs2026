import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  type Timestamp,
} from 'firebase/firestore';
import { auth, db, handleFirestoreError, OperationType } from './firebase';
import type { CustomerCompany, CustomerCompanyFormValues } from './types';

const COMPANIES_COLLECTION = 'customerCompanies';

function makeDocId(): string {
  // Produces alphanumeric/underscore IDs strictly matching ^[a-zA-Z0-9_\-]+$
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `cf_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
}

function mapDocToCompany(id: string, data: Record<string, unknown>): CustomerCompany {
  return {
    id,
    company_name: typeof data.company_name === 'string' ? data.company_name : '',
    contact_name: typeof data.contact_name === 'string' ? data.contact_name : '',
    phone: typeof data.phone === 'string' ? data.phone : '',
    address: typeof data.address === 'string' ? data.address : '',
    latitude: typeof data.latitude === 'number' && Number.isFinite(data.latitude) ? data.latitude : null,
    longitude: typeof data.longitude === 'number' && Number.isFinite(data.longitude) ? data.longitude : null,
    ownerId: typeof data.ownerId === 'string' ? data.ownerId : '',
    ownerEmail: typeof data.ownerEmail === 'string' ? data.ownerEmail : '',
    createdAt: (data.createdAt as Timestamp | null) ?? null,
    updatedAt: (data.updatedAt as Timestamp | null) ?? null,
  };
}

/**
 * Fetches companies authorized for the signed-in user:
 * - Admins see all records
 * - Regular users query strictly their own records (ownerId == uid)
 */
export async function fetchCompanies(isAdmin: boolean): Promise<CustomerCompany[]> {
  const user = auth.currentUser;
  if (!user) return [];

  try {
    const colRef = collection(db, COMPANIES_COLLECTION);
    const q = isAdmin
      ? query(colRef, limit(500))
      : query(colRef, where('ownerId', '==', user.uid), limit(500));

    const snapshot = await getDocs(q);
    const items = snapshot.docs.map((d) => mapDocToCompany(d.id, d.data() as Record<string, unknown>));

    // Sort newest first in memory to avoid requiring composite Firestore indexes
    items.sort((a, b) => {
      const aTime = a.createdAt?.toMillis?.() ?? 0;
      const bTime = b.createdAt?.toMillis?.() ?? 0;
      return bTime - aTime;
    });

    return items;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, COMPANIES_COLLECTION);
  }
}

export async function createCompany(values: CustomerCompanyFormValues): Promise<CustomerCompany> {
  const user = auth.currentUser;
  if (!user) {
    throw new Error('Bạn cần đăng nhập để thêm công ty.');
  }

  const id = makeDocId();
  const docPath = `${COMPANIES_COLLECTION}/${id}`;
  const payload = {
    company_name: values.company_name.trim(),
    contact_name: values.contact_name.trim(),
    phone: values.phone.trim(),
    address: values.address.trim(),
    latitude: null,
    longitude: null,
    ownerId: user.uid,
    ownerEmail: user.email ?? '',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, COMPANIES_COLLECTION, id), payload);
    const createdSnap = await getDoc(doc(db, COMPANIES_COLLECTION, id));
    if (createdSnap.exists()) {
      return mapDocToCompany(createdSnap.id, createdSnap.data() as Record<string, unknown>);
    }
    return {
      id,
      company_name: payload.company_name,
      contact_name: payload.contact_name,
      phone: payload.phone,
      address: payload.address,
      latitude: null,
      longitude: null,
      ownerId: user.uid,
      ownerEmail: payload.ownerEmail,
      createdAt: null,
      updatedAt: null,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, docPath);
  }
}

export async function updateCompany(
  existing: CustomerCompany,
  values: CustomerCompanyFormValues
): Promise<{ company: CustomerCompany; addressChanged: boolean }> {
  const user = auth.currentUser;
  if (!user) {
    throw new Error('Bạn cần đăng nhập để cập nhật công ty.');
  }

  const nextAddress = values.address.trim();
  const addressChanged = nextAddress !== existing.address.trim();
  const docPath = `${COMPANIES_COLLECTION}/${existing.id}`;

  const updatePayload = {
    company_name: values.company_name.trim(),
    contact_name: values.contact_name.trim(),
    phone: values.phone.trim(),
    address: nextAddress,
    // Clear coordinates when address changes; preserve coordinates otherwise
    latitude: addressChanged ? null : existing.latitude,
    longitude: addressChanged ? null : existing.longitude,
    updatedAt: serverTimestamp(),
  };

  try {
    await updateDoc(doc(db, COMPANIES_COLLECTION, existing.id), updatePayload);
    return {
      addressChanged,
      company: {
        ...existing,
        company_name: updatePayload.company_name,
        contact_name: updatePayload.contact_name,
        phone: updatePayload.phone,
        address: updatePayload.address,
        latitude: updatePayload.latitude,
        longitude: updatePayload.longitude,
      },
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, docPath);
  }
}

export async function deleteCompany(id: string): Promise<void> {
  const docPath = `${COMPANIES_COLLECTION}/${id}`;
  try {
    await deleteDoc(doc(db, COMPANIES_COLLECTION, id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, docPath);
  }
}

async function persistCompanyCoords(
  id: string,
  latitude: number,
  longitude: number
): Promise<void> {
  const docPath = `${COMPANIES_COLLECTION}/${id}`;
  try {
    await updateDoc(doc(db, COMPANIES_COLLECTION, id), {
      latitude,
      longitude,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, docPath);
  }
}

/**
 * Calls server-side /api/geocode (Nominatim with Vietnamese progressive fallback)
 * and persists the resolved coordinates to Firestore.
 */
export async function geocodeCompany(
  id: string,
  address: string
): Promise<{ latitude: number | null; longitude: number | null }> {
  const user = auth.currentUser;
  const trimmed = address.trim();
  if (!user || !trimmed) {
    return { latitude: null, longitude: null };
  }

  const token = await user.getIdToken();
  const response = await fetch('/api/geocode', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ id, address: trimmed }),
  });

  if (!response.ok) {
    return { latitude: null, longitude: null };
  }

  const data = (await response.json()) as {
    latitude: number | null;
    longitude: number | null;
  };

  if (typeof data.latitude === 'number' && typeof data.longitude === 'number') {
    await persistCompanyCoords(id, data.latitude, data.longitude);
    return { latitude: data.latitude, longitude: data.longitude };
  }

  return { latitude: null, longitude: null };
}

/**
 * Finds companies with an address but missing coordinates (up to 10 per run),
 * resolves them through the server-side rate-limited Nominatim queue, and saves them.
 */
export async function geocodePendingCompanies(
  companies: CustomerCompany[]
): Promise<{ updatedCount: number; remainingCount: number }> {
  const user = auth.currentUser;
  if (!user) return { updatedCount: 0, remainingCount: 0 };

  const pending = companies.filter(
    (c) => c.address.trim().length > 0 && (c.latitude === null || c.longitude === null)
  );
  if (pending.length === 0) {
    return { updatedCount: 0, remainingCount: 0 };
  }

  const token = await user.getIdToken();
  const response = await fetch('/api/geocode-batch', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({
      items: pending.map((c) => ({ id: c.id, address: c.address.trim() })),
    }),
  });

  if (!response.ok) {
    return { updatedCount: 0, remainingCount: pending.length };
  }

  const data = (await response.json()) as {
    results: Array<{ id: string; latitude: number | null; longitude: number | null }>;
    updatedCount: number;
    remainingCount: number;
  };

  let savedCount = 0;
  for (const item of data.results) {
    if (typeof item.latitude === 'number' && typeof item.longitude === 'number') {
      try {
        await persistCompanyCoords(item.id, item.latitude, item.longitude);
        savedCount += 1;
      } catch {
        // Keep moving through remaining resolved results
      }
    }
  }

  return {
    updatedCount: savedCount,
    remainingCount: data.remainingCount,
  };
}
