import type { IncomingMessage, ServerResponse } from "node:http";

const FIRESTORE_PROJECT_ID = (
  process.env.FIREBASE_PROJECT_ID || "agaram-dhines-online-academy"
)
  .trim()
  .replace(/[^a-z0-9-]/gi, "");

const BASE = `https://firestore.googleapis.com/v1/projects/${FIRESTORE_PROJECT_ID}/databases/(default)/documents`;
const WEEKLY_MIN_GAP_MS = 6.5 * 24 * 60 * 60 * 1000;
const MAX_WEEKLY_BACKUPS = 16;

const sendJson = (res: ServerResponse, status: number, payload: unknown) => {
  res.statusCode = status;
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader("Cache-Control", "no-store");
  res.end(JSON.stringify(payload));
};

function fromFirestoreValue(v: any): any {
  if (!v || typeof v !== "object") return null;
  if ("stringValue" in v) return v.stringValue;
  if ("integerValue" in v) return Number(v.integerValue);
  if ("doubleValue" in v) return Number(v.doubleValue);
  if ("booleanValue" in v) return Boolean(v.booleanValue);
  if ("nullValue" in v) return null;
  if ("timestampValue" in v) return v.timestampValue;
  if ("arrayValue" in v) {
    const arr = Array.isArray(v.arrayValue?.values) ? v.arrayValue.values : [];
    return arr.map(fromFirestoreValue);
  }
  if ("mapValue" in v) {
    const out: Record<string, any> = {};
    const fields = v.mapValue?.fields || {};
    for (const [k, val] of Object.entries(fields)) {
      out[k] = fromFirestoreValue(val);
    }
    return out;
  }
  return null;
}

function toFirestoreValue(val: any): any {
  if (val === null || val === undefined) return { nullValue: null };
  if (typeof val === "boolean") return { booleanValue: val };
  if (typeof val === "number") {
    if (!Number.isFinite(val)) return { integerValue: "0" };
    return Number.isInteger(val) ? { integerValue: String(val) } : { doubleValue: val };
  }
  if (typeof val === "string") return { stringValue: val };
  if (Array.isArray(val)) {
    return { arrayValue: { values: val.map(toFirestoreValue) } };
  }
  if (typeof val === "object") {
    const fields: Record<string, any> = {};
    for (const [k, v] of Object.entries(val)) {
      if (v !== undefined) {
        fields[k] = toFirestoreValue(v);
      }
    }
    return { mapValue: { fields } };
  }
  return { stringValue: String(val) };
}

function docToPlainObject(doc: any): Record<string, any> {
  const out: Record<string, any> = {};
  const fields = doc?.fields || {};
  for (const [k, v] of Object.entries(fields)) {
    out[k] = fromFirestoreValue(v);
  }
  const docId = String(doc?.name || "").split("/").pop() || "";
  if (docId && !out.id) out.id = docId;
  return out;
}

async function fetchAllDocuments(collectionName: string): Promise<any[]> {
  const results: any[] = [];
  let pageToken = "";
  for (let page = 0; page < 20; page++) {
    const qs = pageToken
      ? `?pageSize=300&pageToken=${encodeURIComponent(pageToken)}`
      : `?pageSize=300`;
    const resp = await fetch(`${BASE}/${collectionName}${qs}`);
    if (!resp.ok) break;
    const data: any = await resp.json().catch(() => ({}));
    if (Array.isArray(data?.documents)) {
      results.push(...data.documents);
    }
    if (!data?.nextPageToken) break;
    pageToken = data.nextPageToken;
  }
  return results;
}

