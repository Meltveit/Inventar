
import jsPDF from 'jspdf';
import 'jspdf-autotable';
import { format } from 'date-fns';
import type { GoodsReceipt, GoodsReceiptHistory, GoodsReceiptItemSnapshot } from './types';

// Extend the jsPDF type to include autoTable
interface jsPDFWithAutoTable extends jsPDF {
  autoTable: (options: any) => jsPDF;
}

const ensureDate = (date: any): Date => {
  if (date instanceof Date) {
    return date;
  }
  // If it has a toDate method (like a Firestore Timestamp), use it
  if (date && typeof date.toDate === 'function') {
    return date.toDate();
  }
  // Fallback for unexpected types, though this shouldn't happen with proper typing
  return new Date();
};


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
      format(ensureDate(receipt.receivedDate), 'dd.MM.yyyy'),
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

export const exportSingleGoodsReceiptToPDF = (receipt: GoodsReceipt) => {
  const doc = new jsPDF() as jsPDFWithAutoTable;
  const receivedDate = ensureDate(receipt.receivedDate);

  // Header
  doc.setFontSize(18);
  doc.text(`Varemottak #${receipt.id.substring(0, 7)}`, 14, 22);

  // Meta info
  doc.setFontSize(11);
  doc.setTextColor(100);
  doc.text(`Mottaksdato: ${format(receivedDate, 'dd.MM.yyyy')}`, 14, 30);
  if (receipt.supplierName) {
    doc.text(`Leverandør: ${receipt.supplierName}`, 14, 36);
  }
  doc.text(`Rapport generert: ${format(new Date(), 'dd.MM.yyyy HH:mm')}`, 14, 42);


  // Items table
  const tableColumn = ["Produktnavn", "Kategori", "Kvantitet", "Utløpsdato"];
  const tableRows: (string | number)[][] = [];

  receipt.items.forEach((item: GoodsReceiptItemSnapshot) => {
    const itemData = [
      item.productName,
      item.category,
      item.quantity,
      format(ensureDate(item.expirationDate), 'dd.MM.yyyy'),
    ];
    tableRows.push(itemData);
  });

  doc.autoTable({
    startY: 50,
    head: [tableColumn],
    body: tableRows,
    theme: 'striped',
    headStyles: { fillColor: [38, 43, 60] }
  });
  
  // Footer with summary
  const finalY = (doc as any).lastAutoTable.finalY;
  doc.setFontSize(12);
  doc.text(`Totalt antall produkter: ${receipt.totalItems}`, 14, finalY + 10);
  doc.text(`Total kvantitet mottatt: ${receipt.totalQuantity}`, 14, finalY + 17);


  const date = format(new Date(), 'yyyy-MM-dd');
  doc.save(`varemottak_${receipt.id.substring(0,7)}_${date}.pdf`);
}
