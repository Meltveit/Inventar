'use client';

import { Suspense } from 'react';
import { StatsCards } from '@/components/dashboard/stats-cards';
import { ExpiringItems } from '@/components/dashboard/expiring-items';
import { LowStockItems } from '@/components/dashboard/low-stock-items';
import { NotificationGenerator } from '@/components/dashboard/notification-generator';
import { Skeleton } from '@/components/ui/skeleton';
import { useUser } from '@/firebase';
import { redirect } from 'next/navigation';
import { Loader2 } from 'lucide-react';

export default function DashboardPage() {
    const { user, isUserLoading } = useUser();

    if (isUserLoading) {
        return (
            <div className="flex h-full items-center justify-center">
                <Loader2 className="h-8 w-8 animate-spin text-primary" />
            </div>
        );
    }

    if (!user) {
        redirect('/login');
    }

  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
            <h1 className="text-3xl font-bold font-headline">Dashboard</h1>
            <p className="text-muted-foreground">A quick overview of your inventory.</p>
        </div>
        <NotificationGenerator />
      </div>

      <Suspense fallback={<StatsSkeleton />}>
        <StatsCards userId={user.uid} />
      </Suspense>

      <div className="grid gap-8 lg:grid-cols-2">
        <Suspense fallback={<TableSkeleton />}>
            <ExpiringItems userId={user.uid} />
        </Suspense>
        <Suspense fallback={<TableSkeleton />}>
            <LowStockItems userId={user.uid} />
        </Suspense>
      </div>
    </div>
  );
}

function StatsSkeleton() {
    return (
        <div className="grid gap-4 md:grid-cols-4">
            <Skeleton className="h-[108px]" />
            <Skeleton className="h-[108px]" />
            <Skeleton className="h-[108px]" />
            <Skeleton className="h-[108px]" />
        </div>
    )
}

function TableSkeleton() {
    return (
        <div className="rounded-lg border">
            <div className="p-6">
                 <Skeleton className="h-6 w-48" />
            </div>
            <div className="p-6 pt-0">
                <Skeleton className="h-12 w-full" />
                <Skeleton className="h-12 w-full mt-2" />
                <Skeleton className="h-12 w-full mt-2" />
            </div>
        </div>
    )
}
