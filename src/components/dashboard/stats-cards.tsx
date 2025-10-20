'use client';

import { useState, useEffect } from 'react';
import { getDashboardStats } from "@/lib/firebase/firestore-client";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Skeleton } from '@/components/ui/skeleton';
import { Package, XCircle, AlertTriangle, Archive } from "lucide-react";
import { cn } from "@/lib/utils";

const initialStats = {
    totalProducts: 0,
    expiredBatches: 0,
    nearExpiryBatches: 0,
    lowStockProducts: 0,
};

const statConfig = [
    {
      key: 'totalProducts' as const,
      title: "Total Products",
      icon: Package,
      color: "text-primary",
    },
    {
      key: 'expiredBatches' as const,
      title: "Expired Batches",
      icon: XCircle,
      color: "text-destructive",
    },
    {
      key: 'nearExpiryBatches' as const,
      title: "Near Expiry (7d)",
      icon: AlertTriangle,
      color: "text-chart-5",
    },
    {
      key: 'lowStockProducts' as const,
      title: "Low Stock (<5)",
      icon: Archive,
      color: "text-chart-4",
    },
];

export function StatsCards({ userId }: { userId: string }) {
  const [stats, setStats] = useState(initialStats);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    if (userId) {
      setIsLoading(true);
      getDashboardStats(userId)
        .then(setStats)
        .catch(console.error)
        .finally(() => setIsLoading(false));
    }
  }, [userId]);

  if (isLoading) {
    return (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
            {statConfig.map((stat) => (
                 <Skeleton key={stat.key} className="h-[108px]" />
            ))}
        </div>
    );
  }

  return (
    <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
      {statConfig.map((statInfo) => (
        <Card key={statInfo.key}>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">{statInfo.title}</CardTitle>
            <statInfo.icon className={cn("h-4 w-4 text-muted-foreground", statInfo.color)} />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats[statInfo.key]}</div>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}
