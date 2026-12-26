'use client';

import type { AuthenticatedUser } from '@/types/api';
import { Breadcrumbs } from './breadcrumbs';
import { UserMenu } from './user-menu';

export function Header({ user }: { user: AuthenticatedUser }) {
  return (
    <header className="flex h-16 items-center justify-between border-b border-slate-200 bg-white px-6">
      <Breadcrumbs />
      <UserMenu user={user} />
    </header>
  );
}
