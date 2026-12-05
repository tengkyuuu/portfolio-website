import { describe, expect, it } from "vitest";
import { DEFAULT_CONTENT } from "./content";
import { migratePortfolioContent } from "./content-migration";
import legacy from "./legacy-branding.json";
import { locateQuote, selectionMarks } from "./highlights";
import { breakable, fitScale, pageOffset, pagePlacement, sheetHeight } from "./pagination";
import { publicResumeContent } from "./public-resume";

describe("content upgrade", () => {
  it("upgrades obsolete copy while preserving unrelated admin edits", () => {
    const before = structuredClone(DEFAULT_CONTENT);
    before.hero.role = legacy.hero.role;
    before.hero.email = "custom@example.com";
    before.about.paragraphs = legacy.about.paragraphs;
    before.about.highlights = ["My custom highlight"];
    before.projects.find((p) => p.id === "stormfresh-erp")!.contribution = "One of five engineers. Custom contribution.";
    before.projects.find((p) => p.id === "flux")!.metrics = [{ label: "Old count", pre: "0", post: "10", delta: "10" }];
    const next = migratePortfolioContent(before);
    expect(next.hero.role).toBe("AI-Driven Computer Engineer · Full-Stack Development & Design");
    expect(next.hero.email).toBe("custom@example.com");
    expect(next.about.highlights).toEqual(["My custom highlight"]);
    expect(next.projects.find((p) => p.id === "stormfresh-erp")!.contribution).toBe("One of four engineers. Custom contribution.");
    expect(next.projects.find((p) => p.id === "flux")!.metrics).toBeUndefined();
    expect(migratePortfolioContent(next)).toEqual(next);
    expect(before.hero.role).toBe(legacy.hero.role);
  });
  it("has an explicit public software preset independent of private résumé drafts", () => {
    expect(publicResumeContent.hero.role).toBe("AI-Driven Computer Engineer · Full-Stack Development & Design");
    expect(publicResumeContent.projects.map((p) => p.id)).toEqual(["stormfresh-erp", "flux", "rallys-transfers"]);
    expect(publicResumeContent.projects[0].blurb).toContain("four engineers");
  });
});

describe("page boundaries", () => {
  it("keeps a fitting block where it is and moves a crossing block to the next content inset", () => {
    expect(pagePlacement(100, 200, 1123, 28, 37, 64)).toBe(0);
    expect(pagePlacement(1000, 100, 1123, 28, 37, 64)).toBe(188);
    expect(pagePlacement(1151, 100, 1123, 28, 37, 64)).toBe(37);
  });
  it("leaves oversized blocks for semantic fragmentation instead of endlessly shifting them", () => {
    expect(pagePlacement(100, 2000, 1123, 28, 37, 64)).toBe(0);
  });
  it("shrinks a case study only as far as one sheet requires", () => {
    // Height falls with scale; the sheet holds 1000.
    const fits = (natural: number) => (scale: number) => natural * scale <= 1000;
    expect(fitScale(fits(900), 0.8)).toBe(1);
    const scale = fitScale(fits(1100), 0.8);
    expect(scale).toBeLessThanOrEqual(1000 / 1100);
    expect(scale).toBeGreaterThan(0.89);
  });
  it("leaves content at full size when no acceptable scale fits one sheet", () => {
    expect(fitScale((scale) => 1500 * scale <= 1000, 0.8)).toBe(1);
  });
  it("keeps A4 sheets on desktop and gives phone sheets room for more than one card", () => {
    expect(sheetHeight(794)).toBe(1123);
    expect(sheetHeight(600)).toBe(Math.round(600 * 1123 / 794));
    // A 390px phone gets a 366px sheet; at A4 it held ~440px of content,
    // one skill card or Challenge block, and ended most sheets half empty.
    expect(sheetHeight(366) - 23 - 54).toBeGreaterThan(2 * 295);
  });
  it("breaks plain text blocks across sheets but keeps boxed blocks whole", () => {
    const make = (html: string) => {
      const host = document.createElement("div");
      host.innerHTML = html;
      document.body.append(host);
      return host.firstElementChild as HTMLElement;
    };
    expect(breakable(make("<div><h3>Challenge</h3><p>Text</p></div>"))).toBe(true);
    expect(breakable(make('<div style="border: 1px solid"><h3>Quick facts</h3><p>Text</p></div>'))).toBe(false);
    expect(breakable(make('<div style="background-color: red"><p>A</p><p>B</p></div>'))).toBe(false);
    expect(breakable(make("<a href='#'><h3>Card</h3><p>Text</p></a>"))).toBe(false);
    expect(breakable(make("<div><p>Only child</p></div>"))).toBe(false);
  });
  it("places sheets left to right, then onto the next row", () => {
    // Three to a row; sheets are 794 wide and 1123 tall with a 28px gap.
    expect(pageOffset(0, 3, 822, 1151)).toEqual({ x: 0, y: 0 });
    expect(pageOffset(2, 3, 822, 1151)).toEqual({ x: 1644, y: -2302 });
    expect(pageOffset(3, 3, 822, 1151)).toEqual({ x: 0, y: -2302 });
    expect(pageOffset(4, 3, 822, 1151)).toEqual({ x: 822, y: -3453 });
  });
});

describe("visitor text marks", () => {
  it("reanchors a quote after nearby text is inserted", () => {
    const mark = { quote: "software", prefix: "Build ", suffix: " carefully", start: 6 };
    expect(locateQuote("Note: Build software carefully", mark)).toBe(12);
    expect(locateQuote("Build hardware carefully", mark)).toBeNull();
  });
  it("refuses ambiguous repeated text", () => {
    expect(locateQuote("same same", { quote: "same", prefix: "", suffix: "", start: 0 })).toBeNull();
  });
  it("splits a selection across paragraphs while excluding controls", () => {
    const root = document.createElement("div");
    root.innerHTML = '<p id="a">First passage</p><button>Ignore me</button><p id="b">Second passage</p>';
    document.body.append(root);
    const paragraphs = root.querySelectorAll("p");
    const range = document.createRange();
    range.setStart(paragraphs[0].firstChild!, 6);
    range.setEnd(paragraphs[1].firstChild!, 6);
    const marks = selectionMarks(root, range, "work:en");
    expect(marks.map((mark) => mark.quote)).toEqual(["passage", "Second"]);
    expect(marks.every((mark) => mark.scope === "work:en")).toBe(true);
    root.remove();
  });
});
