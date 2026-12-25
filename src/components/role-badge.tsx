import { Eye, Pencil } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import type { AccessRole } from "@/lib/types";

// Shared with the login page, so each icon means the same thing everywhere.
// Owner is the default case and has no icon.
export const ROLE_ICONS = { owner: null, editor: Pencil, viewer: Eye };

const LABELS: Record<AccessRole, string> = { owner: "Owner", editor: "Editor", viewer: "Viewer" };

export function RoleBadge({ role }: { role: AccessRole }) {
  const Icon = ROLE_ICONS[role];
  return (
    <Badge variant="outline">
      {Icon && <Icon aria-hidden />}
      {LABELS[role]}
    </Badge>
  );
}
