import { expect, test, type CDPSession, type Page } from "@playwright/test";

const TEST_TIMEOUT = 10 * 60_000;
const FRAGMENT_SENSITIVE_PAGE_PATHS = ["/#tag:"];
const START_PATHS = ["/", "/404.html", ...FRAGMENT_SENSITIVE_PAGE_PATHS];
const IGNORED_TEXT_CONTAINERS = new Set([
  "HEAD",
  "SCRIPT",
  "STYLE",
  "TEMPLATE",
]);

test.setTimeout(TEST_TIMEOUT);

test("all rendered site text is covered by web fonts", async ({
  page,
  browser,
  browserName,
  baseURL,
}, testInfo) => {
  test.skip(
    browserName !== "chromium",
    "CSS.getPlatformFontsForNode is only available through Chromium CDP",
  );

  if (!baseURL) throw new Error("Playwright baseURL must be configured");

  const origin = new URL(baseURL).origin;
  const initialPages = START_PATHS.map((path) => new URL(path, baseURL).href);
  const fragmentSensitivePages = FRAGMENT_SENSITIVE_PAGE_PATHS.map(
    (path) => new URL(path, baseURL).href,
  );
  const queue = [...initialPages];
  const discovered = new Set(initialPages);
  const visited = new Set<string>();
  const auditedPages: string[] = [];
  const fallbacks: FontFallback[] = [];

  const cdp = await createFontAuditSession(page);

  while (queue.length > 0) {
    const url = queue.shift()!;
    if (visited.has(url)) continue;
    visited.add(url);

    const response = await page.goto(url, { waitUntil: "load" });
    const contentType = response?.headers()["content-type"];
    // Same-document fragment navigation has no response. Otherwise, skip
    // non-HTML resources even if their URL looked like a page.
    if (contentType && !contentType.includes("text/html")) continue;

    // Remember redirect targets so that equivalent URLs are not audited twice.
    // Fragments of fragment-sensitive pages identify distinct states.
    visited.add(
      fragmentSensitivePages.includes(url)
        ? page.url()
        : withoutFragment(page.url(), origin),
    );

    for (const link of await discoverPages(page, origin)) {
      if (!discovered.has(link)) {
        discovered.add(link);
        queue.push(link);
      }
    }

    auditedPages.push(page.url());
    fallbacks.push(...(await findSystemFontFallbacks(page, cdp)));

    if ((await page.locator("body noscript").count()) > 0) {
      const noJsPage = await browser.newPage({ javaScriptEnabled: false });
      try {
        await noJsPage.goto(url, { waitUntil: "load" });
        const noJsCdp = await createFontAuditSession(noJsPage);
        fallbacks.push(
          ...(await findSystemFontFallbacks(
            noJsPage,
            noJsCdp,
            "JavaScript disabled",
          )),
        );
      } finally {
        await noJsPage.close();
      }
    }
  }

  testInfo.annotations.push({
    type: "font-coverage",
    description: `Audited ${auditedPages.length} HTML pages`,
  });

  if (fallbacks.length > 0) {
    await testInfo.attach("system-font-fallbacks.json", {
      body: JSON.stringify(fallbacks, null, 2),
      contentType: "application/json",
    });
  }

  const details = fallbacks
    .slice(0, 20)
    .map(
      ({ page, state, text, fonts }) =>
        `${page}${state ? `\n  State: ${state}` : ""}\n  Text: ${text.slice(0, 160)}\n  Fonts: ${fonts
          .map((font) => `${font.familyName} (${font.glyphCount} glyphs)`)
          .join(", ")}`,
    )
    .join("\n\n");

  expect(
    fallbacks,
    `Found ${fallbacks.length} text elements using system fonts across ${auditedPages.length} pages.` +
      (details ? `\n\n${details}` : "") +
      (fallbacks.length > 20
        ? "\n\nSee system-font-fallbacks.json for all failures."
        : ""),
  ).toEqual([]);
});

async function createFontAuditSession(page: Page): Promise<CDPSession> {
  const cdp = await page.context().newCDPSession(page);
  await cdp.send("DOM.enable");
  await cdp.send("CSS.enable");
  return cdp;
}

