import { getInventoryItems } from "@/lib/firebase/firestore-client";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { format, differenceInDays } from "date-fns";
import type { InventoryItem } from "@/lib/types";

export async function ExpiringItems({ userId }: { userId: string }) {
  const allItems: InventoryItem[] = await getInventoryItems(userId);
  const now = new Date();

  const expiringSoon = allItems
    .filter((item) => (item.expirationDate as Date) >= now)
    .sort((a, b) => (a.expirationDate as Date).getTime() - (b.expirationDate as Date).getTime())
    .slice(0, 5);

  const getBadgeVariant = (daysLeft: number) => {
    if (daysLeft < 7) return "destructive";
    if (daysLeft < 30) return "secondary";
    return "outline";
  };
  
  const getDaysLeftText = (daysLeft: number) => {
    if (daysLeft === 0) return "Expires today";
    if (daysLeft === 1) return "Expires in 1 day";
    return `Expires in ${daysLeft} days`;
  }

  return (
      <div className="rounded-lg border bg-card text-card-foreground shadow-sm">
        <div className="p-6">
            <h3 className="font-semibold tracking-tight">Top Expiring Items</h3>
        </div>
        <div className="p-0">
            <Table>
                <TableHeader>
                    <TableRow>
                    <TableHead>Item</TableHead>
                    <TableHead>Quantity</TableHead>
                    <TableHead className="text-right">Expires</TableHead>
                    </TableRow>
                </TableHeader>
                <TableBody>
                    {expiringSoon.length > 0 ? (
                        expiringSoon.map((item) => {
                            const daysLeft = differenceInDays(item.expirationDate as Date, now);
                            return (
                                <TableRow key={item.id}>
                                    <TableCell className="font-medium">{item.name}</TableCell>
                                    <TableCell>{item.quantity}</TableCell>
                                    <TableCell className="text-right">
                                    <Badge variant={getBadgeVariant(daysLeft)}>
                                        {getDaysLeftText(daysLeft)}
                                    </Badge>
                                    </TableCell>
                                </TableRow>
                            )
                        })
                    ) : (
                        <TableRow>
                            <TableCell colSpan={3} className="h-24 text-center">
                                No items expiring soon.
                            </TableCell>
                        </TableRow>
                    )}
                </TableBody>
            </Table>
        </div>
      </div>
  );
}
