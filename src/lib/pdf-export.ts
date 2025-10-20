
import jsPDF from 'jspdf';
import 'jspdf-autotable';
import { format } from 'date-fns';
import type { GoodsReceiptHistory } from './types';

// Extend the jsPDF type to include autoTable
interface jsPDFWithAutoTable extends jsPDF {
  autoTable: (options: any) => jsPDF;
}

export const exportGoodsReceiptsToPDF = (receipts: GoodsReceiptHistory[]) => {
  const doc = new jsPDF() as jsPDFWithAutoTable;

  doc.setFontSize(18);
  doc.text('Varemottak - Historikk', 14, 22);
  doc.setFontSize(11);
  doc.setTextColor(100);
  doc.text(`Rapport generert: ${format(new Date(), 'dd.MM.yyyy HH:mm')}`, 14, 28);

  const tableColumn = ["Dato", "Leverandør", "Antall produkter", "Total kvantitet"];
  const tableRows: (string | number)[][] = [];

  receipts.forEach(receipt => {
    const receiptData = [
      format(receipt.receivedDate, 'dd.MM.yyyy'),
      receipt.supplierName,
      receipt.totalItems,
      receipt.totalQuantity,
    ];
    tableRows.push(receiptData);
  });

  doc.autoTable({
    startY: 35,
    head: [tableColumn],
    body: tableRows,
  });

  const date = format(new Date(), 'yyyy-MM-dd');
  doc.save(`varemottak_historikk_${date}.pdf`);
};
