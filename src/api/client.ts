import type {
  FeedbackReport,
  FeedbackStatus,
  FeedbackType,
  Item,
  ItemStatus,
  Person,
  Room,
  RoomMarkDatabase,
  SchoolYear,
  StatusLog,
} from '../shared/types';

async function requestJson<T>(
  url: string,
  token: string | null,
  options?: RequestInit,
): Promise<T> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...((options?.headers as Record<string, string>) || {}),
  };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const res = await fetch(url, {
    ...options,
    headers,
  });

  const data = (await res.json().catch(() => ({}))) as T & { error?: string };
  if (!res.ok) {
    throw new Error(data.error || `Request failed (${res.status})`);
  }
  return data;
}

export function fetchAuthStatus(
  token: string | null,
): Promise<{ adminSetupRequired: boolean; user: Person | null }> {
  return requestJson('/api/auth/status', token);
}

export function setupInitialAdmin(payload: {
  full_name: string;
  email: string;
  password: string;
}): Promise<{ token: string; user: Person }> {
  return requestJson('/api/auth/setup-admin', null, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function loginWithPassword(payload: {
  email: string;
  password: string;
  expected_role?: 'super_admin' | 'custodian';
}): Promise<{ token: string; user: Person }> {
  return requestJson('/api/auth/login', null, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function logoutSession(token: string | null): Promise<{ ok: boolean }> {
  return requestJson('/api/auth/logout', token, {
    method: 'POST',
  });
}

export function changeOwnPassword(
  token: string,
  payload: { current_password: string; new_password: string },
): Promise<{ ok: boolean }> {
  return requestJson('/api/auth/change-password', token, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export interface RoomSampleSummary {
  id: string;
  name: string;
  building: string;
  itemCount: number;
}

export function fetchScanSamples(): Promise<{
  samples: { id: string; code: string; name: string }[];
  roomSamples?: RoomSampleSummary[];
}> {
  return requestJson('/api/scan-samples', null);
}

export function fetchBootstrap(token: string): Promise<RoomMarkDatabase> {
  return requestJson<RoomMarkDatabase>('/api/bootstrap', token);
}

export function fetchPublicWorkspace(): Promise<RoomMarkDatabase> {
  return requestJson<RoomMarkDatabase>('/api/public/workspace', null);
}

export function scanItemCode(
  code: string,
  token: string | null,
): Promise<{
  item: Item;
  room?: Room;
  schoolYear?: SchoolYear;
  custodian?: Person;
  logs: StatusLog[];
}> {
  return requestJson(`/api/scan/${encodeURIComponent(code)}`, token);
}

export function scanRoomCode(
  roomId: string,
  token: string | null,
): Promise<{
  room: Room;
  schoolYear?: SchoolYear;
  custodian?: Person;
  items: Item[];
}> {
  return requestJson(`/api/scan-room/${encodeURIComponent(roomId)}`, token);
}

export function createRoom(
  token: string,
  payload: {
    name: string;
    building: string;
    person_in_charge_id: string;
    school_year_id: string;
  },
): Promise<Room> {
  return requestJson<Room>('/api/rooms', token, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function updateRoom(
  token: string,
  roomId: string,
  payload: Partial<{
    name: string;
    building: string;
    person_in_charge_id: string;
  }>,
): Promise<Room> {
  return requestJson<Room>(`/api/rooms/${encodeURIComponent(roomId)}`, token, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
}

export function deleteRoom(
  token: string,
  roomId: string,
): Promise<{ deleted: string; deletedItemsCount: number }> {
  return requestJson<{ deleted: string; deletedItemsCount: number }>(
    `/api/rooms/${encodeURIComponent(roomId)}`,
    token,
    {
      method: 'DELETE',
    },
  );
}

export function uploadItemImage(
  token: string,
  dataUrl: string,
): Promise<{ image_url: string }> {
  return requestJson<{ image_url: string }>('/api/uploads/item-image', token, {
    method: 'POST',
    body: JSON.stringify({ dataUrl }),
  });
}

export function createItem(
  token: string,
  payload: {
    room_id: string;
    name: string;
    category: string;
    serial_number: string;
    quantity: number;
    image_url?: string;
    status: ItemStatus;
    notes: string;
    code?: string;
  },
): Promise<{ item: Item; log: StatusLog }> {
  return requestJson<{ item: Item; log: StatusLog }>('/api/items', token, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function updateItem(
  token: string,
  itemId: string,
  payload: Partial<{
    name: string;
    category: string;
    serial_number: string;
    quantity: number;
    image_url: string;
    notes: string;
    room_id: string;
    status: ItemStatus;
  }>,
): Promise<Item> {
  return requestJson<Item>(`/api/items/${encodeURIComponent(itemId)}`, token, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
}

export function deleteItem(
  token: string,
  itemId: string,
): Promise<{ deleted: string }> {
  return requestJson<{ deleted: string }>(
    `/api/items/${encodeURIComponent(itemId)}`,
    token,
    {
      method: 'DELETE',
    },
  );
}

export function deleteItemsBulk(
  token: string,
  itemIds: string[],
): Promise<{ deletedIds: string[]; deletedCount: number }> {
  return requestJson<{ deletedIds: string[]; deletedCount: number }>(
    '/api/items/bulk-delete',
    token,
    {
      method: 'POST',
      body: JSON.stringify({ item_ids: itemIds }),
    },
  );
}

export function updateItemStatus(
  token: string,
  itemId: string,
  payload: {
    status: ItemStatus;
    notes: string;
  },
): Promise<{ item: Item; log: StatusLog }> {
  return requestJson<{ item: Item; log: StatusLog }>(
    `/api/items/${encodeURIComponent(itemId)}/status`,
    token,
    {
      method: 'POST',
      body: JSON.stringify(payload),
    },
  );
}

export function createPerson(
  token: string,
  payload: {
    full_name: string;
    email: string;
    role: 'super_admin' | 'custodian';
    password?: string;
    is_active: boolean;
  },
): Promise<Person> {
  return requestJson<Person>('/api/persons', token, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function updatePerson(
  token: string,
  personId: string,
  payload: {
    full_name?: string;
    email?: string;
    role?: 'super_admin' | 'custodian';
    password?: string;
    clear_password?: boolean;
    is_active?: boolean;
  },
): Promise<Person> {
  return requestJson<Person>(`/api/persons/${encodeURIComponent(personId)}`, token, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
}

export function deletePerson(
  token: string,
  personId: string,
): Promise<{ deleted: string }> {
  return requestJson<{ deleted: string }>(
    `/api/persons/${encodeURIComponent(personId)}`,
    token,
    {
      method: 'DELETE',
    },
  );
}

export function createSchoolYear(
  token: string,
  payload: {
    name: string;
    semester: string;
    start_date: string;
    end_date: string;
    set_as_current: boolean;
  },
): Promise<SchoolYear> {
  return requestJson<SchoolYear>('/api/school-years', token, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function activateSchoolYear(token: string, id: string): Promise<SchoolYear> {
  return requestJson<SchoolYear>(
    `/api/school-years/${encodeURIComponent(id)}/activate`,
    token,
    {
      method: 'POST',
    },
  );
}

export function submitFeedback(
  token: string | null,
  payload: {
    type: FeedbackType;
    subject: string;
    message: string;
    room_id?: string;
    item_code?: string;
    reporter_name?: string;
    reporter_contact?: string;
    source_role?: 'guest' | 'scanner';
  },
): Promise<{ report: FeedbackReport }> {
  return requestJson<{ report: FeedbackReport }>('/api/feedback', token, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function updateFeedbackReport(
  token: string,
  reportId: string,
  payload: {
    status?: FeedbackStatus;
    admin_note?: string;
  },
): Promise<FeedbackReport> {
  return requestJson<FeedbackReport>(`/api/feedback/${encodeURIComponent(reportId)}`, token, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
}

export function deleteFeedbackReport(
  token: string,
  reportId: string,
): Promise<{ deleted: string }> {
  return requestJson<{ deleted: string }>(`/api/feedback/${encodeURIComponent(reportId)}`, token, {
    method: 'DELETE',
  });
}

