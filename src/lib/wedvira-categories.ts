export type WedviraCategory = { id: string; label: string; aliases: string[] };

export const WEDVIRA_CATEGORIES: WedviraCategory[] = [
  { id: "photography", label: "Photography", aliases: ["photographer", "photographers", "photo", "photos"] },
  { id: "videography", label: "Videography", aliases: ["videographer", "videographers", "video"] },
  { id: "venue", label: "Venue", aliases: ["venues", "banquet", "banquet hall", "wedding venue"] },
  { id: "planner", label: "Wedding Planning", aliases: ["wedding planner", "wedding planners", "planning", "planner"] },
  { id: "decor", label: "Decor & Flowers", aliases: ["decor", "decoration", "decorator", "florist", "flowers", "floral"] },
  { id: "catering", label: "Catering", aliases: ["caterer", "caterers", "food"] },
  { id: "makeup", label: "Makeup & Hair", aliases: ["makeup", "makeup artist", "hair", "hairstylist", "beauty"] },
  { id: "bridal_wear", label: "Bridal Wear", aliases: ["bridal", "bridal wear", "bride wear", "bridalwear"] },
  { id: "groom_wear", label: "Groom Wear", aliases: ["groom", "groom wear", "groomwear", "menswear"] },
  { id: "mehendi", label: "Mehendi", aliases: ["mehndi", "henna"] },
  { id: "music", label: "Music & Entertainment", aliases: ["music", "entertainment", "dj", "band", "live music"] },
  { id: "invitations", label: "Invitations", aliases: ["invitation", "invite", "invites", "wedding cards", "cards"] },
  { id: "jewellery", label: "Jewellery", aliases: ["jewelry", "jeweller", "jewelleries"] },
  { id: "other", label: "Other", aliases: ["others", "miscellaneous"] },
];

const categoryKey = (value: unknown) =>
  String(value ?? "").trim().toLowerCase().replace(/&/g, "and").replace(/[^\p{L}\p{N}]+/gu, "");

const categoryLookup = new Map<string, string>();
for (const category of WEDVIRA_CATEGORIES) {
  for (const value of [category.id, category.label, ...category.aliases]) {
    categoryLookup.set(categoryKey(value), category.id);
  }
}
// Backward compatibility for values already stored by older vendor applications.
categoryLookup.set("entertainment", "music");

export function normalizeWeddingCategory(value: unknown): string {
  const key = categoryKey(value);
  return categoryLookup.get(key) ?? key;
}

export function normalizeWeddingCategories(values: unknown[]): string[] {
  return [...new Set(values.map(normalizeWeddingCategory).filter(Boolean))];
}

export function weddingCategoryLabel(value: unknown): string {
  const id = normalizeWeddingCategory(value);
  return WEDVIRA_CATEGORIES.find(category => category.id === id)?.label ?? String(value ?? "");
}

export function weddingCategoriesMatch(requested: unknown[], offered: unknown[]): string[] {
  const available = new Set(normalizeWeddingCategories(offered));
  return normalizeWeddingCategories(requested).filter(category => available.has(category));
}
