import type { BoundaryRecord } from "./boundary.js";
import { readPeople, readProfile } from "./readers-profile.js";
import { readThreadLikeSurface } from "./readers-thread-likes.js";
import { readPosts } from "./readers-posts.js";
import { readComposer, readMediaEditor } from "./readers-composer.js";
import { readNavigation, readMenu } from "./readers-navigation.js";
export { createDOMXBrowser, readXNetworkDiagnostics } from "./browser-dom.js";
export { createNativeXBrowser } from "./browser-native.js";
// Read-only supplement: account identity, composer context and exact tweet bodies.
// Existing readers still own article/profile/composer boundaries.
export function readXSurface({
  view,
  posts = [],
  targetId,
  replyTargetId,
}: any = {}): any {
  const visible = (el: any) => el.getClientRects().length > 0;
  // Use the same observed text nodes for detail bodies and composer quotes.
  // Layout innerText differs around inline mentions, hidden protocols and links.
  // Binding-only URL markers preserve exact observed hrefs and positions when X clips labels.
  // Reject literal NUL input so authored text cannot impersonate a link marker.
  const readText = (root: any, bindLinks = false): string | null => {
    if (bindLinks && root.textContent?.includes("\0")) return null;
    const read = (node: Node): string => {
      if (node.nodeType === 3) return node.textContent ?? "";
      if (
        node.nodeType === 1 &&
        (node as Element).getAttribute("aria-hidden") === "true" &&
        getComputedStyle(node as Element).opacity === "0"
      )
        return "";
      if (node.nodeType === 1 && (node as Element).tagName === "A") {
        const href = (node as Element).getAttribute("href") ?? "";
        const label = [...node.childNodes].map(read).join("");
        if (
          bindLinks &&
          /^(https?:\/\/|\/\w+\/status\/)/i.test(href) &&
          /^(?:https?:\/\/)?[A-Za-z0-9.-]+\.[A-Za-z]{2,}(?:[/?#]|$)/.test(
            label.trim(),
          )
        ) {
          if (/^(?:https?:\/\/)?pic\.x\.com\/[A-Za-z0-9]+$/.test(label.trim()))
            return "";
          return "\0" + JSON.stringify(href) + "\0";
        }
        if (/^\/\w{1,15}\/status\/\d+$/.test(href))
          return `https://x.com${href}`;
        return label;
      }
      return [...node.childNodes].map(read).join("");
    };
    const text = root.childNodes ? read(root) : root.innerText;
    return bindLinks ? text.trimEnd() : text;
  };
  const profile = [...document.querySelectorAll<HTMLElement>("a[href]")].filter(
    (el: any) =>
      visible(el) &&
      ["个人资料", "Profile"].includes(
        el.getAttribute("aria-label") || el.innerText.trim(),
      ) &&
      /^\/\w{1,15}$/.test(el.getAttribute("href")),
  );
  const own =
    profile.length === 1 ? profile[0].getAttribute("href")!.slice(1) : null;
  const base: BoundaryRecord = {
    page: location.href,
    accountHandle: own,
    accountURL: own ? `https://x.com/${own}` : null,
    alerts: [...document.querySelectorAll<HTMLElement>('[role="alert"]')]
      .filter(visible)
      .map((el: any) => el.innerText),
  };
  if (view === "composer") {
    const visibleDialogs = [
      ...document.querySelectorAll<HTMLElement>('[role="dialog"]'),
    ].filter((el: any) => visible(el) && !el.closest('[aria-hidden="true"]'));
    const dialogs = visibleDialogs.filter(
      (dialog: any) =>
        !visibleDialogs.some(
          (other: any) => other !== dialog && dialog.contains(other),
        ),
    );
    const ids =
      dialogs.length === 1
        ? [
            ...new Set(
              [...dialogs[0].querySelectorAll("a[href]")]
                .filter(visible)
                .flatMap(
                  (el: any) =>
                    el
                      .getAttribute("href")
                      .match(/^\/\w+\/status\/(\d+)$/)?.[1] ?? [],
                ),
            ),
          ]
        : [];
    const replyContexts = [...new Set(dialogs.map((el: any) => el.innerText))];
    const quoteTexts = [
      ...new Set(
        dialogs.flatMap((dialog: any) =>
          [...dialog.querySelectorAll('[data-testid="tweetText"]')].filter(
            visible,
          ),
        ),
      ),
    ];
    const replyQuotes = [
      ...new Set(quoteTexts.map((text: any) => readText(text))),
    ];
    return {
      ...base,
      replyToId: ids.length === 1 ? ids[0] : null,
      inlineComposer: dialogs.length === 0,
      replyContexts,
      replyQuotes,
      replyBindings: quoteTexts.map((text: any) => readText(text, true)),
    };
  }
  if (view === "posts") {
    const all = [...document.querySelectorAll<HTMLElement>("article")].filter(
      visible,
    );
    return {
      ...base,
      bodies: posts.map((post: any) => {
        const articles = all.filter(
          (article: any) =>
            [...article.querySelectorAll("time")]
              .filter(visible)
              .find(
                (time: any) =>
                  time.closest("a")?.getAttribute("href") === post.primary,
              )
              ?.closest("a")
              ?.getAttribute("href") === post.primary,
        );
        const texts =
          articles.length === 1
            ? [
                ...articles[0].querySelectorAll('[data-testid="tweetText"]'),
              ].filter(
                (el: any) =>
                  visible(el) && !el.closest?.('[role="link"][tabindex="0"]'),
              )
            : [];
        const articleViews =
          articles.length === 1
            ? [
                ...articles[0].querySelectorAll(
                  '[data-testid="twitterArticleReadView"]',
                ),
              ].filter(
                (el: any) =>
                  visible(el) && !el.closest?.('[role="link"][tabindex="0"]'),
              )
            : [];
        const articleBody = (() => {
          if (articleViews.length !== 1 || texts.length) return null;
          const views = articleViews;
          const titles = [
            ...views[0].querySelectorAll<HTMLElement>(
              '[data-testid="twitter-article-title"]',
            ),
          ].filter(visible);
          const bodies = [
            ...views[0].querySelectorAll<HTMLElement>(
              '[data-testid="twitterArticleRichTextView"]',
            ),
          ].filter(visible);
          if (titles.length !== 1 || bodies.length !== 1) return null;
          const title = titles[0].innerText?.trim();
          const body = bodies[0].innerText?.trim();
          return title && body ? `${title}\n\n${body}` : null;
        })();
        let replyToId: any = null,
          parentEvidence: any = null;
        const childIndex = all.indexOf(articles[0]);
        if (
          replyTargetId &&
          targetId === post.id &&
          articles.length === 1 &&
          childIndex > 0 &&
          new URL(location.href).pathname.endsWith(`/status/${post.id}`)
        ) {
          // Nested conversations can include older ancestors before the direct parent.
          const parent = [...all[childIndex - 1].querySelectorAll("time")]
            .filter(visible)
            .find((time: any) =>
              /^\/\w+\/status\/\d+$/.test(
                time.closest("a")?.getAttribute("href") ?? "",
              ),
            )
            ?.closest("a")
            ?.getAttribute("href");
          const match = parent?.match(/^\/(\w+)\/status\/(\d+)$/);
          const labels = [...articles[0].querySelectorAll("div,span")]
            .filter(visible)
            .filter(
              (el: any) =>
                !el.closest('[data-testid="tweetText"]') &&
                !el.querySelector('[data-testid="tweetText"]'),
            )
            .map((el: any) => el.innerText.trim().replace(/\s+/g, " "));
          const directLabel =
            match &&
            labels.some((text: any) =>
              [`回复 @${match[1]}`, `Replying to @${match[1]}`].includes(text),
            );
          // X can omit the inline reply label on a permalink. Its title still prefixes the direct
          // recipient before older ancestors; require that prefix and the adjacent parent together.
          const titleRecipient = (document.title ?? "").match(
            /[“"]@([A-Za-z0-9_]{1,15})(?=\s)/,
          )?.[1];
          const titleMatchesParent =
            match && titleRecipient?.toLowerCase() === match[1].toLowerCase();
          if (
            match?.[2] === replyTargetId &&
            (directLabel || titleMatchesParent)
          ) {
            replyToId = match[2];
            parentEvidence = {
              parentPrimary: parent,
              childPrimary: post.primary,
              labels: labels.filter((text: any) =>
                /^(回复|Replying to) @/.test(text),
              ),
              ...(titleMatchesParent ? { titleRecipient } : {}),
            };
          }
        }
        // Exclude observed nested quote-card text; any remaining ambiguity stays unknown.
        return {
          id: post.id,
          body:
            texts.length === 1 && articleViews.length === 0
              ? readText(texts[0])
              : articleBody,
          composerBinding:
            texts.length === 1 && articleViews.length === 0
              ? readText(texts[0], true)
              : null,
          replyToId,
          parentEvidence,
          quoteCards:
            articles.length === 1
              ? [...articles[0].querySelectorAll('[role="link"][tabindex="0"]')]
                  .filter(visible)
                  .map((card: any) => ({
                    text: card.innerText,
                    links: [...(card.querySelectorAll?.("a[href]") ?? [])]
                      .filter(visible)
                      .map((a: any) => a.getAttribute("href")),
                    author: (() => {
                      const handles = [
                        ...new Set(
                          [...(card.querySelectorAll?.("span") ?? [])]
                            .filter(
                              (el: any) =>
                                visible(el) &&
                                !el.closest('[data-testid="tweetText"]') &&
                                /^@[A-Za-z0-9_]{1,15}$/.test(
                                  el.innerText.trim(),
                                ),
                            )
                            .map((el: any) => el.innerText.trim().slice(1)),
                        ),
                      ];
                      return handles.length === 1 ? handles[0] : null;
                    })(),
                    body: card.querySelector?.('[data-testid="tweetText"]')
                      ?.innerText,
                    datetime: card
                      .querySelector?.("time")
                      ?.getAttribute("datetime"),
                  }))
                  .filter((card: any) => card.text?.trim())
              : [],
        };
      }),
    };
  }
  return base;
}
// CUA accepts a page-function string. Compose the existing read-only parsers,
// rather than running two browser requests or maintaining another tweet parser.
export const atomicObservationCode = `(query) => {
  const enteredAtMs = Date.now();
  const visibilityState = document.visibilityState;
  const readThreadLikeSurface = ${readThreadLikeSurface.toString()};
  const readPosts = ${readPosts.toString()};
  const readProfile = ${readProfile.toString()};
  const readPeople = ${readPeople.toString()};
  const readComposer = ${readComposer.toString()};
  const readMediaEditor = ${readMediaEditor.toString()};
  const readNavigation = ${readNavigation.toString()};
  const readMenu = ${readMenu.toString()};
  const readXSurface = ${readXSurface.toString()};
  const readers = { posts:readPosts, people:readPeople, person:readProfile, composer:readComposer, media:readMediaEditor, navigation:readNavigation, menu:readMenu, account:()=>({}) };
  if (!readers[query.view]) throw new Error('未封装的DOM视图');
  const raw = readers[query.view](query);
  const surface = readXSurface({...query, posts:(raw.posts??[]).map(p=>({id:p.id,primary:p.primary}))});
  return {...raw,...surface,...readThreadLikeSurface(query),
    domReadTiming:{enteredAtMs,finishedAtMs:Date.now(),visibilityState},needsStateCheck:Boolean(raw.needsStateCheck)||!surface.accountHandle,
    ...(query.view==='posts'?{posts:raw.posts.map(p=>({...p,...surface.bodies.find(b=>b.id===p.id)}))}: {})};
}`;
