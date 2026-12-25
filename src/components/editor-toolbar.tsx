"use client";

import { useEditorState, type Editor } from "@tiptap/react";
import { Bold, Italic, List, ListOrdered, Redo2, Underline, Undo2 } from "lucide-react";
import type { MouseEvent, ReactElement } from "react";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Separator } from "@/components/ui/separator";
import { Toggle } from "@/components/ui/toggle";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";

const HEADING_LEVELS = [1, 2, 3] as const;

// Keeps focus (and the cursor) in the editor, so typing can continue at once.
const keepEditorFocus = (event: MouseEvent) => event.preventDefault();

export function EditorToolbar({ editor }: { editor: Editor }) {
  // The editor doesn't re-render React on each keystroke; subscribe to what we show.
  const state = useEditorState({
    editor,
    selector: ({ editor }) => ({
      heading: HEADING_LEVELS.find((level) => editor.isActive("heading", { level })) ?? 0,
      bold: editor.isActive("bold"),
      italic: editor.isActive("italic"),
      underline: editor.isActive("underline"),
      bulletList: editor.isActive("bulletList"),
      orderedList: editor.isActive("orderedList"),
      canUndo: editor.can().undo(),
      canRedo: editor.can().redo(),
    }),
  });

  const chain = () => editor.chain().focus();

  function setBlock(level: number) {
    if (level === 0) chain().setParagraph().run();
    else chain().setHeading({ level: level as (typeof HEADING_LEVELS)[number] }).run();
  }

  return (
    <div
      role="toolbar"
      aria-label="Formatting"
      className="flex flex-wrap items-center justify-center gap-0.5 border-t px-2 py-1"
    >
      <ActionButton label="Undo" disabled={!state.canUndo} onClick={() => chain().undo().run()}>
        <Undo2 />
      </ActionButton>
      <ActionButton label="Redo" disabled={!state.canRedo} onClick={() => chain().redo().run()}>
        <Redo2 />
      </ActionButton>
      <Divider />
      <Select value={String(state.heading)} onValueChange={(value) => setBlock(Number(value))}>
        <SelectTrigger
          size="sm"
          aria-label="Text style"
          className="w-30 border-transparent dark:bg-transparent"
          onMouseDown={keepEditorFocus}
        >
          <SelectValue />
        </SelectTrigger>
        <SelectContent
          position="popper"
          // Radix would hand focus back to the trigger; the cursor belongs in the text.
          onCloseAutoFocus={(event) => {
            event.preventDefault();
            editor.commands.focus();
          }}
        >
          <SelectItem value="0">Paragraph</SelectItem>
          {HEADING_LEVELS.map((level) => (
            <SelectItem key={level} value={String(level)}>
              Heading {level}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      <Divider />
      <FormatToggle label="Bold" pressed={state.bold} onClick={() => chain().toggleBold().run()}>
        <Bold />
      </FormatToggle>
      <FormatToggle label="Italic" pressed={state.italic} onClick={() => chain().toggleItalic().run()}>
        <Italic />
      </FormatToggle>
      <FormatToggle label="Underline" pressed={state.underline} onClick={() => chain().toggleUnderline().run()}>
        <Underline />
      </FormatToggle>
      <Divider />
      <FormatToggle label="Bullet list" pressed={state.bulletList} onClick={() => chain().toggleBulletList().run()}>
        <List />
      </FormatToggle>
      <FormatToggle
        label="Numbered list"
        pressed={state.orderedList}
        onClick={() => chain().toggleOrderedList().run()}
      >
        <ListOrdered />
      </FormatToggle>
    </div>
  );
}

function Divider() {
  return <Separator orientation="vertical" className="mx-1 h-4! self-center!" />;
}

function Hint({ label, children }: { label: string; children: ReactElement }) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>{children}</TooltipTrigger>
      <TooltipContent side="bottom">{label}</TooltipContent>
    </Tooltip>
  );
}

type ControlProps = { label: string; onClick: () => void; children: ReactElement };

function ActionButton({ label, disabled, onClick, children }: ControlProps & { disabled: boolean }) {
  return (
    <Hint label={label}>
      <Button
        variant="ghost"
        size="icon-sm"
        aria-label={label}
        disabled={disabled}
        onMouseDown={keepEditorFocus}
        onClick={onClick}
      >
        {children}
      </Button>
    </Hint>
  );
}

function FormatToggle({ label, pressed, onClick, children }: ControlProps & { pressed: boolean }) {
  return (
    <Hint label={label}>
      <Toggle
        size="sm"
        className="aria-pressed:bg-accent"
        aria-label={label}
        pressed={pressed}
        onPressedChange={onClick}
        onMouseDown={keepEditorFocus}
      >
        {children}
      </Toggle>
    </Hint>
  );
}
