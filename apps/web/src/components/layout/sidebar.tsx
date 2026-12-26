'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  BellRing,
  Building2,
  FileSpreadsheet,
  LayoutDashboard,
  ShieldCheck,
  Users,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import type { UserRole } from '@/types/api';

interface NavItem {
  href: string;
  label: string;
  icon: typeof LayoutDashboard;
}

const navItems: NavItem[] = [
  { href: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { href: '/groups', label: 'Employer Groups', icon: Building2 },
  { href: '/members', label: 'Members', icon: Users },
  { href: '/claims', label: 'Claims', icon: FileSpreadsheet },
  { href: '/alerts', label: 'Alerts', icon: BellRing },
];

export function Sidebar({ role }: { role: UserRole }) {
  const pathname = usePathname();

  return (
    <aside className="hidden w-64 shrink-0 border-r border-slate-200 bg-white lg:flex lg:flex-col">
      <div className="flex h-16 items-center gap-2.5 border-b border-slate-200 px-5">
        <div className="flex h-8 w-8 items-center justify-center rounded-md bg-blue-600 text-white">
          <ShieldCheck className="h-4 w-4" />
        </div>
        <div>
          <p className="text-sm font-semibold text-slate-900">Stop-Loss</p>
          <p className="text-[11px] text-slate-500">Claims Monitor</p>
        </div>
      </div>

      <nav className="flex-1 space-y-1 p-3">
        {navItems.map((item) => {
          const active =
            pathname === item.href || pathname.startsWith(`${item.href}/`);
          const Icon = item.icon;
          return (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                'flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium transition-colors',
                active
                  ? 'bg-blue-50 text-blue-700'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900',
              )}
            >
              <Icon className="h-4 w-4" />
              {item.label}
            </Link>
          );
        })}
      </nav>

      <div className="border-t border-slate-200 p-4">
        <p className="text-[11px] font-medium uppercase tracking-wider text-slate-400">
          Access Scope
        </p>
        <p className="mt-1 text-xs text-slate-600">
          {role === 'ANALYST'
            ? 'All Employer Groups (Read/Write)'
            : 'Assigned Brokerage Groups (Read-Only)'}
        </p>
      </div>
    </aside>
  );
}

