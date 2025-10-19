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
import type { InventoryItem } from "@/lib/types";

export async function LowStockItems({ userId }: { userId: string }) {
  const allItems: InventoryItem[] = await getInventoryItems(userId);

  const lowStock = allItems
    .filter((item) => item.quantity <= 5)
    .sort((a, b) => a.quantity - b.quantity)
    .slice(0, 5);

  return (
      <div className="rounded-lg border bg-card text-card-foreground shadow-sm">
        <div className="p-6">
            <h3 className="font-semibold tracking-tight">Low Stock Items</h3>
        </div>
        <div className="p-0">
            <Table>
                <TableHeader>
                    <TableRow>
                    <TableHead>Item</TableHead>
                    <TableHead className="text-right">Quantity Left</TableHead>
                    </TableRow>
                </TableHeader>
                <TableBody>
                    {lowStock.length > 0 ? (
                        lowStock.map((item) => {
                            return (
                                <TableRow key={item.id}>
                                    <TableCell className="font-medium">{item.name}</TableCell>
                                    <TableCell className="text-right">
                                    <Badge variant={item.quantity === 0 ? "destructive" : "secondary"}>
                                        {item.quantity}
                                    </Badge>
                                    </TableCell>
                                </TableRow>
                            )
                        })
                    ) : (
                        <TableRow>
                            <TableCell colSpan={2} className="h-24 text-center">
                                No items are low on stock.
                            </TableCell>
                        </TableRow>
                    )}
                </TableBody>
            </Table>
        </div>
      </div>
  );
}
