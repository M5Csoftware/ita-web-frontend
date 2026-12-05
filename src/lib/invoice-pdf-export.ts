/**
 * High-fidelity pure vector PDF export and printing utility for IATA Tax Invoice.
 * Generates an A4 Portrait (210mm x 297mm) GST Tax Invoice matching standard
 * Inventory Management Tax Invoice layout, adapted for IATA Air Freight billing.
 */

export interface TaxInvoiceChargeLine {
  id: string;
  description: string;
  sacCode?: string;
  amount: number;
}

export interface TaxInvoicePdfData {
  // Seller / Issuing Agent
  companyName: string;
  companyAddress: string;
  companyCityCountry: string;
  companyPhone: string;
  companyEmail: string;
  companyGstin: string;
  companyPan: string;
  iataCode: string;

  // Invoice Meta
  invoiceNumber: string;
  invoiceDate: string;
  dueDate: string;
  mawbNumber: string;
  sacCode: string;
  placeOfSupply: string;

  // Bill To
  customerName: string;
  customerAddress: string;
  customerGstin: string;
  customerPhone: string;

  // Shipment Summary
  origin: string;
  destination: string;
  flightNumber: string;
  flightDate: string;
  pieces: number;
  grossWeightKg: number;
  chargeableWeightKg: number;

  // Charges & Tax
  chargeLines: TaxInvoiceChargeLine[];
  discountAmount: number;
  gstType: "CGST_SGST" | "IGST" | "ZERO_RATED" | "UNREGISTERED";
  gstRate: number;
  subtotal: number;
  taxableValue: number;
  cgstAmount: number;
  sgstAmount: number;
  igstAmount: number;
  gstAmount: number;
  totalAmount: number;

  // Footer
  bankDetails: string;
  terms: string;
  remarks: string;
  authorizedSignatory: string;
}

