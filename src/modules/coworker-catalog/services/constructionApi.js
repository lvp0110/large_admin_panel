import { request } from "./apiClient.js";
import {
  SOUND_CONSTRUCTION_CATEGORY,
  unwrapApiData,
} from "../utils/isolationCalcV2.js";

const constructionPath = (categoryCode, regionCode, code = "") => {
  const category = encodeURIComponent(categoryCode || SOUND_CONSTRUCTION_CATEGORY);
  const region = encodeURIComponent(regionCode);
  if (!code) return `/api/v2/constructions/${category}/${region}`;
  return `/api/v2/constructions/${category}/${region}/${encodeURIComponent(code)}`;
};

const unwrapList = (body) => {
  const data = unwrapApiData(body);
  if (Array.isArray(data)) return data;
  if (Array.isArray(data?.items)) return data.items;
  return [];
};

let regionCache = { code: "", expires: 0 };
const publicConstructionCache = new Map();

const resolveRegionCode = async (regionCode) => {
  const fromArg = String(regionCode ?? "").trim();
  if (fromArg) return fromArg;
  if (regionCache.code && regionCache.expires > Date.now()) return regionCache.code;
  try {
    const rows = unwrapList(await request("/admin/commerce/regions"));
    const direct = rows.find(
      (row) =>
        row &&
        row.is_active !== false &&
        String(row.pricing_mode || "direct").trim() !== "derived" &&
        String(row.code || "").trim()
    );
    const fallback = rows.find((row) => row && String(row.code || "").trim());
    const code = String((direct || fallback)?.code || "msk").trim() || "msk";
    regionCache = { code, expires: Date.now() + 10_000 };
    return code;
  } catch {
    return "msk";
  }
};

/**
 * GET /api/v2/constructions/{category}/{regionCode}
 * Used by construction image slots when admin images omit file_name.
 */
export const listPublicConstructions = async (
  categoryCode = SOUND_CONSTRUCTION_CATEGORY,
  typeCode = "",
  regionCode
) => {
  const region = await resolveRegionCode(regionCode);
  if (!region) return [];
  const params = new URLSearchParams();
  if (typeCode) params.set("type", typeCode);
  const qs = params.toString();
  const path = `${constructionPath(categoryCode, region)}${qs ? `?${qs}` : ""}`;
  const body = await request(path, {}, { silent401: true });
  const data = unwrapApiData(body);
  return Array.isArray(data) ? data : [];
};

/** GET /api/v2/constructions/{category}/{region}/{code} */
export const getPublicConstruction = async (
  code,
  categoryCode = SOUND_CONSTRUCTION_CATEGORY,
  regionCode
) => {
  const constructionCode = String(code || "").trim();
  if (!constructionCode) return null;
  const region = await resolveRegionCode(regionCode);
  if (!region) return null;
  const key = `${categoryCode}:${region}:${constructionCode}`;
  if (publicConstructionCache.has(key)) return publicConstructionCache.get(key);
  const body = await request(constructionPath(categoryCode, region, constructionCode), {}, {
    allowNotFound: true,
    silent401: true,
  });
  const data = unwrapApiData(body);
  publicConstructionCache.set(key, data);
  return data;
};
