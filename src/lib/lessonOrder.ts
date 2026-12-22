// Shared stable ordering helpers for lesson folders, video links, web posts, and course materials.
// Primary guarantees:
// 1. Folders and items stay anchored to their ORIGINAL creation date (never jumping on edit or update).
// 2. Numbered folders/lessons align numerically (1, 2, 3, ..., 9, 10) instead of text order (1, 10, 2).

export const parseStableTimestamp = (value: any): number => {
  if (value === null || value === undefined || value === '') return 0;

  if (typeof value === 'number') {
    return Number.isFinite(value) && value > 0 ? value : 0;
  }

  if (value instanceof Date) {
    const t = value.getTime();
    return Number.isFinite(t) && t > 0 ? t : 0;
  }

  if (typeof value === 'object') {
    if (typeof value.toDate === 'function') {
      try {
        const d = value.toDate();
        const t = d instanceof Date ? d.getTime() : 0;
        return Number.isFinite(t) && t > 0 ? t : 0;
      } catch {
        return 0;
      }
    }
    if (typeof value.seconds === 'number' && Number.isFinite(value.seconds)) {
      return value.seconds > 0 ? value.seconds * 1000 : 0;
    }
    return 0;
  }

  if (typeof value === 'string') {
    const trimmed = value.trim();
    if (!trimmed) return 0;
    // Numeric string epoch (10–13 digits)
    if (/^\d{10,13}$/.test(trimmed)) {
      const n = Number(trimmed);
      if (Number.isFinite(n) && n > 0) {
        return trimmed.length === 10 ? n * 1000 : n;
      }
    }
    const parsed = Date.parse(trimmed);
    return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
  }

  return 0;
};

/**
 * Returns an item's immutable creation timestamp.
 * Checks createdAt first so edits to `updatedAt` or a user-changed `date` field do not shift ordering.
 */
export const getStableCreatedTime = (item: any): number => {
  if (!item) return 0;

  const created = parseStableTimestamp(item.createdAt);
  if (created > 0) return created;

  const dateAdded = parseStableTimestamp(item.dateAdded);
  if (dateAdded > 0) return dateAdded;

  const date = parseStableTimestamp(item.date);
  if (date > 0) return date;

  // Fallback: extract leading 13-digit ms epoch from generated IDs like "1761234567890" or "1761234567890123"
  if (item.id !== undefined && item.id !== null) {
    const idStr = String(item.id).trim();
    const epochMatch = idStr.match(/^(\d{13})/);
    if (epochMatch) {
      const ts = Number(epochMatch[1]);
      if (Number.isFinite(ts) && ts > 1500000000000 && ts < 4102444800000) {
        return ts;
      }
    }
  }

  return 0;
};

/**
 * Returns a folder's stable creation timestamp:
 * Uses the earliest valid `folderCreatedAt` or item `createdAt` so adding/editing items
 * inside the folder NEVER causes the folder to jump up or down.
 */
export const getFolderStableCreatedTime = (items: any[]): number => {
  if (!Array.isArray(items) || items.length === 0) return 0;

  let earliest = 0;
  for (let i = 0; i < items.length; i++) {
    const item = items[i];
    if (!item) continue;

    const explicitFolderTime = parseStableTimestamp(item.folderCreatedAt);
    const itemTime = getStableCreatedTime(item);

    const candidate =
      explicitFolderTime > 0 && itemTime > 0
        ? Math.min(explicitFolderTime, itemTime)
        : explicitFolderTime > 0
        ? explicitFolderTime
        : itemTime;

    if (candidate > 0 && (earliest === 0 || candidate < earliest)) {
      earliest = candidate;
    }
  }

  return earliest;
};

/**
 * Extracts a leading or keyword-prefixed sequence number from a Tamil or English folder/lesson label.
 * Examples matched:
 * - "01. இலக்கணம்" -> 1
 * - "2) செய்யுள்" -> 2
 * - "10 - வினாவிடை" -> 10
 * - "#03 பயிற்சி" -> 3
 * - "பாடம் 04 - ..." -> 4
 * - "நாள் - 09 ..." -> 9
 * - "அலகு 2", "இயல் 5", "பகுதி 3" -> 2, 5, 3
 * - "Day 1", "Lesson 02", "Unit 3", "Part 4", "Class 5", "Video 6", "PDF 7" -> 1..7
 */
