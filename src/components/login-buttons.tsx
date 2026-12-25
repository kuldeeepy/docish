"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { api, errorMessage } from "@/lib/api-client";
import type { DemoUser } from "@/lib/types";
import { ROLE_ICONS } from "./role-badge";
import { UserAvatar } from "./user-avatar";

export function LoginButtons({ users }: { users: DemoUser[] }) {
  const [signingIn, setSigningIn] = useState<string>(); // user id
  const [error, setError] = useState<string>();

  async function signIn(userId: string) {
    setSigningIn(userId);
    setError(undefined);
    try {
      await api.signIn(userId);
      // A full load drops every page cached for the previous user.
      // eslint-disable-next-line @next/next/no-location-assign-relative-destination
      window.location.assign("/");
    } catch (cause) {
      setError(errorMessage(cause));
      setSigningIn(undefined);
    }
  }

  return (
    <div className="flex flex-col gap-2">
      {users.map((user) => (
        <Button
          key={user.id}
          variant="outline"
          className="h-auto justify-start gap-3 p-3 text-left whitespace-normal"
          disabled={!!signingIn}
          onClick={() => void signIn(user.id)}
        >
          <UserAvatar name={user.name} />
          <span className="min-w-0">
            <span className="block">{user.name}</span>
            <span className="block truncate text-xs font-normal text-muted-foreground">{user.email}</span>
            <Access user={user} />
          </span>
          {signingIn === user.id && <Spinner className="ml-auto" />}
        </Button>
      ))}
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}

function Access({ user }: { user: DemoUser }) {
  const counts = [
    { label: "Owns", count: user.owned, Icon: ROLE_ICONS.owner },
    { label: "Can edit", count: user.canEdit, Icon: ROLE_ICONS.editor },
    { label: "Can view", count: user.canView, Icon: ROLE_ICONS.viewer },
  ].filter(({ count }) => count > 0);

  return (
    <span className="mt-1 flex flex-wrap gap-x-3 text-xs font-normal text-muted-foreground">
      {counts.length === 0 && "No documents yet"}
      {counts.map(({ label, count, Icon }) => (
        <span key={label} className="flex items-center gap-1">
          {Icon && <Icon aria-hidden className="size-3" />}
          {label} {count}
        </span>
      ))}
    </span>
  );
}
