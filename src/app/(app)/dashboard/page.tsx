
'use client';
import { Suspense } from 'react';
import { useUser } from '@/firebase';
import { StatsCards } from '@/components/dashboard/stats-cards';
import { ExpiringItems } from '@/components/dashboard/expiring-items';
import { LowStockItems } from '@/components/dashboard/low-stock-items';
import { NotificationGenerator } from '@/components/dashboard/notification-generator';
import { Skeleton } from '@/components/ui/skeleton';
import { Loader2 } from 'lucide-react';
import Link from 'next/link';
import { Button } from '@/components/ui/button';

export default function DashboardPage() {
    const { user, isUserLoading } = useUser();

    if (isUserLoading) {
        return (
            <div className="flex items-center justify-center h-full">
                <Loader2 className="h-8 w-8 animate-spin text-primary" />
            </div>
        )
    }

    if (!user) {
        return (
            <div className="flex flex-col items-center justify-center h-full text-center">
                <p className="text-lg font-semibold">Welcome to StockPilot</p>
                <p className="text-muted-foreground mb-4">Please log in to manage your inventory.</p>
                <Button asChild>
                    <Link href="/login">Log In</Link>
                </Button>
            </div>
        )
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
