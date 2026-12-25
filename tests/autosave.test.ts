import { getSchema } from "@tiptap/core";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { Autosaver, takeDraft } from "@/components/use-autosave";
import { api, ApiError } from "@/lib/api-client";
import { documentExtensions } from "@/lib/editor-extensions";
import type { DocumentDetail } from "@/lib/types";

const schema = getSchema(documentExtensions);
const doc = (text: string) =>
  schema.node("doc", null, [schema.node("paragraph", null, [schema.text(text)])]);

const update = vi.spyOn(api, "updateDocument");
const reply = (version: number) => ({ document: { version } as DocumentDetail });
const sentText = (call: number) => JSON.stringify(update.mock.calls[call][1].content);

beforeEach(() => {
  vi.useFakeTimers();
  update.mockReset();
});
afterEach(() => vi.useRealTimers());

test("waits for a pause in typing, then saves only the latest text", async () => {
  update.mockResolvedValue(reply(2));
  const saver = new Autosaver("pause", 1);
  saver.edit({ content: doc("a") });
  saver.edit({ content: doc("ab") });
  expect(update).not.toHaveBeenCalled();

  await vi.runAllTimersAsync();
  expect(update).toHaveBeenCalledTimes(1);
  expect(sentText(0)).toContain('"ab"');
  expect(saver.getState().status).toBe("saved");
});

test("text typed during a save is sent next, based on the new version", async () => {
  const first = Promise.withResolvers<ReturnType<typeof reply>>();
  update.mockReturnValueOnce(first.promise);
  update.mockResolvedValueOnce(reply(3));

  const saver = new Autosaver("typing", 1);
  saver.edit({ content: doc("first") });
  const saving = saver.flush();
  saver.edit({ content: doc("second") });
  expect(update).toHaveBeenCalledTimes(1); // never two at once

  first.resolve(reply(2));
  await saving;
  expect(update.mock.calls[1][1].baseVersion).toBe(2);
  expect(sentText(1)).toContain("second");
  expect(saver.getState().status).toBe("saved");
});

test("a failed save keeps the text and can be retried", async () => {
  update.mockRejectedValueOnce(new ApiError("internal", "offline"));
  update.mockResolvedValueOnce(reply(2));

  const saver = new Autosaver("retry", 1);
  saver.edit({ content: doc("keep me") });
  await saver.flush();
  expect(saver.getState().status).toBe("error");
  expect(saver.hasUnsaved()).toBe(true);

  await saver.flush();
  expect(sentText(1)).toContain("keep me");
  expect(saver.hasUnsaved()).toBe(false);
});

test("a conflict stops saving instead of overwriting the other person", async () => {
  update.mockRejectedValue(new ApiError("version_conflict", "changed"));
  const saver = new Autosaver("conflict", 1);
  saver.edit({ content: doc("mine") });
  await saver.flush();
  saver.edit({ content: doc("mine, continued") });
  await vi.runAllTimersAsync();

  expect(update).toHaveBeenCalledTimes(1);
  expect(saver.getState().status).toBe("conflict");
  expect(saver.hasUnsaved()).toBe(true);
});

test("a rename does not adopt a version that includes someone else's edits", async () => {
  update.mockResolvedValue(reply(9));
  const saver = new Autosaver("rename", 1);
  saver.edit({ title: "New name" });
  await saver.flush();
  saver.edit({ content: doc("text") });
  await saver.flush();
  expect(update.mock.calls[1][1].baseVersion).toBe(1);
});

test("leaving with unsaved text keeps a draft, which is sent on return", async () => {
  update.mockRejectedValueOnce(new ApiError("internal", "offline"));
  const saver = new Autosaver("draft", 4);
  saver.start();
  saver.edit({ content: doc("nearly lost") });
  await saver.stop();

  const draft = takeDraft("draft");
  expect(draft?.version).toBe(4);
  expect(takeDraft("draft")).toBeUndefined(); // handed over only once

  update.mockResolvedValueOnce(reply(5));
  // The document moved on to version 7; the draft must still claim version 4.
  const reopened = new Autosaver("draft", 7, draft);
  expect(reopened.getState().status).toBe("saving");
  reopened.start();
  await reopened.flush();
  expect(update.mock.calls[1][1].baseVersion).toBe(4);
  expect(sentText(1)).toContain("nearly lost");
});

test("leaving after everything is saved, or after discarding, keeps no draft", async () => {
  update.mockResolvedValueOnce(reply(2));
  const saver = new Autosaver("clean", 1);
  saver.start();
  saver.edit({ content: doc("saved") });
  await saver.stop();
  expect(takeDraft("clean")).toBeUndefined();

  const discarded = new Autosaver("clean", 2);
  discarded.edit({ content: doc("unwanted") });
  discarded.discard();
  await discarded.stop();
  expect(takeDraft("clean")).toBeUndefined();
});
