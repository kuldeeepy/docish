import StarterKit from "@tiptap/starter-kit";

// Used by the browser editor AND by server-side validation and import, so the
// document schema cannot drift between them.
export const documentExtensions = [
  StarterKit.configure({
    heading: { levels: [1, 2, 3] },
    // It appends an empty paragraph on a mere click, which would save (and bump
    // the version of) a document nobody edited.
    trailingNode: false,
    // A click in the editor should place the cursor, not leave the page.
    link: { openOnClick: false },
  }),
];
