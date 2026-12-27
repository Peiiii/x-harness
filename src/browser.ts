import type { BoundaryRecord } from "./boundary.js";
import { readPeople, readProfile } from "./readers-profile.js";
import { readThreadLikeSurface } from "./readers-thread-likes.js";
import { readPosts } from "./readers-posts.js";
import { readComposer, readMediaEditor } from "./readers-composer.js";
import { readNavigation, readMenu } from "./readers-navigation.js";
import { readSubmissionUISurface } from "./submission-ui-capture.js";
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
  const readText = (root: any, preserveProtocol = false): string => {
    const nativeRoot =
      !root.getAttribute?.("data-testid") &&
      (root.id?.endsWith("-text") || root.getAttribute?.("lang"));
    const read = (node: Node): string => {
      if (node.nodeType === 3) return node.textContent ?? "";
      if (
        node.nodeType === 1 &&
        (node as Element).getAttribute("aria-hidden") === "true" &&
        getComputedStyle(node as Element).opacity === "0"
      )
        return "";
      if (node.nodeType === 1) {
        if ((node as Element).tagName === "BR") return "\n";
        const href = (node as Element).getAttribute("href") ?? "";
        if (
          nativeRoot &&
          preserveProtocol &&
          /^https?:\/\//.test(href) &&
          !/^https:\/\/t\.co\//.test(href)
        )
          return href;
        if (/^\/\w{1,15}\/status\/\d+$/.test(href))
          return `https://x.com${href}`;
        const inert = !href && (node as Element).closest?.("a") === null;
        if (/^https:\/\/t\.co\/[A-Za-z0-9]+$/.test(href) || inert) {
          const hidden = Array.from(
            (node as Element).querySelectorAll?.('span[aria-hidden="true"]') ??
              [],
          );
          const invisible = hidden.filter(
            (el) =>
              getComputedStyle(el).opacity === "0" && Boolean(el.textContent),
          );
          const protocol = invisible.find((el) =>
            /^https?:\/\/$/.test(el.textContent ?? ""),
          );
          const ellipsis = Array.from(
            (node as Element).querySelectorAll?.("span") ?? [],
          ).at(-1);
          const shortURL = node.textContent?.match(/^https?:\/\/[^\s…]+$/)?.[0];
          if (
            preserveProtocol &&
            protocol &&
            invisible.length === 1 &&
            hidden.length === 1 &&
            shortURL
          )
            return shortURL;
          const complete = node.textContent?.match(/^https?:\/\/(\S+)…$/)?.[1];
          if (
            protocol &&
            invisible.length > 1 &&
            ellipsis?.textContent === "…" &&
            getComputedStyle(ellipsis).opacity === "1" &&
            complete
          )
            return preserveProtocol
              ? protocol.textContent + complete
              : complete;
        }
      }
      return [...node.childNodes].map(read).join("");
    };
    return root.childNodes ? read(root) : root.innerText;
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
    const replyTexts = dialogs.flatMap((el: any) =>
      [...el.querySelectorAll('[data-testid="tweetText"]')].filter(visible),
    );
    const replyQuotes = Array.from(
      new Set(
        replyTexts.map((text: any) =>
          readText(text)?.replace(
            /\s+(?:https?:\/\/\s*)?pic\.x\.com\/[A-Za-z0-9]+\s*$/,
            "",
          ),
        ),
      ),
    );
    return {
      ...base,
      replyToId: ids.length === 1 ? ids[0] : null,
      inlineComposer: dialogs.length === 0,
      replyContexts: Array.from(
        new Set(
          dialogs.map((el) =>
            replyTexts.reduce(
              (context: string, text: any) =>
                text.innerText
                  ? context.replace(text.innerText, () => readText(text))
                  : context,
              el.innerText,
            ),
          ),
        ),
      ),
      replyQuotes,
    };
  }
  if (view !== "posts") return base;
  const all = [...document.querySelectorAll<HTMLElement>("article")].filter(
    visible,
  );
  return {
    ...base,
    bodies: posts.map((post: any) => {
      const articles = all.filter(
        (article: any) =>
          [...article.querySelectorAll("time")].some(
            (time: any) =>
              visible(time) &&
              time.closest("a")?.getAttribute("href") === post.primary,
          ) ||
          [...article.querySelectorAll("a[href]")]
            .filter(visible)
            .some(
              (link: any) =>
                link.getAttribute("href") === post.primary &&
                !link.closest('[id$="-text"]') &&
                (link.id?.endsWith("-time") ||
                  /^\d{1,2}:\d{2}\s*·\s*\d{4}年/.test(link.innerText.trim())),
            ),
      );
      const unquoted = (selector: string) =>
        articles.length === 1
          ? [...articles[0].querySelectorAll(selector)].filter(
              (el: any) =>
                visible(el) && !el.closest?.('[role="link"][tabindex="0"]'),
            )
          : [];
      const nativeTime =
        articles.length === 1
          ? [...articles[0].querySelectorAll("a[href]")].filter(
              (link: any) =>
                visible(link) &&
                link.getAttribute("href") === post.primary &&
                !link.closest('[id$="-text"]') &&
                (link.id?.endsWith("-time") ||
                  /^\d{1,2}:\d{2}\s*·\s*\d{4}年/.test(link.innerText.trim())),
            )
          : [];
      const nativeBody =
        nativeTime.length === 1
          ? nativeTime[0].id?.endsWith("-time")
            ? unquoted('[id="' + nativeTime[0].id.slice(0, -5) + '-text"]')
            : unquoted('[id$="-text"]')
          : [];
      let texts = [
        ...new Set([...unquoted('[data-testid="tweetText"]'), ...nativeBody]),
      ].filter(
        (el: any) =>
          !el.closest?.('[data-testid="twitterArticleRichTextView"]'),
      );
      if (!texts.length && nativeTime.length === 1) {
        const localized = unquoted('[lang][dir="auto"]').filter(
          (node: any) => !node.closest('a[href*="/status/"]'),
        );
        const roots = localized.filter(
          (node: any) =>
            !localized.some(
              (other: any) => other !== node && other.contains(node),
            ),
        );
        if (roots.length === 1) texts = roots;
      }
      const articleViews = unquoted('[data-testid="twitterArticleReadView"]');
      const articleBody = (() => {
        if (articleViews.length !== 1 || texts.length) return null;
        const readUniqueText = (selector: string) => {
          const nodes = [
            ...articleViews[0].querySelectorAll<HTMLElement>(selector),
          ].filter(visible);
          return nodes.length === 1 ? nodes[0].innerText?.trim() : null;
        };
        const title = readUniqueText('[data-testid="twitter-article-title"]');
        const body = readUniqueText(
          '[data-testid="twitterArticleRichTextView"]',
        );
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
      const textRoot =
        texts.length === 1 && articleViews.length === 0 ? texts[0] : null;
      const nativeText =
        nativeTime.length === 1 &&
        textRoot &&
        !textRoot.getAttribute?.("data-testid");
      const body = textRoot
        ? nativeText
          ? (textRoot as HTMLElement).innerText
          : readText(textRoot)
        : articleBody;
      const withProtocols = textRoot ? readText(textRoot, true) : body;
      const markup = () => {
        const clone = articles[0]?.cloneNode?.(true) as HTMLElement | undefined;
        if (!clone) return undefined;
        clone
          .querySelectorAll("svg,script,style")
          .forEach((node: any) => node.remove());
        for (const node of [clone, ...clone.querySelectorAll("*")])
          for (const attribute of [...node.attributes])
            if (
              ![
                "id",
                "role",
                "href",
                "lang",
                "dir",
                "datetime",
                "aria-label",
                "data-testid",
              ].includes(attribute.name)
            )
              node.removeAttribute(attribute.name);
        return clone.outerHTML.slice(0, 14000);
      };
      return {
        id: post.id,
        body,
        ...(!body &&
        articles.length === 1 &&
        typeof articles[0].cloneNode === "function"
          ? { bodyMarkup: markup() }
          : {}),
        articleTitle: articleBody?.split("\n", 1)[0],
        ...(withProtocols !== body
          ? { bodyWithLinkProtocols: withProtocols }
          : {}),
        replyToId,
        parentEvidence,
        quoteCards:
          articles.length === 1
            ? [...articles[0].querySelectorAll('[role="link"][tabindex="0"]')]
                .filter(
                  (card: any) =>
                    visible(card) &&
                    !card.parentElement?.closest?.(
                      '[role="link"][tabindex="0"]',
                    ),
                )
                .map((card: any) => ({
                  text: card.innerText,
                  links: [...(card.querySelectorAll?.("a[href]") ?? [])]
                    .filter(visible)
                    .map((a: any) => a.getAttribute("href")),
                  author: (() => {
                    const handles = new Set(
                      [...(card.querySelectorAll?.("span") ?? [])]
                        .filter(
                          (el: any) =>
                            visible(el) &&
                            !el.closest('[data-testid="tweetText"]') &&
                            el.closest('[role="link"][tabindex="0"]') ===
                              card &&
                            /^@[A-Za-z0-9_]{1,15}$/.test(el.innerText.trim()),
                        )
                        .map((el: any) => el.innerText.trim().slice(1)),
                    );
                    return handles.size === 1 ? [...handles][0] : null;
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
  const readSubmissionUISurface = ${readSubmissionUISurface.toString()};
  const readers = { posts:readPosts, people:readPeople, person:readProfile, composer:readComposer, media:readMediaEditor, navigation:readNavigation, menu:readMenu, account:()=>({}) };
  if (!readers[query.view]) throw new Error('未封装的DOM视图');
  const raw = readers[query.view](query);
  if(query.view==='account' && query.submissionSurface===true) raw.submissionSurface=readSubmissionUISurface();
  if(query.view==='posts') raw.hasUnsavedEditor=[...document.querySelectorAll('textarea,[contenteditable="true"],input[type="file"]')].some(node=>node.files?.length || (typeof node.value==='string'?node.value:node.innerText??node.textContent??'').trim()) || [...document.querySelectorAll('[data-testid="attachments"]')].some(node=>!node.closest('article'));
  if(query.view==='account' && query.readinessSurface===true) {
    try {
      const inspected=readPosts({limit:query.readinessLocator?5:1});
      const locator=query.readinessLocator;
      const expected=typeof locator?.hasText?.text==='string'?locator.hasText.text:undefined;
      const normalized=value=>String(value??'').replace(/\\s+/g,' ').trim().toLowerCase();
      raw.readinessSurface={renderedArticles:inspected.renderedArticles,loading:inspected.loading,emptyEvidence:inspected.emptyEvidence,
        ...(locator?{locator:{css:locator.css?.slice(0,160),role:locator.role,index:locator.index,visible:locator.visible,hasTextLength:expected?.length,hasTextPrefix:expected?.slice(0,120),hasTextRegex:locator.hasText?.regex?.slice(0,120),hasSelector:locator.has?.css?.slice(0,400),hasNotSelector:locator.hasNot?.css?.slice(0,400)},candidates:inspected.posts.map(post=>({id:post.id,author:post.author,primary:post.primary,textLength:post.text?.length,textPrefix:post.text?.slice(0,120),needsExpansion:post.needsExpansion,missing:post.missing,rawTextMatch:expected!==undefined?post.text?.toLowerCase().includes(expected.toLowerCase()):undefined,normalizedTextMatch:expected!==undefined?normalized(post.text).includes(normalized(expected)):undefined,expectedPrefixPresent:expected!==undefined?normalized(post.text).includes(normalized(expected).slice(0,80)):undefined}))}:{}),
        articleVisibility:[...document.querySelectorAll('article')].filter(node=>node.getClientRects().length).slice(0,8).map(node=>({role:node.getAttribute('role'),ariaHidden:Boolean(node.closest('[aria-hidden="true"]')),visibility:getComputedStyle(node).visibility})),
        ...(inspected.loadError?{loadError:inspected.loadError}:{}),...(inspected.postSurface?{postSurface:inspected.postSurface}:{})};
    } catch(error) { raw.readinessSurface={captureError:String(error?.message??error).slice(0,160)}; }
  }
  const surface = readXSurface({...query, posts:(raw.posts??[]).map(p=>({id:p.id,primary:p.primary}))});
  return {...raw,...surface,...readThreadLikeSurface(query),
    domReadTiming:{enteredAtMs,finishedAtMs:Date.now(),visibilityState},needsStateCheck:Boolean(raw.needsStateCheck)||!surface.accountHandle,
    ...(query.view==='posts'?{posts:raw.posts.map(p=>({...p,...surface.bodies.find(b=>b.id===p.id)}))}: {})};
}`;
