// Recipe creation by Claude: friendly MCP input → the app's RecipeInput,
// validated by the same schema as the recipe form.
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { getDb, schema } from "@/db";
import { AISLES, MEAL_TYPES, STEP_TYPES, type UNITS } from "@/db/schema";
import { JournalError, type Owner } from "@/lib/journal/repo";
import { type RecipeInput, recipeInputSchema } from "@/lib/recipes/input";
import { fold } from "@/lib/recipes/normalize";
import { createRecipe, getRecipe, toInput, updateRecipe } from "@/lib/recipes/repo";
import { guessStep } from "@/lib/recipes/steps";

type Unit = (typeof UNITS)[number];

/** Accepted spellings (accents and case ignored) → stored unit. */
const UNIT_ALIASES: Record<string, Unit | null> = {
  g: "g", gr: "g", gramme: "g", grammes: "g",
  kg: "kg", kilo: "kg", kilos: "kg",
  ml: "ml", cl: "cl", l: "l", litre: "l", litres: "l",
  piece: null, pieces: null, unite: null, "": null,
  cas: "cas", "c. a s.": "cas", "c. a soupe": "cas", "c.a.s": "cas", "cuillere a soupe": "cas", "cuilleres a soupe": "cas", cs: "cas",
  cac: "cac", "c. a c.": "cac", "c. a cafe": "cac", "c.a.c": "cac", "cuillere a cafe": "cac", "cuilleres a cafe": "cac", cc: "cac",
  pincee: "pincee", pincees: "pincee",
  botte: "botte", bottes: "botte",
  gousse: "gousse", gousses: "gousse",
  boite: "boite", boites: "boite",
  tranche: "tranche", tranches: "tranche",
  sachet: "sachet", sachets: "sachet",
};

export const UNIT_HELP = "g, kg, ml, cl, l, c. à soupe, c. à café, pincée, botte, gousse, boîte, tranche, sachet, ou null pour des pièces";

export function parseUnit(raw: string | null | undefined): Unit | null {
  if (raw === null || raw === undefined) return null;
  const key = fold(raw).replace(/\s+/g, " ").trim();
  if (key in UNIT_ALIASES) return UNIT_ALIASES[key];
  throw new JournalError(`Unité inconnue « ${raw} » : utiliser ${UNIT_HELP}`);
}

export const createRecipeShape = {
  name: z.string().min(1).max(200).describe("Titre de la recette"),
  servings: z.number().int().min(1).max(100).describe("Nombre de portions pour les quantités données"),
  ingredients: z
    .array(
      z.object({
        amount: z.number().positive().max(100000).nullable().optional().describe("Quantité (null : « sel, poivre »)"),
        unit: z.string().max(30).nullable().optional().describe(`Unité : ${UNIT_HELP}`),
        name: z.string().min(1).max(200).describe("Ingrédient sans la quantité, ex. « oignons jaunes »"),
        optional: z.boolean().optional(),
        aisle: z.enum(AISLES).optional().describe("Rayon (deviné d'après le nom sinon)"),
      }),
    )
    .min(1)
    .max(100),
  steps: z
    .array(
      z.union([
        z.string().min(1).max(2000),
        z.object({
          text: z.string().min(1).max(2000),
          duration_min: z.number().int().min(0).max(1440).nullable().optional(),
          type: z.enum(STEP_TYPES).optional().describe("preparation | cuisson | repos (deviné sinon)"),
          equipment: z.string().max(40).nullable().optional().describe("four, plaque, robot, mixeur…"),
          temperature: z.number().int().min(30).max(300).nullable().optional().describe("Four, en °C"),
        }),
      ]),
    )
    .max(100)
    .optional()
    .describe("Étapes dans l'ordre ; durée, type et four sont déduits du texte s'ils manquent"),
  meal_type: z.enum(MEAL_TYPES).optional().describe("entree | plat | dessert | autre | petit-dejeuner (plat par défaut ; plat et autre vont au déjeuner / dîner, petit-dejeuner au petit-déjeuner du planning)"),
  tags: z.array(z.string().min(1).max(40)).max(30).optional().describe("Ex. viande, poisson, végé, rapide… (sert à l'alternance du planning)"),
  prep_min: z.number().int().min(0).max(1440).nullable().optional(),
  marinade_min: z
    .number()
    .int()
    .min(1)
    .max(2880)
    .optional()
    .describe("Temps de marinade : ajouté comme étape de repos (sauf si une étape de type repos le décrit déjà)"),
  cook_min: z.number().int().min(0).max(2880).nullable().optional(),
  description: z.string().max(2000).nullable().optional(),
  notes: z.string().max(5000).nullable().optional(),
  fridge_days: z.number().int().min(0).max(30).nullable().optional().describe("Conservation au frigo, en jours"),
  freezable: z.boolean().optional(),
  source_url: z.string().max(2000).nullable().optional(),
  allow_duplicate: z.boolean().optional().describe("Créer même si une recette porte déjà ce nom"),
};

type Args = z.infer<z.ZodObject<typeof createRecipeShape>>;

type Step = RecipeInput["steps"][number];

