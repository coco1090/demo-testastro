/**
 * Public-facing helper for the mini-CMS: merges whatever an admin has edited
 * in the database with the hard-coded defaults from content-fields.ts, so a
 * page always gets a value even if that field was never touched in /admin/content.
 */
import { contentRepo } from "./db";
import { CONTENT_FIELDS } from "./content-fields";
import type { Locale } from "../i18n/dict";

/** Returns a { fieldKey: value } map for every editable field, in the given language. */
export function getContent(locale: Locale): Record<string, string> {
  const overrides = contentRepo.getAllForLocale(locale);
  const result: Record<string, string> = {};
  for (const field of CONTENT_FIELDS) {
    result[field.key] = overrides[field.key] ?? field.defaults[locale];
  }
  return result;
}
