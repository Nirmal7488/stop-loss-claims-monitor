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
import type { ClaimUploadRecord } from '@/types/api';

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
];

export function ClaimsView() {
  const { data: user } = useCurrentUser();
  const queryClient = useQueryClient();
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [uploadFeedback, setUploadFeedback] = useState<string | null>(null);

  const uploadsQuery = useQuery({
    queryKey: ['claims', 'uploads'],
    queryFn: () => apiRequest<ClaimUploadRecord[]>('/claims/uploads'),
  });

  const uploadMutation = useMutation({
    mutationFn: async (file: File) => {
      const formData = new FormData();
      formData.append('file', file);
      return apiRequest<unknown>('/claims/upload', {
        method: 'POST',
        body: formData,
      });
    },
    onSuccess: () => {
      setUploadFeedback('Upload processed.');
      setSelectedFile(null);
      void queryClient.invalidateQueries({ queryKey: ['claims', 'uploads'] });
    },
    onError: (err) => {
      setUploadFeedback(
        err instanceof ApiError ? err.message : 'Upload failed.',
      );
    },
  });

  const handleUpload = (e: FormEvent) => {
    e.preventDefault();
    if (!selectedFile) return;
    setUploadFeedback(null);
    uploadMutation.mutate(selectedFile);
  };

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
              Supports TPA One (GA_*) and TPA Two (GB_*) layouts.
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
                {uploadMutation.isPending ? 'Uploading...' : 'Upload CSV'}
              </Button>
            </form>
            {uploadFeedback ? (
              <p className="mt-3 text-xs text-slate-600">{uploadFeedback}</p>
            ) : null}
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
