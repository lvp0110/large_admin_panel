export const SOUND_CONSTRUCTION_CATEGORY = "sound";

export const unwrapApiData = (body) => {
  if (body == null) return null;
  if (typeof body === "object" && !Array.isArray(body) && "data" in body) {
    return body.data;
  }
  return body;
};

/** Все картинки конструкции с проставленным construction_type (для админки). */
export const flattenPublicConstructionImages = (row) => {
  if (!row || typeof row !== "object") return [];
  const types = Array.isArray(row.types) ? row.types : [];
  const typed = types.filter((item) => Array.isArray(item?.images));
  if (!typed.length) return Array.isArray(row.images) ? row.images : [];
  const images = [];
  for (const type of typed) {
    for (const img of type.images) {
      if (!img || typeof img !== "object") continue;
      const nested =
        img.construction_type && typeof img.construction_type === "object"
          ? img.construction_type
          : null;
      images.push({
        ...img,
        construction_type: nested || {
          id: type.id,
          code: type.code,
          name: type.name,
        },
      });
    }
  }
  return images;
};

export const imageTypeCode = (image) =>
  String(image?.type?.code ?? image?.type_code ?? "").trim().toLowerCase();

export const isCadEntityImage = (image) => {
  const code = imageTypeCode(image);
  const name = String(image?.type?.name ?? "").trim().toLowerCase();
  return /cad|drawing|scheme|чертёж|чертеж/.test(`${code} ${name}`);
};