function formatWeekKey(ts: number): string {
  const d = new Date(ts);
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, "0");
  const day = String(d.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export default async function handler(req: IncomingMessage, res: ServerResponse) {
  if (req.method !== "GET" && req.method !== "POST") {
    return sendJson(res, 405, { error: "Method not allowed" });
  }

  // Optional CRON_SECRET verification when configured in Vercel Environment Variables
  const expectedSecret = (process.env.CRON_SECRET || "").trim();
  if (expectedSecret) {
    const authHeader = String(req.headers.authorization || "");
    if (authHeader !== `Bearer ${expectedSecret}`) {
      return sendJson(res, 401, { error: "Unauthorized" });
    }
  }

  try {
    const now = Date.now();

    // 1. Check last backup timestamp so endpoint cannot spam backups
    const metaResp = await fetch(`${BASE}/singletons/weekly_backup_meta`);
    if (metaResp.ok) {
      const metaDoc: any = await metaResp.json().catch(() => null);
      const lastBackupAt = Number(fromFirestoreValue(metaDoc?.fields?.lastBackupAt) || 0);
      if (lastBackupAt && now - lastBackupAt < WEEKLY_MIN_GAP_MS) {
        return sendJson(res, 200, {
          ok: true,
          skipped: true,
          reason: "Weekly backup already completed within the last 7 days.",
          lastBackupAt,
        });
      }
    }

    // 2. Strictly read live collection('students') — NEVER mutates student data
    const [studentDocs, deletedMetaResp] = await Promise.all([
      fetchAllDocuments("students"),
      fetch(`${BASE}/singletons/students_deleted`).catch(() => null),
    ]);

    const students = studentDocs.map(docToPlainObject);
    let deletedIdsCount = 0;
    if (deletedMetaResp && deletedMetaResp.ok) {
      const delDoc: any = await deletedMetaResp.json().catch(() => null);
      const arr = fromFirestoreValue(delDoc?.fields?.data);
      if (Array.isArray(arr)) deletedIdsCount = arr.length;
    }

    // Strip large inline base64 images inside backup snapshot to stay far below 1MB Firestore limit
    const lightweightStudents = students.map((s) => {
      const img = typeof s.image === "string" ? s.image : "";
      if (img.startsWith("data:") && img.length > 500) {
        return { ...s, image: "", hasProfileImage: true };
      }
      return s;
    });

    const gradeCounts: Record<string, number> = {};
    for (const s of students) {
      const g = String(s.grade || "Unspecified").trim() || "Unspecified";
      gradeCounts[g] = (gradeCounts[g] || 0) + 1;
    }

    const weekKey = formatWeekKey(now);
    const id = `week_${weekKey}`;
    const formatted =
      new Date(now).toLocaleDateString("en-GB", { timeZone: "Asia/Colombo" }) +
      " " +
      new Date(now).toLocaleTimeString("en-US", {
        timeZone: "Asia/Colombo",
        hour: "2-digit",
        minute: "2-digit",
        hour12: true,
      });

    const backupObj = {
      id,
      weekKey,
      createdAt: now,
      createdAtIso: new Date(now).toISOString(),
      createdAtFormatted: formatted,
      trigger: "cron",
      note: `Weekly Auto Backup (${weekKey})`,
      totalStudents: students.length,
      gradeCounts,
      deletedIdsCount,
      students: lightweightStudents,
    };

    const writeResp = await fetch(`${BASE}/weekly_student_backups/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ fields: toFirestoreValue(backupObj).mapValue.fields }),
    });

    if (!writeResp.ok) {
      const errText = await writeResp.text().catch(() => "");
      return sendJson(res, 502, { ok: false, error: "Failed to save weekly backup", detail: errText.slice(0, 200) });
    }

    const metaObj = {
      enabled: true,
      intervalDays: 7,
      lastBackupAt: now,
      lastBackupId: id,
      lastBackupFormatted: formatted,
      lastStudentCount: students.length,
      lastTrigger: "cron",
    };

    await fetch(`${BASE}/singletons/weekly_backup_meta`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ fields: toFirestoreValue(metaObj).mapValue.fields }),
    });

    // Keep only latest MAX_WEEKLY_BACKUPS snapshots
    const existingBackups = await fetchAllDocuments("weekly_student_backups");
    const sorted = existingBackups
      .map((d) => ({
        docId: String(d?.name || "").split("/").pop() || "",
        createdAt: Number(fromFirestoreValue(d?.fields?.createdAt) || 0),
      }))
      .filter((x) => x.docId)
      .sort((a, b) => b.createdAt - a.createdAt);

    if (sorted.length > MAX_WEEKLY_BACKUPS) {
      const toDelete = sorted.slice(MAX_WEEKLY_BACKUPS);
      await Promise.allSettled(
        toDelete.map((old) =>
          fetch(`${BASE}/weekly_student_backups/${encodeURIComponent(old.docId)}`, {
            method: "DELETE",
          })
        )
      );
    }

    return sendJson(res, 200, {
      ok: true,
      skipped: false,
      backupId: id,
      totalStudents: students.length,
      gradeCounts,
      createdAtFormatted: formatted,
    });
  } catch (err: any) {
    return sendJson(res, 500, { ok: false, error: err?.message || "Weekly backup error" });
  }
}
