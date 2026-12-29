const FALLBACK_LOGO_PATH = "/logo.png";

const cachedDataUrls = new Map<string, string>();

const blobToDataUrl = (blob: Blob): Promise<string> =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      if (typeof reader.result === "string") {
        resolve(reader.result);
      } else {
        reject(new Error("Failed to convert logo blob to data URL"));
      }
    };
    reader.onerror = () => reject(reader.error || new Error("FileReader error"));
    reader.readAsDataURL(blob);
  });

const tryFetchAsDataUrl = async (url: string): Promise<string | null> => {
  try {
    const res = await fetch(url, { mode: "cors", cache: "force-cache" });
    if (!res.ok) return null;
    const blob = await res.blob();
    if (!blob.type.startsWith("image/")) return null;
    return await blobToDataUrl(blob);
  } catch {
    return null;
  }
};

/**
 * Resolves the academy logo into an inline base64 data URI so that
 * html-to-image / PDF exports ALWAYS render the logo crisply without
 * CORS tainting or missing-image blanks.
 */
export async function resolveLogoDataUrl(preferredUrl?: string | null): Promise<string> {
  const candidate = String(preferredUrl || "").trim();

  if (candidate.startsWith("data:image/")) {
    return candidate;
  }

  if (candidate && cachedDataUrls.has(candidate)) {
    return cachedDataUrls.get(candidate)!;
  }

  if (candidate && !candidate.includes("picsum.photos")) {
    const loaded = await tryFetchAsDataUrl(candidate);
    if (loaded) {
      cachedDataUrls.set(candidate, loaded);
      return loaded;
    }
  }

  if (cachedDataUrls.has(FALLBACK_LOGO_PATH)) {
    return cachedDataUrls.get(FALLBACK_LOGO_PATH)!;
  }

  const fallbackLoaded = await tryFetchAsDataUrl(FALLBACK_LOGO_PATH);
  if (fallbackLoaded) {
    cachedDataUrls.set(FALLBACK_LOGO_PATH, fallbackLoaded);
    return fallbackLoaded;
  }

  return FALLBACK_LOGO_PATH;
}
