'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { ColumnDef } from '@tanstack/react-table';
import { useState } from 'react';
import { DataTable } from '@/components/shared/data-table';
import { ErrorState } from '@/components/shared/error-state';
import { LoadingSkeleton } from '@/components/shared/loading-skeleton';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useCurrentUser } from '@/hooks/use-auth';
import { apiRequest } from '@/lib/api-client';
import { formatCurrency, formatDate } from '@/lib/utils';
import type { AlertRecord, AlertThreshold } from '@/types/api';

function thresholdBadge(threshold: AlertThreshold) {
  switch (threshold) {
    case 'PCT_100':
      return <Badge variant="danger">100% Deductible</Badge>;
    case 'PCT_75':
      return <Badge variant="warning">75% Deductible</Badge>;
    case 'PCT_50':
      return <Badge variant="info">50% Deductible</Badge>;
  }
}

export function AlertsView() {
  const { data: user } = useCurrentUser();
  const queryClient = useQueryClient();
  const [notes, setNotes] = useState<Record<string, string>>({});

  const alertsQuery = useQuery({
    queryKey: ['alerts'],
    queryFn: () => apiRequest<AlertRecord[]>('/alerts'),
  });

  const ackMutation = useMutation({
    mutationFn: ({ id, note }: { id: string; note: string }) =>
      apiRequest<AlertRecord>(`/alerts/${id}/acknowledge`, {
        method: 'PATCH',
        body: JSON.stringify({ note }),
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['alerts'] });
    },
  });

  const columns: ColumnDef<AlertRecord, unknown>[] = [
    {
      id: 'member',
      header: 'Member',
      cell: ({ row }) => (
        <div>
          <p className="font-medium text-slate-900">
            {row.original.member.firstName} {row.original.member.lastName}
          </p>
          <p className="font-mono text-xs text-slate-500">
            {row.original.member.memberCode}
          </p>
        </div>
      ),
    },
    { accessorKey: 'group.name', header: 'Group' },
    {
      accessorKey: 'threshold',
      header: 'Threshold',
      cell: ({ row }) => thresholdBadge(row.original.threshold),
    },
    {
      id: 'spend',
      header: 'Spend / Deductible',
      cell: ({ row }) =>
        `${formatCurrency(row.original.spendAtTrigger)} / ${formatCurrency(row.original.deductibleAtTrigger)}`,
    },
    {
      accessorKey: 'status',
      header: 'Status',
      cell: ({ row }) => (
        <Badge
          variant={row.original.status === 'OPEN' ? 'warning' : 'success'}
        >
          {row.original.status}
        </Badge>
      ),
    },
    {
      accessorKey: 'createdAt',
      header: 'Raised',
      cell: ({ row }) => formatDate(row.original.createdAt),
    },
    ...(user?.role === 'ANALYST'
      ? [
          {
            id: 'actions',
            header: 'Acknowledgement',
            cell: ({ row }: { row: { original: AlertRecord } }) => {
              const alert = row.original;
              if (alert.status === 'ACKNOWLEDGED') {
                return (
                  <span className="text-xs text-slate-500">
                    {alert.acknowledgement?.note ?? 'Acknowledged'}
                  </span>
                );
              }
              return (
                <div className="flex items-center gap-2">
                  <Input
                    placeholder="Add note..."
                    value={notes[alert.id] ?? ''}
                    onChange={(e) =>
                      setNotes((prev) => ({
                        ...prev,
                        [alert.id]: e.target.value,
                      }))
                    }
                    className="h-8 w-40 text-xs"
                  />
                  <Button
                    size="sm"
                    disabled={
                      !notes[alert.id]?.trim() || ackMutation.isPending
                    }
                    onClick={() =>
                      ackMutation.mutate({
                        id: alert.id,
                        note: notes[alert.id].trim(),
                      })
                    }
                  >
                    Acknowledge
                  </Button>
                </div>
              );
            },
          } satisfies ColumnDef<AlertRecord, unknown>,
        ]
      : []),
  ];

  if (alertsQuery.isLoading) return <LoadingSkeleton rows={5} />;
  if (alertsQuery.isError) {
    return (
      <ErrorState
        message={alertsQuery.error.message}
        onRetry={() => alertsQuery.refetch()}
      />
    );
  }

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-semibold text-slate-900">
          Deductible Threshold Alerts
        </h1>
        <p className="text-sm text-slate-500">
          Members reaching 50%, 75%, or 100% of their policy-year deductible.
        </p>
      </div>
      <DataTable
        columns={columns}
        data={alertsQuery.data ?? []}
        emptyTitle="No alerts raised"
        emptyDescription="Alerts will appear here when member spend crosses 50%, 75%, or 100% of deductible."
      />
    </div>
  );
}
