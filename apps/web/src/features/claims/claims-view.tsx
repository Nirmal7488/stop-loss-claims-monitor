'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { ColumnDef } from '@tanstack/react-table';
import { UploadCloud } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { DataTable } from '@/components/shared/data-table';
import { ErrorState } from '@/components/shared/error-state';
import { LoadingSkeleton } from '@/components/shared/loading-skeleton';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { useCurrentUser } from '@/hooks/use-auth';
import { apiRequest, ApiError } from '@/lib/api-client';
import { formatDate } from '@/lib/utils';
import type { ClaimUploadRecord, UploadClaimResult } from '@/types/api';

export function ClaimsView() {
  const { data: user } = useCurrentUser();
  const queryClient = useQueryClient();
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [lastResult, setLastResult] = useState<UploadClaimResult | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [inspectedUploadId, setInspectedUploadId] = useState<string | null>(
    null,
  );

  const uploadsQuery = useQuery({
    queryKey: ['claims', 'uploads'],
    queryFn: () => apiRequest<ClaimUploadRecord[]>('/claims/uploads'),
  });

  const inspectedQuery = useQuery({
    queryKey: ['claims', 'upload', inspectedUploadId],
    queryFn: () =>
      apiRequest<ClaimUploadRecord>(`/claims/uploads/${inspectedUploadId}`),
    enabled: Boolean(inspectedUploadId),
  });

  const uploadMutation = useMutation({
    mutationFn: async (file: File) => {
      const formData = new FormData();
      formData.append('file', file);
      return apiRequest<UploadClaimResult>('/claims/upload', {
        method: 'POST',
        body: formData,
      });
    },
    onSuccess: (result) => {
      setLastResult(result);
      setUploadError(null);
      setSelectedFile(null);
      void queryClient.invalidateQueries({ queryKey: ['claims', 'uploads'] });
      void queryClient.invalidateQueries({ queryKey: ['spend', 'summary'] });
      void queryClient.invalidateQueries({ queryKey: ['alerts'] });
    },
    onError: (err) => {
      setLastResult(null);
      setUploadError(
        err instanceof ApiError ? err.message : 'Upload failed.',
      );
    },
  });

  const handleUpload = (e: FormEvent) => {
    e.preventDefault();
    if (!selectedFile) return;
    setUploadError(null);
    uploadMutation.mutate(selectedFile);
  };

  const columns: ColumnDef<ClaimUploadRecord, unknown>[] = [
    { accessorKey: 'fileName', header: 'File' },
    { accessorKey: 'group.name', header: 'Group' },
    { accessorKey: 'tpaFormat', header: 'TPA Layout' },
    {
      accessorKey: 'status',
      header: 'Status',
      cell: ({ row }) => (
        <Badge
          variant={
            row.original.status === 'COMPLETED'
              ? 'success'
              : row.original.status === 'FAILED'
                ? 'danger'
                : 'warning'
          }
        >
          {row.original.status}
        </Badge>
      ),
    },
    { accessorKey: 'successfulRows', header: 'Succeeded' },
    { accessorKey: 'failedRows', header: 'Failed' },
    {
      accessorKey: 'createdAt',
      header: 'Uploaded',
      cell: ({ row }) => formatDate(row.original.createdAt),
    },
    {
      id: 'inspect',
      header: 'Errors',
      cell: ({ row }) =>
        row.original.failedRows > 0 ? (
          <Button
            variant="outline"
            size="sm"
            onClick={() => setInspectedUploadId(row.original.id)}
          >
            View ({row.original.failedRows})
          </Button>
        ) : (
          <span className="text-xs text-slate-400">None</span>
        ),
    },
  ];

  const inspectedFailures = inspectedQuery.data?.failedClaimRows ?? [];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold text-slate-900">Claim Uploads</h1>
        <p className="text-sm text-slate-500">
          Monthly TPA claim file ingestion history and row-level validation errors.
        </p>
      </div>

      {user?.role === 'ANALYST' ? (
        <Card>
          <CardHeader>
            <CardTitle>Upload Monthly Claim CSV</CardTitle>
            <CardDescription>
              Supports TPA One (GA_*) and TPA Two (GB_*) layouts. Re-uploading an identical file is idempotent.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form
              onSubmit={handleUpload}
              className="flex flex-wrap items-center gap-3"
            >
              <input
                type="file"
                accept=".csv,text/csv"
                onChange={(e) => setSelectedFile(e.target.files?.[0] ?? null)}
                className="text-sm text-slate-600 file:mr-3 file:rounded-md file:border file:border-slate-200 file:bg-slate-50 file:px-3 file:py-1.5 file:text-xs file:font-medium file:text-slate-700"
              />
              <Button
                type="submit"
                disabled={!selectedFile || uploadMutation.isPending}
              >
                <UploadCloud className="h-4 w-4" />
                {uploadMutation.isPending ? 'Processing...' : 'Upload CSV'}
              </Button>
            </form>

            {uploadError ? (
              <p className="mt-3 text-xs text-red-600">{uploadError}</p>
            ) : null}

            {lastResult ? (
              <div className="mt-4 space-y-3 rounded-md border border-slate-200 bg-slate-50 p-4 text-xs">
                <div className="flex flex-wrap items-center gap-3">
                  <span className="font-semibold text-slate-900">
                    {lastResult.fileName}
                  </span>
                  <Badge variant="info">{lastResult.tpaFormat}</Badge>
                  <span className="text-slate-600">
                    {lastResult.successfulRows}/{lastResult.totalRows} rows succeeded
                  </span>
                  <span className="text-slate-600">
                    {lastResult.failedRows} failed
                  </span>
                  <span className="font-medium text-blue-700">
                    {lastResult.alertsRaised} new alert(s) raised
                  </span>
                </div>

                {lastResult.failures.length > 0 ? (
                  <div className="space-y-1 border-t border-slate-200 pt-2">
                    <p className="font-semibold text-red-700">Rejected Rows:</p>
                    <ul className="space-y-1 text-red-700">
                      {lastResult.failures.map((f, idx) => (
                        <li key={idx}>
                          Row {f.rowNumber}: {f.reason}
                        </li>
                      ))}
                    </ul>
                  </div>
                ) : null}
              </div>
            ) : null}
          </CardContent>
        </Card>
      ) : null}

      {inspectedUploadId && inspectedFailures.length > 0 ? (
        <Card>
          <CardHeader>
            <CardTitle>
              Failed Rows — {inspectedQuery.data?.fileName}
            </CardTitle>
            <CardDescription>
              Rows skipped during ingestion with file row numbers and reasons.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <ul className="space-y-1.5 text-xs text-red-700">
              {inspectedFailures.map((f) => (
                <li key={f.id ?? f.rowNumber}>
                  Row {f.rowNumber}: {f.reason}
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      ) : null}

      {uploadsQuery.isLoading ? (
        <LoadingSkeleton rows={5} />
      ) : uploadsQuery.isError ? (
        <ErrorState
          message={uploadsQuery.error.message}
          onRetry={() => uploadsQuery.refetch()}
        />
      ) : (
        <DataTable
          columns={columns}
          data={uploadsQuery.data ?? []}
          emptyTitle="No claim uploads recorded"
          emptyDescription="Uploaded TPA claim batches and failed-row reports will appear here."
        />
      )}
    </div>
  );
}
