// Documents added to a brand-new database, so the demo has something to show.
import type { JSONContent } from "@tiptap/core";
import type { ShareRole } from "./types";

type Mark = "bold" | "italic" | "underline";

const text = (value: string, mark?: Mark): JSONContent => ({
  type: "text",
  text: value,
  ...(mark && { marks: [{ type: mark }] }),
});
const paragraph = (...content: JSONContent[]): JSONContent => ({ type: "paragraph", content });
const heading = (level: 1 | 2, value: string): JSONContent => ({
  type: "heading",
  attrs: { level },
  content: [text(value)],
});
const list = (type: "bulletList" | "orderedList", ...items: string[]): JSONContent => ({
  type,
  content: items.map((item) => ({ type: "listItem", content: [paragraph(text(item))] })),
});
const doc = (...content: JSONContent[]): JSONContent => ({ type: "doc", content });

export const SAMPLE_DOCUMENTS: {
  title: string;
  ownerId: string;
  sharedWith: { userId: string; role: ShareRole };
  content: JSONContent;
}[] = [
  {
    title: "Product roadmap",
    ownerId: "alice",
    sharedWith: { userId: "bob", role: "editor" },
    content: doc(
      heading(1, "Product roadmap"),
      paragraph(
        text("Our focus this quarter is "),
        text("making collaboration feel effortless", "bold"),
        text(". Dates are "),
        text("estimates", "italic"),
        text(", not promises."),
      ),
      heading(2, "Priorities"),
      list(
        "orderedList",
        "Faster, more reliable saving",
        "Clearer sharing and permissions",
        "Import from Word and Markdown",
      ),
      heading(2, "Not this quarter"),
      list("bulletList", "Comments and suggestions", "Offline editing"),
      paragraph(text("Review this plan every other Monday.", "underline")),
    ),
  },
  {
    title: "Team handbook",
    ownerId: "alice",
    sharedWith: { userId: "bob", role: "viewer" },
    content: doc(
      heading(1, "Team handbook"),
      paragraph(
        text("Welcome! This is the "),
        text("short version", "italic"),
        text(" of how we work together."),
      ),
      heading(2, "Ground rules"),
      list(
        "bulletList",
        "Write things down where others can find them",
        "Ask early when something is unclear",
        "Give feedback kindly and directly",
      ),
      heading(2, "Your first week"),
      list("orderedList", "Read this handbook", "Meet your teammates", "Ship a small change"),
      paragraph(
        text("Core hours are "),
        text("10:00 to 16:00", "bold"),
        text(". "),
        text("Protect your focus time.", "underline"),
      ),
    ),
  },
];
