import assert from "node:assert/strict";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";

import CookiesPage from "../src/app/cookies/page";
import HealthSafetyPage from "../src/app/health-safety/page";
import LegalNoticePage from "../src/app/legal-notice/page";
import PrivacyPage from "../src/app/privacy/page";
import TermsPage from "../src/app/terms/page";

for (const [page, expected] of [
  [PrivacyPage, 8],
  [TermsPage, 8],
  [CookiesPage, 6],
  [LegalNoticePage, 6],
  [HealthSafetyPage, 5],
] as const) {
  const html = renderToStaticMarkup(React.createElement(page));
  const index = html.match(/<nav[^>]*aria-label="Contenido del documento"[^>]*>(.*?)<\/nav>/)?.[1];
  assert.ok(index, "El documento debe incluir un índice");
  const links = [...index.matchAll(/href="#([^"]+)"/g)].map((match) => match[1]);
  const sections = [...html.matchAll(/<section id="([^"]+)"/g)].map((match) => match[1]);
  assert.equal(links.length, expected);
  assert.deepEqual(links, sections, "Cada enlace debe llevar a su apartado en el orden original");
  assert.equal(new Set(links).size, links.length, "Los identificadores deben ser únicos");
  assert.match(html, /aria-label="Documentos legales"/);
}

console.log("Documentos legales: índices, apartados y enlaces comprobados.");
