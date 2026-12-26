'use client';

import { useQuery } from '@tanstack/react-query';
import type { ColumnDef } from '@tanstack/react-table';
import { DataTable } from '@/components/shared/data-table';
import { ErrorState } from '@/components/shared/error-state';
import { LoadingSkeleton } from '@/components/shared/loading-skeleton';
import { Badge } from '@/components/ui/badge';
import { apiRequest } from '@/lib/api-client';
import { formatCurrency, formatDate } from '@/lib/utils';
import type { EmployerGroup } from '@/types/api';

const columns: ColumnDef<EmployerGroup, unknown>[] = [
  {
    accessorKey: 'id',
    header: 'Group ID',
    cell: ({ row }) => (
      <span className="font-mono text-xs font-semibold text-slate-900">
        {row.original.id}
      </span>
    ),
  },
  {
    accessorKey: 'name',
    header: 'Employer Name',
  },
  {
    id: 'members',
    header: 'Members',
    cell: ({ row }) => row.original._count?.members ?? 0,
  },
  {
    id: 'policies',
    header: 'Policy Years & Specific Deductible',
    cell: ({ row }) => (
      <div className="flex flex-wrap gap-1.5">
        {row.original.policies.map((p) => (
          <Badge key={p.id} variant="default">
            {formatDate(p.policyStart)} – {formatDate(p.policyEnd)} (
            {formatCurrency(p.specificDeductible)})
          </Badge>
        ))}
      </div>
    ),
  },
];

export function GroupsView() {
  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['groups'],
    queryFn: () => apiRequest<EmployerGroup[]>('/groups'),
  });

  if (isLoading) return <LoadingSkeleton rows={5} />;
  if (isError) {
    return <ErrorState message={error.message} onRetry={() => refetch()} />;
  }

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-semibold text-slate-900">
          Employer Groups
        </h1>
        <p className="text-sm text-slate-500">
          Self-funded employer plans, policy years, and specific stop-loss deductibles.
        </p>
      </div>
      <DataTable
        columns={columns}
        data={data ?? []}
        emptyTitle="No employer groups"
        emptyDescription="No employer groups are visible for your account."
      />
    </div>
  );
}