export const extractSequenceNumber = (label: any): number | null => {
  const raw = String(label || '').trim();
  if (!raw) return null;

  // 1. Direct leading number (e.g. "01.", "1)", "02 - ...", "10: ...", "3 ...", "#4 ...")
  const leadingMatch = raw.match(/^(?:#\s*)?(\d{1,5})(?:\s*[.\-–—:)\]/]|\s+|$)/);
  if (leadingMatch) {
    const n = Number(leadingMatch[1]);
    if (Number.isFinite(n)) return n;
  }

  // 2. Common Tamil & English lesson/folder prefixes followed by a number
  const prefixMatch = raw.match(
    /^(?:நாள்|பாடம்|அலகு|இயல்|பகுதி|வகுப்பு|அத்தியாயம்|தொடர்|கட்டகம்|வினா|day|lesson|unit|part|class|chapter|module|session|week|video|pdf|no|ep|episode)\s*(?:no\.?|num\.?|#)?\s*[-–—:.#]*\s*(\d{1,5})(?!\d)/i
  );
  if (prefixMatch) {
    const n = Number(prefixMatch[1]);
    if (Number.isFinite(n)) return n;
  }

  return null;
};

const getExplicitOrder = (item: any): number | null => {
  if (!item || item.order === undefined || item.order === null || item.order === '') return null;
  const n = Number(item.order);
  return Number.isFinite(n) && n > 0 ? n : null;
};

const compareNaturalText = (a: string, b: string): number =>
  a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' });

/**
 * Compares two lesson/material/video items:
 * 1. Explicit numeric `order` (if both set)
 * 2. Sequence number extracted from `title` (e.g. 01, 02, 10 / பாடம் 1, பாடம் 2)
 * 3. Stable original creation timestamp (oldest created first — never shifts on edit)
 * 4. Natural text comparison
 */
export const compareLessonsByNumberAndCreatedDate = (a: any, b: any): number => {
  const orderA = getExplicitOrder(a);
  const orderB = getExplicitOrder(b);
  if (orderA !== null && orderB !== null && orderA !== orderB) {
    return orderA - orderB;
  }
  if (orderA !== null && orderB === null) return -1;
  if (orderA === null && orderB !== null) return 1;

  const titleA = String(a?.title || a?.name || '').trim();
  const titleB = String(b?.title || b?.name || '').trim();
  const numA = extractSequenceNumber(titleA);
  const numB = extractSequenceNumber(titleB);

  if (numA !== null && numB !== null && numA !== numB) {
    return numA - numB;
  }
  if (numA !== null && numB === null) return -1;
  if (numA === null && numB !== null) return 1;

  const timeA = getStableCreatedTime(a);
  const timeB = getStableCreatedTime(b);
  if (timeA > 0 && timeB > 0 && timeA !== timeB) {
    return timeA - timeB;
  }
  if (timeA > 0 && timeB === 0) return -1;
  if (timeA === 0 && timeB > 0) return 1;

  return compareNaturalText(titleA, titleB);
};

/**
 * Compares two folders using:
 * 1. Sequence number in folder name (e.g. "01. ...", "நாள் - 02", "பாடம் 10")
 * 2. Folder's locked earliest creation date (oldest created first — stays fixed even when items inside change)
 * 3. Natural text comparison
 */
export const compareFoldersByNumberAndCreatedDate = (
  nameA: string,
  itemsA: any[],
  nameB: string,
  itemsB: any[]
): number => {
  const cleanA = String(nameA || '').trim();
  const cleanB = String(nameB || '').trim();
  const numA = extractSequenceNumber(cleanA);
  const numB = extractSequenceNumber(cleanB);

  if (numA !== null && numB !== null && numA !== numB) {
    return numA - numB;
  }
  if (numA !== null && numB === null) return -1;
  if (numA === null && numB !== null) return 1;

  const timeA = getFolderStableCreatedTime(itemsA);
  const timeB = getFolderStableCreatedTime(itemsB);
  if (timeA > 0 && timeB > 0 && timeA !== timeB) {
    return timeA - timeB;
  }
  if (timeA > 0 && timeB === 0) return -1;
  if (timeA === 0 && timeB > 0) return 1;

  return compareNaturalText(cleanA, cleanB);
};

/**
 * Sorts an array of folder names backed by an items list using number + locked creation date.
 */
export const sortFolderNamesByNumberAndCreatedDate = (
  folderNames: string[],
  items: any[]
): string[] => {
  const grouped: Record<string, any[]> = {};
  (Array.isArray(items) ? items : []).forEach((item) => {
    const f = String(item?.folder || '').trim();
    if (!f) return;
    if (!grouped[f]) grouped[f] = [];
    grouped[f].push(item);
  });

  return [...folderNames].sort((a, b) =>
    compareFoldersByNumberAndCreatedDate(a, grouped[a] || [], b, grouped[b] || [])
  );
};

// ---------------- E-Learning Term (தவணை) Helpers ----------------
export const DEFAULT_ELEARNING_TERMS = ['தவணை 1', 'தவணை 2', 'தவணை 3'];
export const UNASSIGNED_TERM_LABEL = 'பொதுவானவை';

export const normalizeTermLabel = (raw: any): string => {
  const s = String(raw || '').trim().replace(/\s+/g, ' ');
  if (!s) return '';
  const lower = s.toLowerCase();

  // Map common Tamil & English term variants to canonical "தவணை N"
  const numMatch =
    lower.match(/^(?:தவணை|term)\s*[-–:.#]*\s*(\d{1,2})$/i) ||
    lower.match(/^(\d{1,2})(?:st|nd|rd|th)?\s*term$/i) ||
    lower.match(/^(\d{1,2})(?:ஆம்|வது|ம்)?\s*தவணை$/i);

  if (numMatch) {
    const n = Number(numMatch[1]);
    if (Number.isFinite(n) && n > 0) {
      return `தவணை ${n}`;
    }
  }

  // Word-based Tamil & English variants
  if (/^(?:முதலாம்|முதல்|ஒன்று|first|one)\s*(?:தவணை|term)?$/i.test(lower) || lower === 'தவணை ஒன்று') return 'தவணை 1';
  if (/^(?:இரண்டாம்|இரண்டு|ரெண்டாவது|second|two)\s*(?:தவணை|term)?$/i.test(lower) || lower === 'தவணை இரண்டு') return 'தவணை 2';
  if (/^(?:மூன்றாம்|மூன்று|மூணாவது|third|three)\s*(?:தவணை|term)?$/i.test(lower) || lower === 'தவணை மூன்று') return 'தவணை 3';
  if (/^(?:நான்காம்|நான்கு|fourth|four)\s*(?:தவணை|term)?$/i.test(lower) || lower === 'தவணை நான்கு') return 'தவணை 4';

  return s;
};

export const getItemTerm = (item: any): string => normalizeTermLabel(item?.term);

export const getTermDisplayLabel = (term: string): string => {
  const norm = normalizeTermLabel(term);
  if (!norm || norm === UNASSIGNED_TERM_LABEL) return 'பொதுவானவை (General)';
  const m = norm.match(/^தவணை\s*(\d+)$/);
  if (m) return `தவணை ${m[1]} (Term ${m[1]})`;
  return norm;
};

export const compareTerms = (a: string, b: string): number => {
  const normA = normalizeTermLabel(a);
  const normB = normalizeTermLabel(b);

  if (normA === UNASSIGNED_TERM_LABEL && normB !== UNASSIGNED_TERM_LABEL) return 1;
  if (normB === UNASSIGNED_TERM_LABEL && normA !== UNASSIGNED_TERM_LABEL) return -1;

  const numA = normA.match(/^தவணை\s*(\d+)$/)?.[1];
  const numB = normB.match(/^தவணை\s*(\d+)$/)?.[1];
  if (numA && numB) return Number(numA) - Number(numB);
  if (numA && !numB) return -1;
  if (!numA && numB) return 1;

  return compareNaturalText(normA, normB);
};

export const getAvailableTerms = (
  items: any[],
  includeDefaults = true
): string[] => {
  const termSet = new Set<string>(includeDefaults ? DEFAULT_ELEARNING_TERMS : []);
  (Array.isArray(items) ? items : []).forEach((item) => {
    const t = getItemTerm(item);
    if (t) termSet.add(t);
  });
  return Array.from(termSet).sort(compareTerms);
};