export function formatInr(amount: number): string {
  const num = Number.isFinite(amount) ? amount : 0;
  return `Rs. ${num.toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export function invoiceAmountInWords(amount: number): string {
  const oneToNineteen = [
    "",
    "One",
    "Two",
    "Three",
    "Four",
    "Five",
    "Six",
    "Seven",
    "Eight",
    "Nine",
    "Ten",
    "Eleven",
    "Twelve",
    "Thirteen",
    "Fourteen",
    "Fifteen",
    "Sixteen",
    "Seventeen",
    "Eighteen",
    "Nineteen",
  ];
  const tens = [
    "",
    "",
    "Twenty",
    "Thirty",
    "Forty",
    "Fifty",
    "Sixty",
    "Seventy",
    "Eighty",
    "Ninety",
  ];

  const twoDigits = (n: number): string => {
    if (n === 0) return "";
    if (n < 20) return oneToNineteen[n];
    return `${tens[Math.floor(n / 10)]}${n % 10 ? " " + oneToNineteen[n % 10] : ""}`;
  };

  const threeDigits = (n: number): string => {
    if (n === 0) return "";
    if (n < 100) return twoDigits(n);
    return `${oneToNineteen[Math.floor(n / 100)]} Hundred${n % 100 ? " " + twoDigits(n % 100) : ""}`;
  };

  const whole = Math.floor(Math.max(0, amount));
  const paise = Math.round((Math.max(0, amount) - whole) * 100);
  if (whole === 0 && paise === 0) return "Rupees Zero Only";

  const crore = Math.floor(whole / 10000000);
  const lakh = Math.floor((whole % 10000000) / 100000);
  const thousand = Math.floor((whole % 100000) / 1000);
  const rest = whole % 1000;

  const parts: string[] = [];
  if (crore) parts.push(`${twoDigits(crore)} Crore`);
  if (lakh) parts.push(`${twoDigits(lakh)} Lakh`);
  if (thousand) parts.push(`${twoDigits(thousand)} Thousand`);
  if (rest) parts.push(threeDigits(rest));

  const rupeesText = parts.length ? `Rupees ${parts.join(" ")}` : "Rupees Zero";
  const paiseText = paise > 0 ? ` and ${twoDigits(paise)} Paise` : "";
  return `${rupeesText}${paiseText} Only`;
}

export async function createTaxInvoiceJsPdf(data: TaxInvoicePdfData) {
  const { jsPDF } = await import("jspdf");
  const doc = new jsPDF({
    orientation: "portrait",
    unit: "mm",
    format: "a4",
  });

  const pageW = 210;
  const pageH = 297;
  const margin = 12;
  const contentW = pageW - margin * 2;
  let y = margin;

  const navy: [number, number, number] = [30, 58, 138];
  const slate900: [number, number, number] = [15, 23, 42];
  const slate600: [number, number, number] = [71, 85, 105];
  const borderGray: [number, number, number] = [203, 213, 225];
  const lightBg: [number, number, number] = [248, 250, 252];

  // Outer frame
  doc.setDrawColor(...borderGray);
  doc.setLineWidth(0.35);
  doc.rect(margin, margin, contentW, pageH - margin * 2);

  // Top Header Banner
  doc.setFillColor(...navy);
  doc.rect(margin, y, contentW, 11, "F");
  doc.setTextColor(255, 255, 255);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(13);
  doc.text("TAX INVOICE", margin + 4, y + 7.5);
  doc.setFontSize(8.5);
  doc.setFont("helvetica", "normal");
  doc.text("ORIGINAL FOR RECIPIENT", pageW - margin - 4, y + 7.2, {
    align: "right",
  });
  y += 11;

  // Seller + Invoice Meta two-column box
  const halfW = contentW / 2;
  const headerBoxH = 38;
  doc.setDrawColor(...borderGray);
  doc.rect(margin, y, halfW, headerBoxH);
  doc.rect(margin + halfW, y, halfW, headerBoxH);

  // Left: Seller
  let sy = y + 5.5;
  doc.setTextColor(...slate900);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(10.5);
  doc.text(data.companyName || "Issuing Agent", margin + 3.5, sy);
  sy += 4.5;

  doc.setFont("helvetica", "normal");
  doc.setFontSize(8);
  doc.setTextColor(...slate600);
  const sellerLines = doc.splitTextToSize(
    [data.companyAddress, data.companyCityCountry].filter(Boolean).join(", "),
    halfW - 7,
  );
  doc.text(sellerLines.slice(0, 2), margin + 3.5, sy);
  sy += Math.min(sellerLines.length, 2) * 3.8 + 1;

  if (data.companyGstin) {
    doc.text(`GSTIN: ${data.companyGstin}`, margin + 3.5, sy);
    sy += 3.8;
  }
  if (data.companyPan || data.iataCode) {
    doc.text(
      [
        data.companyPan ? `PAN: ${data.companyPan}` : "",
        data.iataCode ? `IATA: ${data.iataCode}` : "",
      ]
        .filter(Boolean)
        .join("  |  "),
      margin + 3.5,
      sy,
    );
    sy += 3.8;
  }
  if (data.companyPhone || data.companyEmail) {
    doc.text(
      [data.companyPhone, data.companyEmail].filter(Boolean).join(" | "),
      margin + 3.5,
      sy,
    );
  }

  // Right: Invoice Meta
  let my = y + 5.5;
  const metaRows: [string, string][] = [
    ["Invoice No:", data.invoiceNumber || "DRAFT"],
    ["Invoice Date:", data.invoiceDate || "-"],
    ["Due Date:", data.dueDate || "-"],
    ["MAWB No:", data.mawbNumber || "-"],
    ["SAC Code:", data.sacCode || "996531"],
    ["Place of Supply:", data.placeOfSupply || "-"],
  ];
  for (const [label, val] of metaRows) {
    doc.setFont("helvetica", "bold");
    doc.setFontSize(8);
    doc.setTextColor(...slate600);
    doc.text(label, margin + halfW + 3.5, my);
    doc.setFont("helvetica", "bold");
    doc.setTextColor(...slate900);
    doc.text(String(val), pageW - margin - 3.5, my, { align: "right" });
    my += 5.3;
  }

  y += headerBoxH;

  // Bill To + Shipment Details
  const billBoxH = 30;
  doc.setDrawColor(...borderGray);
  doc.rect(margin, y, halfW, billBoxH);
  doc.rect(margin + halfW, y, halfW, billBoxH);

  // Bill To
  let by = y + 5;
  doc.setFillColor(...lightBg);
  doc.rect(margin + 0.2, y + 0.2, halfW - 0.4, 5.5, "F");
  doc.setFont("helvetica", "bold");
  doc.setFontSize(7.5);
  doc.setTextColor(...navy);
  doc.text("BILL TO (RECIPIENT)", margin + 3.5, y + 4);
  by = y + 9.5;

  doc.setFont("helvetica", "bold");
  doc.setFontSize(9.5);
  doc.setTextColor(...slate900);
  doc.text(data.customerName || "Customer", margin + 3.5, by);
  by += 4.2;

  doc.setFont("helvetica", "normal");
  doc.setFontSize(8);
  doc.setTextColor(...slate600);
  const custAddr = doc.splitTextToSize(
    data.customerAddress || "Address not on record",
    halfW - 7,
  );
  doc.text(custAddr.slice(0, 2), margin + 3.5, by);
  by += Math.min(custAddr.length, 2) * 3.8 + 1;
  doc.text(
    `GSTIN: ${data.customerGstin || "Unregistered"}${data.customerPhone ? `  |  Ph: ${data.customerPhone}` : ""}`,
    margin + 3.5,
    by,
  );

  // Shipment Summary
  doc.setFillColor(...lightBg);
  doc.rect(margin + halfW + 0.2, y + 0.2, halfW - 0.4, 5.5, "F");
  doc.setFont("helvetica", "bold");
  doc.setFontSize(7.5);
  doc.setTextColor(...navy);
  doc.text("SHIPMENT DETAILS", margin + halfW + 3.5, y + 4);

  let shy = y + 9.5;
  const shipRows: [string, string][] = [
    [
      "Route:",
      `${data.origin || "-"} -> ${data.destination || "-"}`,
    ],
    [
      "Flight / Date:",
      `${data.flightNumber || "-"} ${data.flightDate ? `(${data.flightDate})` : ""}`.trim(),
    ],
    [
      "Pieces / Gross Wt:",
      `${data.pieces || 0} pcs / ${(data.grossWeightKg || 0).toFixed(2)} kg`,
    ],
    [
      "Chargeable Wt:",
      `${(data.chargeableWeightKg || 0).toFixed(2)} kg`,
    ],
  ];
  for (const [label, val] of shipRows) {
    doc.setFont("helvetica", "bold");
    doc.setFontSize(8);
    doc.setTextColor(...slate600);
    doc.text(label, margin + halfW + 3.5, shy);
    doc.setFont("helvetica", "normal");
    doc.setTextColor(...slate900);
    doc.text(val, pageW - margin - 3.5, shy, { align: "right" });
    shy += 4.8;
  }

  y += billBoxH;

  // Line Items Table Header
  const colSno = 12;
  const colSac = 24;
  const colAmt = 36;
  const colDesc = contentW - colSno - colSac - colAmt;

  doc.setFillColor(...navy);
  doc.rect(margin, y, contentW, 7.5, "F");
  doc.setTextColor(255, 255, 255);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(8);
  doc.text("#", margin + 4, y + 5);
  doc.text("DESCRIPTION OF SERVICES", margin + colSno + 2, y + 5);
  doc.text("SAC", margin + colSno + colDesc + colSac / 2, y + 5, {
    align: "center",
  });
  doc.text("AMOUNT (INR)", pageW - margin - 3.5, y + 5, { align: "right" });
  y += 7.5;

  // Line Items Rows
  const rowH = 7;
  const lines = data.chargeLines.length > 0 ? data.chargeLines : [];
  lines.forEach((line, idx) => {
    if (idx % 2 === 1) {
      doc.setFillColor(...lightBg);
      doc.rect(margin, y, contentW, rowH, "F");
    }
    doc.setDrawColor(...borderGray);
    doc.line(margin, y + rowH, pageW - margin, y + rowH);

    doc.setTextColor(...slate900);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8.5);
    doc.text(String(idx + 1), margin + 4, y + 4.8);
    doc.text(
      doc.splitTextToSize(line.description || "-", colDesc - 4)[0] || "-",
      margin + colSno + 2,
      y + 4.8,
    );
    doc.text(
      line.sacCode || data.sacCode || "996531",
      margin + colSno + colDesc + colSac / 2,
      y + 4.8,
      { align: "center" },
    );
    doc.setFont("helvetica", "bold");
    doc.text(formatInr(line.amount), pageW - margin - 3.5, y + 4.8, {
      align: "right",
    });
    y += rowH;
  });

  // Tax & Totals Summary
  const summaryRows: { label: string; value: string; bold?: boolean; highlight?: boolean }[] = [
    { label: "Subtotal", value: formatInr(data.subtotal) },
  ];
  if (data.discountAmount > 0) {
    summaryRows.push({
      label: "Discount",
      value: `- ${formatInr(data.discountAmount)}`,
    });
  }
  summaryRows.push({
    label: "Taxable Value",
    value: formatInr(data.taxableValue),
    bold: true,
  });

  if (data.gstType === "CGST_SGST") {
    const halfRate = (data.gstRate || 0) / 2;
    summaryRows.push({
      label: `CGST (${halfRate}%)`,
      value: formatInr(data.cgstAmount),
    });
    summaryRows.push({
      label: `SGST (${halfRate}%)`,
      value: formatInr(data.sgstAmount),
    });
  } else if (data.gstType === "IGST") {
    summaryRows.push({
      label: `IGST (${data.gstRate || 0}%)`,
      value: formatInr(data.igstAmount || data.gstAmount),
    });
  } else {
    summaryRows.push({
      label: `GST (${data.gstType})`,
      value: formatInr(data.gstAmount),
    });
  }

  summaryRows.push({
    label: "GRAND TOTAL",
    value: formatInr(data.totalAmount),
    bold: true,
    highlight: true,
  });

  const sumLeftW = contentW - 76;
  const sumRightW = 76;
  const sumRowH = 6.5;
  const totalSumH = summaryRows.length * sumRowH;

  // Left side: Amount in Words
  doc.setDrawColor(...borderGray);
  doc.rect(margin, y, sumLeftW, totalSumH);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(7.5);
  doc.setTextColor(...slate600);
  doc.text("AMOUNT IN WORDS:", margin + 3.5, y + 5.5);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(8.5);
  doc.setTextColor(...slate900);
  const wordsLines = doc.splitTextToSize(
    invoiceAmountInWords(data.totalAmount),
    sumLeftW - 7,
  );
  doc.text(wordsLines, margin + 3.5, y + 11);

  // Right side: Totals
  let sy2 = y;
  for (const row of summaryRows) {
    if (row.highlight) {
      doc.setFillColor(...navy);
      doc.rect(margin + sumLeftW, sy2, sumRightW, sumRowH, "F");
      doc.setTextColor(255, 255, 255);
      doc.setFont("helvetica", "bold");
      doc.setFontSize(9);
    } else {
      doc.setDrawColor(...borderGray);
      doc.rect(margin + sumLeftW, sy2, sumRightW, sumRowH);
      doc.setTextColor(...slate900);
      doc.setFont("helvetica", row.bold ? "bold" : "normal");
      doc.setFontSize(8.5);
    }
    doc.text(row.label, margin + sumLeftW + 3, sy2 + 4.5);
    doc.text(row.value, pageW - margin - 3.5, sy2 + 4.5, { align: "right" });
    sy2 += sumRowH;
  }

  y += totalSumH;

  // Footer: Bank Details + Terms + Signatory
  const footerTop = Math.max(y + 4, pageH - margin - 46);
  const footerH = pageH - margin - footerTop;
  doc.setDrawColor(...borderGray);
  doc.rect(margin, footerTop, sumLeftW, footerH);
  doc.rect(margin + sumLeftW, footerTop, sumRightW, footerH);

  let fy = footerTop + 5;
  doc.setFont("helvetica", "bold");
  doc.setFontSize(7.5);
  doc.setTextColor(...navy);
  doc.text("BANK DETAILS & TERMS", margin + 3.5, fy);
  fy += 4.2;

  doc.setFont("helvetica", "normal");
  doc.setFontSize(7.5);
  doc.setTextColor(...slate600);
  if (data.bankDetails) {
    const bankLines = doc.splitTextToSize(
      `Bank: ${data.bankDetails}`,
      sumLeftW - 7,
    );
    doc.text(bankLines.slice(0, 2), margin + 3.5, fy);
    fy += Math.min(bankLines.length, 2) * 3.5 + 1;
  }
  if (data.terms) {
    const termLines = doc.splitTextToSize(
      `Terms: ${data.terms}`,
      sumLeftW - 7,
    );
    doc.text(termLines.slice(0, 3), margin + 3.5, fy);
    fy += Math.min(termLines.length, 3) * 3.5 + 1;
  }
  if (data.remarks) {
    const remLines = doc.splitTextToSize(
      `Remarks: ${data.remarks}`,
      sumLeftW - 7,
    );
    doc.text(remLines.slice(0, 2), margin + 3.5, fy);
  }

  // Right: Authorized Signatory
  doc.setFont("helvetica", "bold");
  doc.setFontSize(8);
  doc.setTextColor(...slate900);
  doc.text(
    `For ${data.companyName || "Issuing Agent"}`,
    margin + sumLeftW + sumRightW / 2,
    footerTop + 6,
    { align: "center" },
  );
  doc.setFont("helvetica", "normal");
  doc.setFontSize(7.5);
  doc.setTextColor(...slate600);
  doc.text(
    data.authorizedSignatory || "Authorized Signatory",
    margin + sumLeftW + sumRightW / 2,
    pageH - margin - 5,
    { align: "center" },
  );

  return doc;
}

export async function downloadTaxInvoicePdf(data: TaxInvoicePdfData) {
  const doc = await createTaxInvoiceJsPdf(data);
  const safeName = (data.invoiceNumber || "TAX-INVOICE").replace(
    /[^a-zA-Z0-9_-]/g,
    "_",
  );
  doc.save(`${safeName}.pdf`);
}

export async function printTaxInvoicePdf(data: TaxInvoicePdfData) {
  const doc = await createTaxInvoiceJsPdf(data);
  doc.autoPrint();
  const blobUrl = doc.output("bloburl");
  const win = window.open(blobUrl, "_blank");
  if (!win) {
    // Fallback if popup blocked
    const safeName = (data.invoiceNumber || "TAX-INVOICE").replace(
      /[^a-zA-Z0-9_-]/g,
      "_",
    );
    doc.save(`${safeName}.pdf`);
  }
}
