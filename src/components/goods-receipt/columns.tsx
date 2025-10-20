
"use client";

import { type ColumnDef } from "@tanstack/react-table";
import { ArrowUpDown } from "lucide-react";
import { format } from 'date-fns';

import { Button } from "@/components/ui/button";
import type { GoodsReceiptHistory } from "@/lib/types";


export const getColumns = (): ColumnDef<GoodsReceiptHistory>[] => [
  {
    accessorKey: "receivedDate",
    header: ({ column }) => (
        <Button
          variant="ghost"
          onClick={() => column.toggleSorting(column.getIsSorted() === "asc")}
        >
          Dato
          <ArrowUpDown className="ml-2 h-4 w-4" />
        </Button>
    ),
    cell: ({ row }) => format(row.getValue("receivedDate"), 'dd.MM.yyyy')
  },
  {
    accessorKey: "supplierName",
    header: "Leverandør",
  },
  {
    accessorKey: "totalItems",
    header: ({ column }) => (
        <Button
          variant="ghost"
          onClick={() => column.toggleSorting(column.getIsSorted() === "asc")}
        >
          Antall produkter
          <ArrowUpDown className="ml-2 h-4 w-4" />
        </Button>
      ),
  },
  {
    accessorKey: "totalQuantity",
    header: ({ column }) => (
        <Button
          variant="ghost"
          onClick={() => column.toggleSorting(column.getIsSorted() === "asc")}
        >
          Total kvantitet
          <ArrowUpDown className="ml-2 h-4 w-4" />
        </Button>
      ),
  },
];

