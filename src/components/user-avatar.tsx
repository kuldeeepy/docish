import { Avatar, AvatarFallback } from "@/components/ui/avatar";

export function UserAvatar({ name }: { name: string }) {
  const initials = name
    .split(" ")
    .map((word) => word[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  return (
    <Avatar aria-hidden>
      <AvatarFallback className="text-xs font-medium text-foreground">{initials}</AvatarFallback>
    </Avatar>
  );
}
