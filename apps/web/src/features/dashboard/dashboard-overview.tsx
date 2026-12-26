'use client';

import { useQuery } from '@tanstack/react-query';
import { BellRing, Building2, FileSpreadsheet, Users } from 'lucide-react';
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
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { apiRequest } from '@/lib/api-client';
import type {
  AlertRecord,
  ClaimUploadRecord,
  EmployerGroup,
  SpendSummary,
} from '@/types/api';

export function DashboardOverview() {
  const summaryQuery = useQuery({
    queryKey: ['spend', 'summary'],
    queryFn: () => apiRequest<SpendSummary>('/spend/summary'),
  });

  const groupsQuery = useQuery({
    queryKey: ['groups'],
    queryFn: () => apiRequest<EmployerGroup[]>('/groups'),
  });

  const uploadsQuery = useQuery({
    queryKey: ['claims', 'uploads'],
    queryFn: () => apiRequest<ClaimUploadRecord[]>('/claims/uploads'),
  });

  const alertsQuery = useQuery({
    queryKey: ['alerts', 'open'],
    queryFn: () => apiRequest<AlertRecord[]>('/alerts?status=OPEN'),
  });

  if (summaryQuery.isLoading || groupsQuery.isLoading) {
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
  const groups = groupsQuery.data ?? [];
  const uploads = uploadsQuery.data ?? [];
  const openAlerts = alertsQuery.data ?? [];

  const chartData = groups.map((group) => ({
    name: group.id,
    members: group._count?.members ?? 0,
    alerts: group._count?.alerts ?? 0,
  }));

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold text-slate-900">
          Portfolio Overview
        </h1>
        <p className="text-sm text-slate-500">
          Employer groups, enrolled members, claims activity, and stop-loss deductible alerts.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          title="Employer Groups"
          value={summary?.groupCount ?? 0}
          subtitle="Active in your scope"
          icon={Building2}
        />
        <StatCard
          title="Total Members"
          value={summary?.memberCount ?? 0}
          subtitle="Enrolled lives"
          icon={Users}
        />
        <StatCard
          title="Total Claims"
          value={summary?.claimCount ?? 0}
          subtitle="Ingested claim records"
          icon={FileSpreadsheet}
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
            <CardTitle>Enrolled Members by Group</CardTitle>
            <CardDescription>
              Spend overview chart will populate as monthly TPA claim files are ingested.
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
                  <XAxis dataKey="name" tick={{ fontSize: 12 }} />
                  <YAxis tick={{ fontSize: 12 }} />
                  <Tooltip />
                  <Bar dataKey="members" fill="#2563eb" radius={[4, 4, 0, 0]} />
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
                      </p>
                    </div>
                    <span className="text-xs font-medium text-slate-600">
                      {u.status}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Members Approaching Deductibles (Open Alerts)</CardTitle>
          <CardDescription>
            Newest open threshold alerts across accessible groups.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {openAlerts.length === 0 ? (
            <EmptyState
              title="No open alerts"
              description="Members crossing 50%, 75%, or 100% of their deductible will appear here."
            />
          ) : (
            <ul className="divide-y divide-slate-100 text-sm">
              {openAlerts.slice(0, 5).map((alert) => (
                <li
                  key={alert.id}
                  className="flex items-center justify-between py-2.5"
                >
                  <div>
                    <p className="font-medium text-slate-900">
                      {alert.member.firstName} {alert.member.lastName} (
                      {alert.member.memberCode})
                    </p>
                    <p className="text-xs text-slate-500">
                      {alert.group.name} · {alert.threshold}
                    </p>
                  </div>
                  <span className="text-xs font-semibold text-amber-700">
                    {alert.status}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
