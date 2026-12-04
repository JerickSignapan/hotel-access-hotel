"use client";

import { useTransition } from "react";
import Link from "next/link";
import { ChevronUp, KeyRound, Loader2, LogOut } from "lucide-react";

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { roleLabels, type SessionUser } from "@/lib/auth/roles";
import { cn } from "@/lib/utils";
import { logoutAction } from "@/server/auth-actions";

export function UserMenu({ user, collapsed }: { user: SessionUser; collapsed: boolean }) {
  const [pending, startTransition] = useTransition();

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          aria-label={`Account menu for ${user.name}`}
          className={cn(
            "mt-2.5 flex w-full items-center gap-2.5 rounded-xl bg-[#14244a] p-2 text-left outline-none hover:bg-[#1a2c55] focus-visible:ring-2 focus-visible:ring-white/30",
            collapsed && "lg:justify-center lg:bg-transparent lg:p-0"
          )}
        >
          <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-[#2a4275] text-[13px] font-bold text-white">
            {user.initials}
          </span>
          <span className={cn("min-w-0 flex-1", collapsed && "lg:hidden")}>
            <span className="block truncate text-[13px] leading-tight font-bold text-white">
              {user.name}
            </span>
            <span className="text-nav-muted block truncate text-[12px] leading-tight">
              {roleLabels[user.role]}
            </span>
          </span>
          <ChevronUp
            className={cn("text-nav-muted mr-1.5 size-4 shrink-0", collapsed && "lg:hidden")}
          />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent side="top" align="start" className="w-55">
        <DropdownMenuLabel className="font-normal">
          <span className="text-ink block truncate text-[13px] font-semibold">{user.name}</span>
          <span className="text-subtle block truncate text-[12px]">{user.email}</span>
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuItem asChild>
          <Link href="/account">
            <KeyRound />
            Account &amp; password
          </Link>
        </DropdownMenuItem>
        <DropdownMenuItem
          disabled={pending}
          onSelect={(e) => {
            e.preventDefault();
            startTransition(() => logoutAction());
          }}
        >
          {pending ? <Loader2 className="animate-spin" /> : <LogOut />}
          Sign out
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
