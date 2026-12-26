'use client';

import { useQuery } from '@tanstack/react-query';
import type { ColumnDef } from '@tanstack/react-table';
import { useState } from 'react';
import { DataTable } from '@/components/shared/data-table';
import { ErrorState } from '@/components/shared/error-state';
import { LoadingSkeleton } from '@/components/shared/loading-skeleton';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { apiRequest } from '@/lib/api-client';
import { formatCurrency } from '@/lib/utils';
import type { EmployerGroup, MemberRecord } from '@/types/api';

const columns: ColumnDef<MemberRecord, unknown>[] = [
  {
    accessorKey: 'memberCode',
    header: 'Member ID',
    cell: ({ row }) => (
      <span className="font-mono text-xs font-semibold text-slate-900">
        {row.original.memberCode}
      </span>
    ),
  },
  {
    id: 'fullName',
    header: 'Name',
    cell: ({ row }) =>
      `${row.original.firstName} ${row.original.lastName}`,
  },
  {
    accessorKey: 'group.name',
    header: 'Group',
  },
  {
    accessorKey: 'relationship',
    header: 'Relationship',
  },
  {
    id: 'laser',
    header: 'Deductible Override',
    cell: ({ row }) => {
      const laser = row.original.lasers[0];
      return laser ? (
        <Badge variant="warning">
          Laser: {formatCurrency(laser.specificDeductible)}
        </Badge>
      ) : (
        <span className="text-xs text-slate-400">Group default</span>
      );
    },
  },
];

export function MembersView() {
  const [search, setSearch] = useState('');
  const [groupId, setGroupId] = useState('');

  const groupsQuery = useQuery({
    queryKey: ['groups'],
    queryFn: () => apiRequest<EmployerGroup[]>('/groups'),
  });

  const membersQuery = useQuery({
    queryKey: ['members', groupId, search],
    queryFn: () => {
      const params = new URLSearchParams();
      if (groupId) params.set('groupId', groupId);
      if (search.trim()) params.set('search', search.trim());
      const qs = params.toString();
      return apiRequest<MemberRecord[]>(`/members${qs ? `?${qs}` : ''}`);
    },
  });

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-semibold text-slate-900">Members</h1>
        <p className="text-sm text-slate-500">
          Search enrolled members, filter by group, and inspect laser deductible overrides.
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <Input
          placeholder="Search member ID or name..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="max-w-xs"
        />
        <select
          value={groupId}
          onChange={(e) => setGroupId(e.target.value)}
          className="h-9 rounded-md border border-slate-200 bg-white px-3 text-sm text-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
        >
          <option value="">All accessible groups</option>
          {(groupsQuery.data ?? []).map((g) => (
            <option key={g.id} value={g.id}>
              {g.id} — {g.name}
            </option>
          ))}
        </select>
      </div>

      {membersQuery.isLoading ? (
        <LoadingSkeleton rows={6} />
      ) : membersQuery.isError ? (
        <ErrorState
          message={membersQuery.error.message}
          onRetry={() => membersQuery.refetch()}
        />
      ) : (
        <DataTable
          columns={columns}
          data={membersQuery.data ?? []}
          emptyTitle="No matching members"
          emptyDescription="Try clearing your search or group filter."
        />
      )}
    </div>
  );
}
