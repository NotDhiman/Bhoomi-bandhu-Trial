import { useEffect } from "react";

export const SITE_ORIGIN = "https://bhoomibandhu.in";

export interface PageMetaOptions {
  title: string;
  description?: string;
  canonicalPath?: string;
  noIndex?: boolean;
}

export function buildCanonicalUrl(path = "/"): string {
  const normalized = path.startsWith("/") ? path : `/${path}`;
  return `${SITE_ORIGIN}${normalized}`;
}

function upsertMetaTag(
  attribute: "name" | "property",
  key: string,
  content: string
): void {
  let el = document.head.querySelector<HTMLMetaElement>(
    `meta[${attribute}="${key}"]`
  );
  if (!el) {
    el = document.createElement("meta");
    el.setAttribute(attribute, key);
    document.head.appendChild(el);
  }
  el.setAttribute("content", content);
}

function upsertCanonicalLink(href: string): void {
  let el = document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]');
  if (!el) {
    el = document.createElement("link");
    el.setAttribute("rel", "canonical");
    document.head.appendChild(el);
  }
  el.setAttribute("href", href);
}

/**
 * Updates document title, meta description, Open Graph/Twitter tags,
 * canonical URL, and robots directive for SPA route transitions.
 */
export function usePageMeta({
  title,
  description,
  canonicalPath,
  noIndex = false,
}: PageMetaOptions): void {
  useEffect(() => {
    if (typeof document === "undefined") return;

    document.title = title;
    upsertMetaTag("property", "og:title", title);
    upsertMetaTag("name", "twitter:title", title);

    if (description) {
      upsertMetaTag("name", "description", description);
      upsertMetaTag("property", "og:description", description);
      upsertMetaTag("name", "twitter:description", description);
    }

    if (canonicalPath) {
      const canonicalUrl = buildCanonicalUrl(canonicalPath);
      upsertCanonicalLink(canonicalUrl);
      upsertMetaTag("property", "og:url", canonicalUrl);
    }

    upsertMetaTag(
      "name",
      "robots",
      noIndex ? "noindex, nofollow" : "index, follow"
    );
  }, [title, description, canonicalPath, noIndex]);
}