/** Fragments only select content within a page, so do not crawl them separately. */
function withoutFragment(value: string, base: string): string {
  const url = new URL(value, base);
  url.hash = "";
  return url.href;
}

async function discoverPages(page: Page, origin: string): Promise<string[]> {
  const links = await page
    .locator("a[href]")
    .evaluateAll((anchors) =>
      anchors.map((anchor) => (anchor as HTMLAnchorElement).href),
    );

  return links
    .filter((link) => isCrawlablePage(link, origin))
    .map((link) => withoutFragment(link, origin));
}

/** Only crawl same-origin HTML pages, not feeds or downloadable assets. */
function isCrawlablePage(value: string, origin: string): boolean {
  const url = new URL(value, origin);

  if (url.origin !== origin || !["http:", "https:"].includes(url.protocol)) {
    return false;
  }

  const hasFileExtension = /\.[^/]+$/.test(url.pathname);
  return !hasFileExtension || /\.html?$/i.test(url.pathname);
}

type FontFallback = {
  page: string;
  state?: string;
  text: string;
  html: string;
  fonts: PlatformFontUsage[];
};

async function findSystemFontFallbacks(
  page: Page,
  cdp: CDPSession,
  state?: string,
): Promise<FontFallback[]> {
  await page.evaluate(() => document.fonts.ready);

  const { root } = await cdp.send("DOM.getDocument", {
    depth: -1,
    pierce: true,
  });

  const fallbacks: FontFallback[] = [];

  await visit(root, state);
  return fallbacks;

  async function auditNode(node: DomNode, state?: string) {
    // getPlatformFontsForNode only aggregates direct child TextNodes. For
    // example, querying BODY returns no fonts when all text is inside P nodes.
    const text = (node.children || [])
      .filter((child) => child.nodeType === 3)
      .map((child) => child.nodeValue || "")
      .join("")
      .trim();

    // Pseudo-elements are included even when CDP does not expose their
    // generated content as ordinary text nodes.
    if (!text && !node.nodeName.startsWith("::")) return;

    const { fonts } = await cdp.send("CSS.getPlatformFontsForNode", {
      nodeId: node.nodeId,
    });

    const systemFonts = fonts.filter(
      (font) => font.glyphCount > 0 && !font.isCustomFont,
    );
    if (systemFonts.length === 0) return;

    const { outerHTML } = await cdp.send("DOM.getOuterHTML", {
      nodeId: node.nodeId,
    });

    fallbacks.push({
      page: page.url(),
      state,
      text: text || node.nodeName,
      html: outerHTML.slice(0, 500),
      fonts: systemFonts,
    });
  }

  async function visitChildren(node: DomNode, state?: string) {
    for (const child of node.children || []) await visit(child, state);
    for (const child of node.pseudoElements || []) await visit(child, state);
    for (const child of node.shadowRoots || []) await visit(child, state);
    if (node.contentDocument) await visit(node.contentDocument, state);
  }

  async function visit(node: DomNode, state?: string): Promise<void> {
    if (IGNORED_TEXT_CONTAINERS.has(node.nodeName.toUpperCase())) return;

    if (node.nodeName === "DETAILS") {
      for (const open of [false, true]) {
        await setDetailsOpen(cdp, node.nodeId, open);
        await page.evaluate(() => document.fonts.ready);

        const currentState = `details ${open ? "open" : "closed"}`;
        const detailsState = state ? `${state}; ${currentState}` : currentState;
        await auditNode(node, detailsState);
        await visitChildren(node, detailsState);
      }
      return;
    }

    await auditNode(node, state);
    await visitChildren(node, state);
  }
}

async function setDetailsOpen(cdp: CDPSession, nodeId: number, open: boolean) {
  if (open) {
    await cdp.send("DOM.setAttributeValue", {
      nodeId,
      name: "open",
      value: "",
    });
  } else {
    await cdp.send("DOM.removeAttribute", { nodeId, name: "open" });
  }
}

declare const _cdp: CDPSession;
type UnPromise<T> = T extends Promise<infer U> ? U : never;
type DomNode = UnPromise<
  ReturnType<typeof _cdp.send<"DOM.getDocument">>
>["root"];
type PlatformFontUsage = UnPromise<
  ReturnType<typeof _cdp.send<"CSS.getPlatformFontsForNode">>
>["fonts"][number];
