import React from "react";
import Translate from "@docusaurus/Translate";
import Link from "@docusaurus/Link";
import useDocusaurusContext from "@docusaurus/useDocusaurusContext";
import { useLocation } from "@docusaurus/router";

import styles from "./styles.module.css";

/**
 * Deprecated-pages banner, rendered by the DocRoot/Layout/Main swizzle at
 * the very top of the doc area: it spans the full width between the
 * sidebar's right edge and the right edge of the screen, above the
 * breadcrumbs and the page title. It styles itself after the red variant
 * of the design-system "Banner" component (pale tinted bar, bold title,
 * inline link) and only shows on deprecated routes.
 *
 * Deliberately not dismissible: a reader who closes the notice could miss
 * that the page is about to be removed.
 */

// Locale-stable routes (below the docs root) whose pages are deprecated:
// the banner renders on every doc page under one of these prefixes.
const DEPRECATED_DOC_ROUTES = ["/docs/compute/gpu"];

// Section readers are redirected to: inference VM.
const INFERENCE_ANCHOR = "/docs/compute/vms/types/#inference-use-inference";

/** True when the current doc route lives under a deprecated section. */
export function useIsDeprecatedDocPage(): boolean {
  const { pathname } = useLocation();
  const { i18n } = useDocusaurusContext();
  // The default locale (en-US) is served from the root; localized docs are
  // prefixed with their locale (/fr/...). Strip it to get a locale-stable
  // path, then match against the route list.
  const prefix =
    i18n.currentLocale === i18n.defaultLocale ? "" : `/${i18n.currentLocale}`;
  const path =
    prefix && pathname.startsWith(prefix) ? pathname.slice(prefix.length) : pathname;
  return DEPRECATED_DOC_ROUTES.some((route) => path.startsWith(route));
}

export default function DeprecatedBanner(): React.ReactNode {
  const isDeprecated = useIsDeprecatedDocPage();

  if (!isDeprecated) {
    return null;
  }

  return (
    <aside className={styles.banner} role="alert">
      <p className={styles.message}>
        <strong className={styles.title}>
          <Translate
            id="deprecated.gpu.title"
            description="Bold title of the GPU deprecation banner"
          >
            Flexible GPU is being phased out
          </Translate>
        </strong>{" "}
        <Translate
          id="deprecated.gpu.message"
          description="GPU deprecation banner message, {inferenceLink} links to the inference VM section of the VM types page"
          values={{
            inferenceLink: (
              <Link className={styles.link} to={INFERENCE_ANCHOR}>
                <Translate
                  id="deprecated.gpu.inferenceLink"
                  description="Link text pointing to the inference VM section"
                >
                  inference VM
                </Translate>
              </Link>
            ),
          }}
        >
          {
            "This page will soon be removed. For GPU workloads, use the {inferenceLink} instead: their GPU are integrated into the VM and require no prior allocation."
          }
        </Translate>
      </p>
    </aside>
  );
}
