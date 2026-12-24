import type { DOMDependencies } from "./browser-dom-dependencies.js";

export class DOMMediaAlt {
  constructor(
    private readonly dependencies: Pick<
      DOMDependencies,
      "tab" | "observe" | "locator" | "unique"
    >,
  ) {}

  async complete(asset: any, imageIndex: number) {
    const { tab, observe, locator, unique } = this.dependencies;
    const legacy =
      /^(?:编辑|Edit)(?:图片|照片|媒体| image| photo| media)?(?: \d+)?$/i;
    const direct =
      /^(?:(?:添加|编辑)\s*描述|(?:Add|Edit) description)$|^(?:图片描述：|Image description:)/i;
    const ready =
      /^(?:(?:编辑|Edit)(?:图片|照片|媒体| image| photo| media)?(?: \d+)?|(?:添加|编辑)\s*描述|(?:Add|Edit) description)$|^(?:图片描述：|Image description:)/i;
    await tab.playwright
      .getByRole("button", { name: ready })
      .nth(imageIndex)
      .waitFor({ state: "visible", timeoutMs: 30000 });
    const composer = await observe({ view: "composer" });
    if (
      composer.needsStateCheck ||
      composer.alerts?.length ||
      !Array.isArray(composer.buttons)
    )
      throw Error("图片上传后编辑器未确认");
    const nativeControls = composer.buttons.filter(
      (b: any) => direct.test(b.label) && !b.disabled,
    );
    const native = nativeControls.length > 0;
    const edits = native
      ? nativeControls
      : composer.buttons.filter(
          (b: any) => legacy.test(b.label) && !b.disabled,
        );
    if (
      edits.length !== imageIndex + 1 ||
      (native && composer.images?.length !== imageIndex + 1)
    )
      throw Error("图片编辑入口数量与上传顺序不匹配");
    const editLocator = locator("button", native ? direct : legacy).filter({
      visible: true,
    });
    if ((await editLocator.count()) !== edits.length)
      throw Error("图片编辑入口已变化");
    await editLocator.nth(imageIndex).click();
    const altTab = native
      ? /^ALT$/i
      : /^(编辑图片描述|Edit image description)$/i;
    try {
      await tab.playwright
        .getByRole("tab", { name: altTab })
        .filter({ visible: true })
        .waitFor({ state: "visible", timeoutMs: 30000 });
    } catch (error) {
      const media = await observe({ view: "media" });
      const visibility = await tab.playwright
        .evaluate(() => document.visibilityState)
        .catch(() => "unknown");
      throw Error(
        "Media ALT editor not ready: " +
          JSON.stringify({
            missing: media.missing,
            controls: media.controls?.length,
            fields: media.fields?.length,
            visibility,
          }),
        { cause: error },
      );
    }
    let media = await observe({ view: "media" });
    const tabControl = media.controls?.find(
      (c: any) => c.role === "tab" && altTab.test(c.label),
    );
    if (!tabControl || (native && media.mediaLayout !== "native-alt"))
      throw Error("ALT页签未观察");
    if (!native || tabControl.selected !== true)
      await (await unique(locator("tab", tabControl.label))).click();
    media = await observe({ view: "media" });
    if (
      media.needsStateCheck ||
      media.alerts?.length ||
      media.fields.length !== 1
    )
      throw Error("ALT输入未唯一观察");
    await (
      await unique(locator("textbox").filter({ visible: true }))
    ).fill(asset.alt);
    media = await observe({ view: "media" });
    if (media.fields[0]?.value !== asset.alt) throw Error("ALT全文不匹配");
    const save = media.controls.filter(
      (c: any) =>
        c.role === "button" && /^(保存|Save)$/i.test(c.label) && !c.disabled,
    );
    if (save.length !== 1) throw Error("ALT保存入口不唯一");
    await (await unique(locator("button", save[0].label))).click();
    await tab.playwright
      .getByRole("tab", { name: altTab })
      .filter({ visible: true })
      .waitFor({ state: "hidden", timeoutMs: 30000 });
    let after = await observe({ view: "composer" });
    if (
      !after.alerts?.length &&
      (after.needsStateCheck || !after.images?.length)
    ) {
      await editLocator
        .nth(imageIndex)
        .waitFor({ state: "visible", timeoutMs: 30000 });
      after = await observe({ view: "composer" });
    }
    if (after.needsStateCheck || !after.images?.length)
      throw Error("上传图片未回到编辑器");
    return {
      completed: true,
      value: {
        assets: [{ path: asset.path, alt: asset.alt }],
        mediaEvidence: media,
        composer: after,
      },
    };
  }
}
