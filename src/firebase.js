const PROJECT_ID = 'onluaquan';
const FIRESTORE_COLLECTION_URL = `https://firestore.googleapis.com/v1/projects/${PROJECT_ID}/databases/(default)/documents/cafe_selections`;
const LOCAL_HISTORY_KEY = 'ruondicf_choices_history';

function readLocalHistory() {
  try {
    const raw = localStorage.getItem(LOCAL_HISTORY_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

async function fetchWithTimeout(url, options = {}, timeoutMs = 15000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...options, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

export async function saveCafeChoice(payload) {
  const nowIso = new Date().toISOString();
  const docData = {
    recipient: 'Trần Ngọc Oanh',
    sender: 'Khanh Ng',
    appointmentTime: '10:00 sáng 13/05/2026',
    selectionType: payload.selectionType, // 'preset' | 'custom'
    cafeId: payload.cafeId || '',
    cafeName: payload.cafeName,
    travelTime: payload.travelTime || '',
    note: payload.note || '',
    clientCreatedAt: nowIso,
  };

  // Lưu ngay vào mảng lịch sử trong localStorage (giữ tất cả các lần gửi)
  try {
    const history = readLocalHistory();
    history.unshift({
      ...docData,
      localId: `${nowIso}-${Math.random().toString(36).slice(2, 7)}`,
    });
    localStorage.setItem(LOCAL_HISTORY_KEY, JSON.stringify(history));
  } catch {
    // Bỏ qua nếu trình duyệt chặn localStorage
  }

  // Gửi lên Firestore REST API với timeout 5 giây để không bao giờ bị treo nút gửi
  const res = await fetchWithTimeout(
    FIRESTORE_COLLECTION_URL,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        fields: {
          recipient: { stringValue: docData.recipient },
          sender: { stringValue: docData.sender },
          appointmentTime: { stringValue: docData.appointmentTime },
          selectionType: { stringValue: docData.selectionType },
          cafeId: { stringValue: docData.cafeId },
          cafeName: { stringValue: docData.cafeName },
          travelTime: { stringValue: docData.travelTime },
          note: { stringValue: docData.note },
          clientCreatedAt: { stringValue: docData.clientCreatedAt },
        },
      }),
    },
    15000,
  );

  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(`Firestore HTTP ${res.status}: ${errText}`);
  }

  const json = await res.json();
  return json.name || nowIso;
}

export async function getCafeChoices() {
  const localItems = readLocalHistory();
  let remoteItems = [];

  try {
    const res = await fetchWithTimeout(
      `${FIRESTORE_COLLECTION_URL}?pageSize=100`,
      { method: 'GET' },
      15000,
    );
    if (res.ok) {
      const json = await res.json();
      const docs = Array.isArray(json.documents) ? json.documents : [];
      remoteItems = docs.map((doc) => {
        const f = doc.fields || {};
        return {
          id: doc.name,
          recipient: f.recipient?.stringValue || '',
          sender: f.sender?.stringValue || '',
          appointmentTime: f.appointmentTime?.stringValue || '',
          selectionType: f.selectionType?.stringValue || 'preset',
          cafeId: f.cafeId?.stringValue || '',
          cafeName: f.cafeName?.stringValue || '',
          travelTime: f.travelTime?.stringValue || '',
          note: f.note?.stringValue || '',
          clientCreatedAt: f.clientCreatedAt?.stringValue || doc.createTime || '',
        };
      });
    }
  } catch (err) {
    console.warn('Không thể tải từ Firestore, dùng dữ liệu local:', err);
  }

  // Gộp và loại trùng theo clientCreatedAt + cafeName
  const mergedMap = new Map();
  for (const item of [...remoteItems, ...localItems]) {
    const key = `${item.clientCreatedAt || ''}_${item.cafeName || ''}`;
    if (!mergedMap.has(key)) {
      mergedMap.set(key, item);
    }
  }

  return Array.from(mergedMap.values()).sort((a, b) => {
    const timeA = new Date(a.clientCreatedAt || 0).getTime();
    const timeB = new Date(b.clientCreatedAt || 0).getTime();
    return timeB - timeA;
  });
}
