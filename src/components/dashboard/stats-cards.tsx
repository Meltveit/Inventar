import { getDashboardStats } from "@/lib/firebase/firestore-client";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Package, XCircle, AlertTriangle } from "lucide-react";
import { cn } from "@/lib/utils";

export async function StatsCards({ userId }: { userId: string }) {
  const { totalItems, expiredCount, nearExpiryCount } = await getDashboardStats(userId);

  const stats = [
    {
      title: "Total Items",
      value: totalItems,
      icon: Package,
      color: "text-primary",
    },
    {
      title: "Expired",
      value: expiredCount,
      icon: XCircle,
      color: "text-destructive",
    },
    {
      title: "Near Expiry (7d)",
      value: nearExpiryCount,
      icon: AlertTriangle,
      color: "text-chart-5",
    },
  ];

  return (
    <div className="grid gap-4 md:grid-cols-3">
      {stats.map((stat) => (
        <Card key={stat.title}>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">{stat.title}</CardTitle>
            <stat.icon className={cn("h-4 w-4 text-muted-foreground", stat.color)} />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stat.value}</div>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}
