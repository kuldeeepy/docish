"use client";

import { X } from "lucide-react";
import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Spinner } from "@/components/ui/spinner";
import { api, errorMessage } from "@/lib/api-client";
import type { Share, ShareRole, User } from "@/lib/types";
import { UserAvatar } from "./user-avatar";

type Props = { documentId: string; currentUser: User; users: User[] };

export function ShareDialog({ documentId, currentUser, users }: Props) {
  const [shares, setShares] = useState<Share[]>();
  const [email, setEmail] = useState(""); // of the person picked
  const [role, setRole] = useState<ShareRole>("editor");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();

  const candidates = users.filter(
    (user) => user.id !== currentUser.id && !shares?.some((share) => share.user.id === user.id),
  );

  // Every share endpoint returns the full list, so one helper covers them all.
  async function run(action: () => Promise<{ shares: Share[] }>) {
    setBusy(true);
    setError(undefined);
    try {
      setShares((await action()).shares);
      return true;
    } catch (cause) {
      setError(errorMessage(cause));
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function add(event: FormEvent) {
    event.preventDefault();
    if (await run(() => api.setShare(documentId, email, role))) setEmail("");
  }

  return (
    <Dialog onOpenChange={(open) => open && void run(() => api.listShares(documentId))}>
      <DialogTrigger asChild>
        <Button>Share</Button>
      </DialogTrigger>
      <DialogContent className="max-h-[85dvh] overflow-y-auto sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Share document</DialogTitle>
          <DialogDescription>Editors can change the document. Viewers can only read it.</DialogDescription>
        </DialogHeader>

        {/* A picker, not an email box: only the demo users exist, and no emails are sent. */}
        {shares && candidates.length === 0 ? (
          <p className="text-muted-foreground">Everyone already has access.</p>
        ) : (
          <form onSubmit={add} className="flex flex-wrap gap-2">
            <Select value={email} disabled={busy} onValueChange={setEmail}>
              <SelectTrigger aria-label="Person" className="min-w-0 flex-1 basis-48">
                <SelectValue placeholder="Choose a person" />
              </SelectTrigger>
              <SelectContent position="popper">
                {candidates.map((user) => (
                  <SelectItem key={user.id} value={user.email}>
                    {user.name}
                    <span className="text-muted-foreground">{user.email}</span>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <RoleSelect label="Role" value={role} disabled={busy} onChange={setRole} />
            <Button type="submit" disabled={busy || !email}>
              Add
            </Button>
          </form>
        )}

        {error && (
          <p role="alert" className="text-destructive">
            {error}
          </p>
        )}

        <div>
          <h3 className="mb-1 text-xs font-medium text-muted-foreground">People with access</h3>
          {!shares && busy && <Spinner className="my-2 text-muted-foreground" />}
          {shares?.length === 0 && <p className="py-2 text-muted-foreground">Only you, so far.</p>}
          <ul className="divide-y">
            {shares?.map(({ user, role }) => (
              <li key={user.id} className="flex items-center gap-2 py-2">
                <UserAvatar name={user.name} />
                <div className="mr-auto min-w-0">
                  <p className="truncate">{user.name}</p>
                  <p className="truncate text-xs text-muted-foreground">{user.email}</p>
                </div>
                <RoleSelect
                  label={`Role for ${user.name}`}
                  value={role}
                  disabled={busy}
                  onChange={(next) => void run(() => api.setShare(documentId, user.email, next))}
                />
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label={`Remove ${user.name}`}
                  disabled={busy}
                  onClick={() => void run(() => api.removeShare(documentId, user.id))}
                >
                  <X />
                </Button>
              </li>
            ))}
          </ul>
        </div>
      </DialogContent>
    </Dialog>
  );
}

type RoleSelectProps = {
  label: string;
  value: ShareRole;
  disabled?: boolean;
  onChange: (role: ShareRole) => void;
};

function RoleSelect({ label, value, disabled, onChange }: RoleSelectProps) {
  return (
    <Select value={value} disabled={disabled} onValueChange={(next) => onChange(next as ShareRole)}>
      <SelectTrigger aria-label={label} className="w-24">
        <SelectValue />
      </SelectTrigger>
      <SelectContent position="popper">
        <SelectItem value="editor">Editor</SelectItem>
        <SelectItem value="viewer">Viewer</SelectItem>
      </SelectContent>
    </Select>
  );
}
