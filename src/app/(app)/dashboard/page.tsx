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
        
      {/* The following components are temporarily disabled as they rely on the old data structure */}
      {/* We will re-enable them in the next step */}

      { user && <StatsCards userId={user.uid} /> }
      
      <div className="grid gap-8 lg:grid-cols-2">
        { user && <ExpiringItems userId={user.uid} /> }
        { user && <LowStockItems userId={user.uid} /> }
      </div>
    </div>
  );
}
