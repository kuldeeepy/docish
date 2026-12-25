// @vitest-environment happy-dom
import { Editor } from "@tiptap/core";
import { describe, expect, it } from "vitest";
import { documentExtensions } from "@/lib/editor-extensions";

describe("editor", () => {
  it("leaves a document ending in a list unchanged when it is only clicked", () => {
    const content = {
      type: "doc",
      content: [
        {
          type: "bulletList",
          content: [
            {
              type: "listItem",
              content: [{ type: "paragraph", content: [{ type: "text", text: "one" }] }],
            },
          ],
        },
      ],
    };
    const editor = new Editor({
      element: document.createElement("div"),
      extensions: documentExtensions,
      content,
    });
    const before = editor.getJSON();
    editor.commands.setTextSelection(3); // what a click does
    expect(editor.getJSON()).toEqual(before);
    editor.destroy();
  });
});
