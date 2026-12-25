"use client";

import { LogOut } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Spinner } from "@/components/ui/spinner";
import { api, errorMessage } from "@/lib/api-client";
import type { User } from "@/lib/types";
import { UserAvatar } from "./user-avatar";

export function AccountMenu({ user, onError }: { user: User; onError: (message: string) => void }) {
  const [leaving, setLeaving] = useState(false);

  async function switchUser() {
    setLeaving(true);
    try {
      await api.signOut();
      // A full load drops every page cached for the previous user.
      // eslint-disable-next-line @next/next/no-location-assign-relative-destination
      window.location.assign("/login");
    } catch (cause) {
      onError(errorMessage(cause));
      setLeaving(false);
    }
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon" className="rounded-full" aria-label={`Account: ${user.name}`}>
          {leaving ? <Spinner /> : <UserAvatar name={user.name} />}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-56">
        <DropdownMenuLabel>
          <span className="block text-sm text-foreground">{user.name}</span>
          <span className="block font-normal">{user.email}</span>
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuItem onSelect={() => void switchUser()}>
          <LogOut /> Switch user
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
