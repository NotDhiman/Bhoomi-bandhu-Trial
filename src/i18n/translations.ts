export {
  type LanguageCode,
  type LanguageOption,
  SUPPORTED_LANGUAGES,
  TRANSLATION_KEYS,
  type TranslationKey,
  type TranslationDictionary,
} from "./types";
import {
  SUPPORTED_LANGUAGES,
  type LanguageCode,
  type LanguageOption,
  type TranslationDictionary,
  type TranslationKey,
} from "./types";
import { en } from "./locales/en";
import { hi } from "./locales/hi";
import { gu } from "./locales/gu";
import { mr } from "./locales/mr";
import { ur } from "./locales/ur";
import { pa } from "./locales/pa";
import { bn } from "./locales/bn";
import { ta } from "./locales/ta";
import { kn } from "./locales/kn";
import { ml } from "./locales/ml";
import { te } from "./locales/te";

export const TRANSLATIONS: Record<LanguageCode, TranslationDictionary> = {
  en,
  hi,
  gu,
  mr,
  ur,
  pa,
  bn,
  ta,
  kn,
  ml,
  te,
};

export function isValidLanguageCode(value: unknown): value is LanguageCode {
  return (
    typeof value === "string" &&
    SUPPORTED_LANGUAGES.some((lang) => lang.code === value)
  );
}

export function getLanguageOption(code: LanguageCode): LanguageOption {
  return (
    SUPPORTED_LANGUAGES.find((lang) => lang.code === code) ??
    SUPPORTED_LANGUAGES[0]
  );
}

export function translate(code: LanguageCode, key: TranslationKey): string {
  return TRANSLATIONS[code]?.[key] ?? TRANSLATIONS.en[key] ?? key;
}