/** Marinade as a resting step (the batch-cooking planner schedules it), unless one already says so. */
function withMarinade(marinadeMin: number | undefined, steps: Step[]): Step[] {
  if (!marinadeMin || steps.some((s) => s.type === "repos" && /marin/i.test(s.text) && s.durationMinutes)) return steps;
  const step: Step = { text: `Laisser mariner ${marinadeMin} min.`, durationMinutes: marinadeMin, type: "repos", equipment: null, temperature: null };
  // After the step that prepares the marinade if there is one, else first.
  const i = steps.findIndex((s) => /marin/i.test(s.text));
  return i >= 0 ? [...steps.slice(0, i + 1), step, ...steps.slice(i + 1)] : [step, ...steps];
}

function toIngredients(list: Args["ingredients"]): RecipeInput["ingredients"] {
  return list.map((i) => {
    const quantity = i.amount ?? null;
    return {
      quantity,
      unit: quantity === null ? null : parseUnit(i.unit),
      label: i.name,
      aisle: i.aisle ?? null,
      optional: i.optional ?? false,
    };
  });
}

function toSteps(list: NonNullable<Args["steps"]>): Step[] {
  return list.map((s) => {
    const step = typeof s === "string" ? { text: s } : s;
    const guess = guessStep(step.text);
    return {
      text: step.text,
      durationMinutes: step.duration_min !== undefined ? step.duration_min : guess.durationMinutes,
      type: step.type ?? guess.type,
      equipment: step.equipment !== undefined ? step.equipment : guess.equipment,
      temperature: step.temperature !== undefined ? step.temperature : guess.temperature,
    };
  });
}

export function toRecipeInput(a: Args): RecipeInput {
  const input = {
    title: a.name.trim(),
    description: a.description?.trim() || null,
    servings: a.servings,
    prepMinutes: a.prep_min ?? null,
    cookMinutes: a.cook_min ?? null,
    mealType: a.meal_type ?? "plat",
    tags: a.tags ?? [],
    sourceUrl: a.source_url?.trim() || null,
    notes: a.notes?.trim() || null,
    fridgeDays: a.fridge_days ?? null,
    freezable: a.freezable ?? false,
    ingredients: toIngredients(a.ingredients),
    steps: withMarinade(a.marinade_min, toSteps(a.steps ?? [])),
  };
  return recipeInputSchema.parse(input);
}

/** Another recipe of the household with the same title (accents and case ignored). */
function sameTitle(owner: Owner, title: string, exceptId?: number) {
  return getDb()
    .select({ id: schema.recipes.id, title: schema.recipes.title })
    .from(schema.recipes)
    .where(and(eq(schema.recipes.householdId, owner.householdId)))
    .all()
    .find((r) => r.id !== exceptId && fold(r.title) === fold(title));
}

/** Creates the recipe in the user's household; refuses a duplicate title unless asked. */
export function createRecipeFromMcp(owner: Owner, a: Args): number {
  const input = toRecipeInput(a);
  if (!a.allow_duplicate) {
    const same = sameTitle(owner, input.title);
    if (same) {
      throw new JournalError(
        `Une recette « ${same.title} » existe déjà (id ${same.id}). Utilise get_recipe, ou allow_duplicate: true pour en créer une autre.`,
      );
    }
  }
  return createRecipe(owner.householdId, input, "manuel");
}

const { allow_duplicate: _ignored, ...editable } = createRecipeShape;

export const updateRecipeShape = {
  recipe_id: z.number().int().positive().describe("Identifiant de la recette (voir search_recipes)"),
  ...Object.fromEntries(Object.entries(editable).map(([k, v]) => [k, v.optional()])) as {
    [K in keyof typeof editable]: z.ZodOptional<(typeof editable)[K]>;
  },
};

type UpdateArgs = z.infer<z.ZodObject<typeof updateRecipeShape>>;

/**
 * Updates an existing recipe of the household: only the fields given change,
 * null clears an optional field. `ingredients` and `steps` replace the whole list.
 */
export function updateRecipeFromMcp(owner: Owner, a: UpdateArgs): number {
  const current = getRecipe(owner.householdId, a.recipe_id);
  if (!current) throw new JournalError(`Recette ${a.recipe_id} introuvable`);
  const base = toInput(current);
  const text = (v: string | null | undefined, old: string | null) => (v === undefined ? old : v?.trim() || null);
  const keep = <T>(v: T | undefined, old: T) => (v === undefined ? old : v);
  const steps = a.steps !== undefined ? toSteps(a.steps) : base.steps;
  const input = recipeInputSchema.parse({
    title: a.name !== undefined ? a.name.trim() : base.title,
    description: text(a.description, base.description),
    servings: keep(a.servings, base.servings),
    prepMinutes: keep(a.prep_min, base.prepMinutes),
    cookMinutes: keep(a.cook_min, base.cookMinutes),
    mealType: keep(a.meal_type, base.mealType),
    tags: keep(a.tags, base.tags),
    sourceUrl: text(a.source_url, base.sourceUrl),
    notes: text(a.notes, base.notes),
    fridgeDays: keep(a.fridge_days, base.fridgeDays),
    freezable: keep(a.freezable, base.freezable),
    ingredients: a.ingredients !== undefined ? toIngredients(a.ingredients) : base.ingredients,
    steps: withMarinade(a.marinade_min, steps),
  });
  const same = sameTitle(owner, input.title, a.recipe_id);
  if (same) throw new JournalError(`Une autre recette s'appelle déjà « ${same.title} » (id ${same.id}).`);
  if (!updateRecipe(owner.householdId, a.recipe_id, input)) throw new JournalError(`Recette ${a.recipe_id} introuvable`);
  return a.recipe_id;
}
