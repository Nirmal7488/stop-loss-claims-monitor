'use client';

import { LogOut, User } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { useLogout } from '@/hooks/use-auth';
import type { AuthenticatedUser } from '@/types/api';

export function UserMenu({ user }: { user: AuthenticatedUser }) {
  const logout = useLogout();

  return (
    <div className="flex items-center gap-3">
      <div className="hidden items-center gap-2 sm:flex">
        <div className="flex h-8 w-8 items-center justify-center rounded-full bg-slate-100 text-slate-600">
          <User className="h-4 w-4" />
        </div>
        <div className="text-right">
          <p className="text-xs font-medium text-slate-900">{user.fullName}</p>
          <p className="text-[11px] text-slate-500">{user.email}</p>
        </div>
        <Badge variant={user.role === 'ANALYST' ? 'info' : 'default'}>
          {user.role}
        </Badge>
      </div>
      <Button
        variant="outline"
        size="sm"
        onClick={() => logout.mutate()}
        disabled={logout.isPending}
      >
        <LogOut className="h-3.5 w-3.5" />
        <span>Sign out</span>
      </Button>
    </div>
  );
}
