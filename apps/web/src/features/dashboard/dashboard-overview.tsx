'use client';

import { useQuery } from '@tanstack/react-query';
import { BellRing, Building2, DollarSign, Users } from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { EmptyState } from '@/components/shared/empty-state';
import { ErrorState } from '@/components/shared/error-state';
import { LoadingSkeleton } from '@/components/shared/loading-skeleton';
import { StatCard } from '@/components/shared/stat-card';
import { Badge } from '@/components/ui/badge';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { apiRequest } from '@/lib/api-client';
import { formatCurrency } from '@/lib/utils';
import type { ClaimUploadRecord, SpendSummary } from '@/types/api';

export function DashboardOverview() {
  const summaryQuery = useQuery({
    queryKey: ['spend', 'summary'],
    queryFn: () => apiRequest<SpendSummary>('/spend/summary'),
  });

  const uploadsQuery = useQuery({
    queryKey: ['claims', 'uploads'],
    queryFn: () => apiRequest<ClaimUploadRecord[]>('/claims/uploads'),
  });

  if (summaryQuery.isLoading) {
    return <LoadingSkeleton rows={6} />;
  }

  if (summaryQuery.isError) {
    return (
      <ErrorState
        message={summaryQuery.error.message}
        onRetry={() => summaryQuery.refetch()}
      />
    );
  }

  const summary = summaryQuery.data;
  const uploads = uploadsQuery.data ?? [];
  const chartData = summary?.groupSpend ?? [];
  const topMembers = summary?.topMembers ?? [];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold text-slate-900">
          Portfolio Overview
        </h1>
        <p className="text-sm text-slate-500">
          Employer groups, enrolled members, policy-year spend, and stop-loss deductible alerts.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          title="Employer Groups"
          value={summary?.groupCount ?? 0}
          subtitle={`${summary?.memberCount ?? 0} enrolled members`}
          icon={Building2}
        />
        <StatCard
          title="Total Policy Spend"
          value={formatCurrency(summary?.totalSpend ?? '0.00')}
          subtitle={`${summary?.claimCount ?? 0} active claims`}
          icon={DollarSign}
        />
        <StatCard
          title="Total Excess"
          value={formatCurrency(summary?.totalExcess ?? '0.00')}
          subtitle="Above member deductibles"
          icon={Users}
        />
        <StatCard
          title="Open Alerts"
          value={summary?.openAlertCount ?? 0}
          subtitle="50% / 75% / 100% thresholds"
          icon={BellRing}
        />
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Policy-Year Spend by Group</CardTitle>
            <CardDescription>
              Total effective claim spend across accessible employer groups.
            </CardDescription>
          </CardHeader>
          <CardContent className="h-64">
            {chartData.length === 0 ? (
              <EmptyState
                title="No groups available"
                description="No employer groups are assigned to your account."
              />
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="groupId" tick={{ fontSize: 12 }} />
                  <YAxis tick={{ fontSize: 12 }} />
                  <Tooltip
                    formatter={(val) => formatCurrency(Number(val ?? 0))}
                  />
                  <Bar dataKey="spend" fill="#2563eb" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Recent Claim Uploads</CardTitle>
            <CardDescription>
              Latest monthly TPA files processed into the monitor.
            </CardDescription>
          </CardHeader>
          <CardContent>
            {uploads.length === 0 ? (
              <EmptyState
                title="No claim uploads yet"
                description="Claim file ingestion will appear here once an analyst uploads a TPA CSV."
              />
            ) : (
              <ul className="divide-y divide-slate-100 text-sm">
                {uploads.slice(0, 5).map((u) => (
                  <li
                    key={u.id}
                    className="flex items-center justify-between py-2.5"
                  >
                    <div>
                      <p className="font-medium text-slate-900">{u.fileName}</p>
                      <p className="text-xs text-slate-500">
                        {u.group.name} · {u.successfulRows}/{u.totalRows} rows
                        {u.failedRows > 0 ? ` (${u.failedRows} failed)` : ''}
                      </p>
                    </div>
                    <Badge
                      variant={
                        u.status === 'COMPLETED' ? 'success' : 'warning'
                      }
                    >
                      {u.status}
                    </Badge>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Members Ranked by Deductible Utilization</CardTitle>
          <CardDescription>
            Highest % of specific deductible used per member and policy year.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {topMembers.length === 0 ? (
            <EmptyState
              title="No member spend recorded"
              description="Upload a monthly TPA claim file to calculate member spend and excess."
            />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="border-b border-slate-200 text-left text-xs uppercase text-slate-500">
                  <tr>
                    <th className="py-2 pr-4">Member</th>
                    <th className="py-2 pr-4">Group</th>
                    <th className="py-2 pr-4">Spend</th>
                    <th className="py-2 pr-4">Deductible</th>
                    <th className="py-2 pr-4">% Used</th>
                    <th className="py-2">Excess</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {topMembers.slice(0, 10).map((m) => (
                    <tr key={`${m.memberId}-${m.policyId}`}>
                      <td className="py-2.5 pr-4">
                        <p className="font-medium text-slate-900">
                          {m.memberName}
                        </p>
                        <p className="font-mono text-xs text-slate-500">
                          {m.memberCode}
                        </p>
                      </td>
                      <td className="py-2.5 pr-4">{m.groupId}</td>
                      <td className="py-2.5 pr-4 font-medium">
                        {formatCurrency(m.spend)}
                      </td>
                      <td className="py-2.5 pr-4">
                        {formatCurrency(m.deductible)}
                        {m.isLasered ? (
                          <Badge variant="warning" className="ml-1.5">
                            Laser
                          </Badge>
                        ) : null}
                      </td>
                      <td className="py-2.5 pr-4">
                        <Badge
                          variant={
                            m.percentUsed >= 100
                              ? 'danger'
                              : m.percentUsed >= 75
                                ? 'warning'
                                : m.percentUsed >= 50
                                  ? 'info'
                                  : 'default'
                          }
                        >
                          {m.percentUsed.toFixed(1)}%
                        </Badge>
                      </td>
                      <td className="py-2.5 font-medium text-slate-900">
                        {formatCurrency(m.excess)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
