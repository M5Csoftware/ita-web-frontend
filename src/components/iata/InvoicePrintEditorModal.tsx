"use client";

import React, { useState, useEffect } from "react";
import {
  X,
  Printer,
  Download,
  RotateCcw,
  Split,
  Eye,
  FileEdit,
  Loader2,
  Plus,
  Trash2,
  Building2,
  User,
  Plane,
  ReceiptText,
  FileText,
  Landmark,
} from "lucide-react";
import { TaxInvoiceData, TaxInvoiceItem } from "@/types/tax-invoice";
import { TaxInvoiceSheet } from "./TaxInvoiceSheet";
import { invoiceAmountInWords } from "@/lib/invoice-pdf-export";

interface InvoicePrintEditorModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialData: TaxInvoiceData;
}

const SECTION_CARD =
  "bg-white border border-slate-200 rounded-xl p-4 shadow-2xs space-y-3";
const SECTION_TITLE =
  "text-xs font-bold uppercase tracking-wider text-slate-800 flex items-center gap-2 pb-1.5 border-b border-slate-100";
const FIELD_LABEL = "block text-[11px] font-semibold text-slate-600 mb-1";
const INPUT_BASE =
  "w-full px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#2C5EAD]/25 focus:border-[#2C5EAD] transition-all";

function recalcItem(item: TaxInvoiceItem): TaxInvoiceItem {
  const amount = Number(item.amount) || 0;
  const nonGstExempt = Number(item.nonGstExempt) || 0;
  const taxableValue = Math.max(0, amount - nonGstExempt);
  const cgstPercent = Number(item.cgstPercent) || 0;
  const sgstPercent = Number(item.sgstPercent) || 0;
  const igstPercent = Number(item.igstPercent) || 0;
  const cgstAmount =
    Math.round(((taxableValue * cgstPercent) / 100) * 100) / 100;
  const sgstAmount =
    Math.round(((taxableValue * sgstPercent) / 100) * 100) / 100;
  const igstAmount =
    Math.round(((taxableValue * igstPercent) / 100) * 100) / 100;
  const total =
    Math.round((amount + cgstAmount + sgstAmount + igstAmount) * 100) / 100;
  return {
    ...item,
    taxableValue,
    cgstAmount,
    sgstAmount,
    igstAmount,
    total,
  };
}

function recalcInvoiceData(draft: TaxInvoiceData): TaxInvoiceData {
  const items = draft.items.map((it, idx) => ({
    ...recalcItem(it),
    srNo: idx + 1,
  }));
  const itemsTotal = items.reduce((s, i) => s + (Number(i.total) || 0), 0);
  const netPayable =
    itemsTotal +
    (Number(draft.summary.roundOff) || 0) -
    (Number(draft.summary.advanceReceived) || 0);
  return {
    ...draft,
    items,
    summary: {
      ...draft.summary,
      amountInWords: invoiceAmountInWords(netPayable),
    },
  };
}

async function generateSheetPdfBlob(invoiceNo: string) {
  const originalElement = document.getElementById(
    "tax-invoice-printable-sheet",
  );
  if (!originalElement) throw new Error("Invoice sheet element not found");

  const [{ default: html2canvas }, { jsPDF }] = await Promise.all([
    import("html2canvas-pro"),
    import("jspdf"),
  ]);

  // Clone into an off-screen unscaled container so modal scroll/overflow never clips it
  const container = document.createElement("div");
  container.style.position = "fixed";
  container.style.top = "0";
  container.style.left = "-10000px";
  container.style.width = "210mm";
  container.style.minHeight = "284mm";
  container.style.zIndex = "-9999";
  container.style.backgroundColor = "#ffffff";
  container.style.margin = "0";
  container.style.padding = "0";
  container.style.transform = "none";

  const clonedNode = originalElement.cloneNode(true) as HTMLElement;
  clonedNode.id = "tax-invoice-export-clone";
  clonedNode.style.transform = "none";
  clonedNode.style.width = "210mm";
  clonedNode.style.minHeight = "284mm";
  clonedNode.style.boxSizing = "border-box";
  clonedNode.style.margin = "0";
  clonedNode.style.boxShadow = "none";

  container.appendChild(clonedNode);
  document.body.appendChild(container);

  await Promise.all(
    Array.from(clonedNode.querySelectorAll("img")).map((img) => {
      if (img.complete) return Promise.resolve();
      return new Promise((res) => {
        img.onload = () => res(true);
        img.onerror = () => res(false);
      });
    }),
  );

  await new Promise((resolve) => setTimeout(resolve, 120));

  let canvas: HTMLCanvasElement;
  try {
    canvas = await html2canvas(clonedNode, {
      scale: 2.5,
      useCORS: true,
      allowTaint: true,
      backgroundColor: "#ffffff",
      logging: false,
      width: clonedNode.scrollWidth || 794,
      height: clonedNode.scrollHeight || 1123,
      windowWidth: clonedNode.scrollWidth || 794,
      windowHeight: clonedNode.scrollHeight || 1123,
    });
  } finally {
    if (document.body.contains(container)) {
      document.body.removeChild(container);
    }
  }

  const pdf = new jsPDF({
    orientation: "portrait",
    unit: "mm",
    format: "a4",
    compress: true,
  });

  const pageW = 210;
  const pageH = 284;
  const imgData = canvas.toDataURL("image/jpeg", 0.98);
  const contentHeightMm = (canvas.height * pageW) / canvas.width;

  if (contentHeightMm <= pageH + 3) {
    pdf.addImage(imgData, "JPEG", 0, 0, pageW, pageH, undefined, "FAST");
  } else {
    const scaledW = (canvas.width * pageH) / canvas.height;
    const offsetX = (pageW - scaledW) / 2;
    pdf.addImage(
      imgData,
      "JPEG",
      offsetX,
      0,
      scaledW,
      pageH,
      undefined,
      "FAST",
    );
  }

  return {
    pdf,
    safeName: (invoiceNo || "TAX-INVOICE").replace(/[^a-zA-Z0-9_-]/g, "_"),
  };
}

export function InvoicePrintEditorModal({
  isOpen,
  onClose,
  initialData,
}: InvoicePrintEditorModalProps) {
  const [data, setData] = useState<TaxInvoiceData>(() =>
    recalcInvoiceData(initialData),
  );
  const [viewMode, setViewMode] = useState<"split" | "edit" | "preview">(
    "split",
  );
  const [busyAction, setBusyAction] = useState<"print" | "download" | null>(
    null,
  );

  useEffect(() => {
    if (isOpen) {
      setData(recalcInvoiceData(initialData));
    }
  }, [isOpen, initialData]);

  const updateCompany = (key: keyof TaxInvoiceData["company"], val: string) => {
    setData((prev) => ({
      ...prev,
      company: { ...prev.company, [key]: val },
    }));
  };

  const updateRecipient = (
    key: keyof TaxInvoiceData["recipient"],
    val: string,
  ) => {
    setData((prev) => ({
      ...prev,
      recipient: { ...prev.recipient, [key]: val },
    }));
  };

  const updateInvoice = (key: keyof TaxInvoiceData["invoice"], val: string) => {
    setData((prev) => ({
      ...prev,
      invoice: { ...prev.invoice, [key]: val },
    }));
  };

  const updateLogistics = (
    key: keyof TaxInvoiceData["logistics"],
    val: string,
  ) => {
    setData((prev) => ({
      ...prev,
      logistics: { ...prev.logistics, [key]: val },
    }));
  };

  const updateBank = (key: keyof TaxInvoiceData["bank"], val: string) => {
    setData((prev) => ({
      ...prev,
      bank: { ...prev.bank, [key]: val },
    }));
  };

  const updateItem = (id: string, patch: Partial<TaxInvoiceItem>) => {
    setData((prev) =>
      recalcInvoiceData({
        ...prev,
        items: prev.items.map((it) =>
          it.id === id ? { ...it, ...patch } : it,
        ),
      }),
    );
  };

  const addItem = () => {
    setData((prev) =>
      recalcInvoiceData({
        ...prev,
        items: [
          ...prev.items,
          {
            id: `item-${Date.now()}`,
            srNo: prev.items.length + 1,
            description: "FREIGHT / HANDLING CHARGES",
            sacHsn: "996531",
            rate: 0,
            amount: 0,
            nonGstExempt: 0,
            taxableValue: 0,
            cgstPercent: 0,
            cgstAmount: 0,
            sgstPercent: 0,
            sgstAmount: 0,
            igstPercent: 18,
            igstAmount: 0,
            total: 0,
          },
        ],
      }),
    );
  };

  const removeItem = (id: string) => {
    setData((prev) =>
      recalcInvoiceData({
        ...prev,
        items: prev.items.filter((it) => it.id !== id),
      }),
    );
  };

  const handlePrint = async () => {
    setBusyAction("print");
    try {
      const { pdf, safeName } = await generateSheetPdfBlob(
        data.invoice.invoiceNo,
      );
      pdf.autoPrint();
      const url = pdf.output("bloburl");
      const win = window.open(url, "_blank");
      if (!win) pdf.save(`${safeName}.pdf`);
    } finally {
      setBusyAction(null);
    }
  };

  const handleDownload = async () => {
    setBusyAction("download");
    try {
      const { pdf, safeName } = await generateSheetPdfBlob(
        data.invoice.invoiceNo,
      );
      pdf.save(`${safeName}.pdf`);
    } finally {
      setBusyAction(null);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-slate-900/70 backdrop-blur-xs">
      {/* Top Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-white px-4 py-3 shadow-xs">
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#2C5EAD]/10 text-[#2C5EAD]">
            <ReceiptText className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-sm font-bold text-slate-900">
              Tax Invoice PDF Editor &amp; Preview
            </h2>
            <p className="text-xs text-slate-500">
              Edit any detail below before printing or downloading{" "}
              <span className="font-mono font-semibold text-slate-700">
                {data.invoice.invoiceNo || "DRAFT"}
              </span>
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5">
            <button
              type="button"
              onClick={() => setViewMode("edit")}
              className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-semibold ${
                viewMode === "edit"
                  ? "bg-white text-slate-900 shadow-2xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              <FileEdit className="h-3.5 w-3.5" /> Edit
            </button>
            <button
              type="button"
              onClick={() => setViewMode("split")}
              className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-semibold ${
                viewMode === "split"
                  ? "bg-white text-slate-900 shadow-2xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              <Split className="h-3.5 w-3.5" /> Split
            </button>
            <button
              type="button"
              onClick={() => setViewMode("preview")}
              className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-semibold ${
                viewMode === "preview"
                  ? "bg-white text-slate-900 shadow-2xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              <Eye className="h-3.5 w-3.5" /> Preview
            </button>
          </div>

          <button
            type="button"
            onClick={() => setData(recalcInvoiceData(initialData))}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <RotateCcw className="h-3.5 w-3.5" /> Reset
          </button>

          <button
            type="button"
            disabled={busyAction !== null}
            onClick={handlePrint}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-bold text-slate-800 hover:bg-slate-50 disabled:opacity-50"
          >
            {busyAction === "print" ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Printer className="h-3.5 w-3.5" />
            )}
            Print PDF
          </button>

          <button
            type="button"
            disabled={busyAction !== null}
            onClick={handleDownload}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#2C5EAD] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#234b8a] disabled:opacity-50"
          >
            {busyAction === "download" ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Download className="h-3.5 w-3.5" />
            )}
            Download PDF
          </button>

          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-800"
            aria-label="Close"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
      </div>

      {/* Main Content */}
      <div className="flex min-h-0 flex-1 overflow-hidden">
        {/* Left: Editor */}
        {viewMode !== "preview" && (
          <div
            className={`${
              viewMode === "split" ? "w-full lg:w-[44%]" : "w-full"
            } overflow-y-auto bg-slate-50 p-4 space-y-4 border-r border-slate-200`}
          >
            {/* Invoice Meta */}
            <div className={SECTION_CARD}>
              <div className={SECTION_TITLE}>
                <FileText className="h-3.5 w-3.5 text-[#2C5EAD]" />
                Invoice Metadata
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className={FIELD_LABEL}>Invoice No.</label>
                  <input
                    className={INPUT_BASE}
                    value={data.invoice.invoiceNo}
                    onChange={(e) => updateInvoice("invoiceNo", e.target.value)}
                  />
                </div>
                <div>
                  <label className={FIELD_LABEL}>Invoice Date</label>
                  <input
                    type="date"
                    className={INPUT_BASE}
                    value={data.invoice.invoiceDate}
                    onChange={(e) =>
                      updateInvoice("invoiceDate", e.target.value)
                    }
                  />
                </div>
                <div>
                  <label className={FIELD_LABEL}>Due Date</label>
                  <input
                    type="date"
                    className={INPUT_BASE}
                    value={data.invoice.dueDate}
                    onChange={(e) => updateInvoice("dueDate", e.target.value)}
                  />
                </div>
                <div>
                  <label className={FIELD_LABEL}>Place of Supply</label>
                  <input
                    className={INPUT_BASE}
                    value={data.invoice.placeOfSupply}
                    onChange={(e) =>
                      updateInvoice("placeOfSupply", e.target.value)
                    }
                  />
                </div>
                <div>
                  <label className={FIELD_LABEL}>Shipment No.</label>
                  <input
                    className={INPUT_BASE}
                    value={data.invoice.shipmentNo}
                    onChange={(e) =>
                      updateInvoice("shipmentNo", e.target.value)
                    }
                  />
                </div>
                <div>
                  <label className={FIELD_LABEL}>Shipment Type</label>
                  <input
                    className={INPUT_BASE}
                    value={data.invoice.shipmentType}
                    onChange={(e) =>
                      updateInvoice("shipmentType", e.target.value)
                    }
                  />
                </div>
              </div>
            </div>

            {/* Company */}
            <div className={SECTION_CARD}>
              <div className={SECTION_TITLE}>
                <Building2 className="h-3.5 w-3.5 text-[#2C5EAD]" />
                Company / Issuing Agent
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="col-span-2">
                  <label className={FIELD_LABEL}>Company Name</label>
                  <input
                    className={INPUT_BASE}
                    value={data.company.name}
                    onChange={(e) => updateCompany("name", e.target.value)}
                  />
                </div>
                <div className="col-span-2">
                  <label className={FIELD_LABEL}>Address Line 1</label>
                  <input
                    className={INPUT_BASE}
                    value={data.company.addressLine1}
                    onChange={(e) =>
                      updateCompany("addressLine1", e.target.value)
                    }
                  />
                </div>
                <div className="col-span-2">
                  <label className={FIELD_LABEL}>Address Line 2</label>
                  <input
                    className={INPUT_BASE}
                    value={data.company.addressLine2}
                    onChange={(e) =>
                      updateCompany("addressLine2", e.target.value)
                    }
                  />
                </div>
                <div>
                  <label className={FIELD_LABEL}>GST No.</label>
                  <input
                    className={INPUT_BASE}
                    value={data.company.gstNo}
                    onChange={(e) => updateCompany("gstNo", e.target.value)}
                  />
                </div>
                <div>
                  <label className={FIELD_LABEL}>PAN No.</label>
                  <input
                    className={INPUT_BASE}
                    value={data.company.panNo}
                    onChange={(e) => updateCompany("panNo", e.target.value)}
                  />
                </div>
                <div>
                  <label className={FIELD_LABEL}>Email</label>
                  <input
                    className={INPUT_BASE}
                    value={data.company.email}
                    onChange={(e) => updateCompany("email", e.target.value)}
                  />
                </div>
                <div>
                  <label className={FIELD_LABEL}>Tel</label>
                  <input
                    className={INPUT_BASE}
                    value={data.company.tel}
                    onChange={(e) => updateCompany("tel", e.target.value)}
                  />
                </div>
                <div>
                  <label className={FIELD_LABEL}>CIN No.</label>
                  <input
                    className={INPUT_BASE}
                    value={data.company.cinNo}
                    onChange={(e) => updateCompany("cinNo", e.target.value)}
                  />
                </div>
                <div>
                  <label className={FIELD_LABEL}>Logo URL</label>
                  <input
                    className={INPUT_BASE}
                    value={data.company.logoUrl}
                    onChange={(e) => updateCompany("logoUrl", e.target.value)}
                  />
                </div>
              </div>
            </div>

            {/* Recipient */}
            <div className={SECTION_CARD}>
              <div className={SECTION_TITLE}>
                <User className="h-3.5 w-3.5 text-[#2C5EAD]" />
                Recipient
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="col-span-2">
                  <label className={FIELD_LABEL}>Recipient Name</label>
                  <input
                    className={INPUT_BASE}
                    value={data.recipient.name}
                    onChange={(e) => updateRecipient("name", e.target.value)}
                  />
                </div>
                <div className="col-span-2">
                  <label className={FIELD_LABEL}>Recipient Address</label>
                  <textarea
                    rows={2}
                    className={INPUT_BASE}
                    value={data.recipient.address}
                    onChange={(e) => updateRecipient("address", e.target.value)}
                  />
                </div>
                <div>
                  <label className={FIELD_LABEL}>GST No.</label>
                  <input
                    className={INPUT_BASE}
                    value={data.recipient.gstNo}
                    onChange={(e) => updateRecipient("gstNo", e.target.value)}
                  />
                </div>
                <div>
                  <label className={FIELD_LABEL}>PAN No. / State</label>
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      className={INPUT_BASE}
                      placeholder="PAN"
                      value={data.recipient.panNo}
                      onChange={(e) => updateRecipient("panNo", e.target.value)}
                    />
                    <input
                      className={INPUT_BASE}
                      placeholder="State"
                      value={data.recipient.state}
                      onChange={(e) => updateRecipient("state", e.target.value)}
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* Logistics */}
            <div className={SECTION_CARD}>
              <div className={SECTION_TITLE}>
                <Plane className="h-3.5 w-3.5 text-[#2C5EAD]" />
                Logistics &amp; Shipment Details
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className={FIELD_LABEL}>MAWB No.</label>
                  <input
                    className={INPUT_BASE}
                    value={data.logistics.mawbNo}
                    onChange={(e) => updateLogistics("mawbNo", e.target.value)}
                  />
                </div>
                <div>
                  <label className={FIELD_LABEL}>MAWB Date</label>
                  <input
                    type="date"
                    className={INPUT_BASE}
                    value={data.logistics.mawbDate}
                    onChange={(e) => updateLogistics("mawbDate", e.target.value)}
                  />
                </div>
                <div>
                  <label className={FIELD_LABEL}>HAWB No.</label>
                  <input
                    className={INPUT_BASE}
                    value={data.logistics.hawbNo}
                    onChange={(e) => updateLogistics("hawbNo", e.target.value)}
                  />
                </div>
                <div>
                  <label className={FIELD_LABEL}>HAWB Date</label>
                  <input
                    type="date"
                    className={INPUT_BASE}
                    value={data.logistics.hawbDate}
                    onChange={(e) => updateLogistics("hawbDate", e.target.value)}
                  />
                </div>
                <div>
                  <label className={FIELD_LABEL}>SB No.</label>
                  <input
                    className={INPUT_BASE}
                    value={data.logistics.sbNo}
                    onChange={(e) => updateLogistics("sbNo", e.target.value)}
                  />
                </div>
                <div>
                  <label className={FIELD_LABEL}>SB Date</label>
                  <input
                    type="date"
                    className={INPUT_BASE}
                    value={data.logistics.sbDate}
                    onChange={(e) => updateLogistics("sbDate", e.target.value)}
                  />
                </div>
                <div>
                  <label className={FIELD_LABEL}>BOE No.</label>
                  <input
                    className={INPUT_BASE}
                    value={data.logistics.boeNo}
                    onChange={(e) => updateLogistics("boeNo", e.target.value)}
                  />
                </div>
                <div>
                  <label className={FIELD_LABEL}>BOE Date</label>
                  <input
                    type="date"
                    className={INPUT_BASE}
                    value={data.logistics.boeDate}
                    onChange={(e) => updateLogistics("boeDate", e.target.value)}
                  />
                </div>
                <div>
                  <label className={FIELD_LABEL}>Exporter Inv No.</label>
                  <input
                    className={INPUT_BASE}
                    value={data.logistics.exporterInvNo}
                    onChange={(e) =>
                      updateLogistics("exporterInvNo", e.target.value)
                    }
                  />
                </div>
                <div>
                  <label className={FIELD_LABEL}>Exporter Inv Date</label>
                  <input
                    type="date"
                    className={INPUT_BASE}
                    value={data.logistics.exporterInvDate}
                    onChange={(e) =>
                      updateLogistics("exporterInvDate", e.target.value)
                    }
                  />
                </div>
                <div>
                  <label className={FIELD_LABEL}>Cargo Type</label>
                  <input
                    className={INPUT_BASE}
                    value={data.logistics.cargoType}
                    onChange={(e) =>
                      updateLogistics("cargoType", e.target.value)
                    }
                  />
                </div>
                <div>
                  <label className={FIELD_LABEL}>Volume</label>
                  <input
                    className={INPUT_BASE}
                    value={data.logistics.volume}
                    onChange={(e) => updateLogistics("volume", e.target.value)}
                  />
                </div>
                <div>
                  <label className={FIELD_LABEL}>Packages</label>
                  <input
                    className={INPUT_BASE}
                    value={data.logistics.packages}
                    onChange={(e) =>
                      updateLogistics("packages", e.target.value)
                    }
                  />
                </div>
                <div>
                  <label className={FIELD_LABEL}>Net Weight</label>
                  <input
                    className={INPUT_BASE}
                    value={data.logistics.netWeight}
                    onChange={(e) =>
                      updateLogistics("netWeight", e.target.value)
                    }
                  />
                </div>
                <div>
                  <label className={FIELD_LABEL}>Gross Wt / Unit</label>
                  <div className="grid grid-cols-3 gap-1.5">
                    <input
                      className={`${INPUT_BASE} col-span-2`}
                      placeholder="Gross"
                      value={data.logistics.grossWeight}
                      onChange={(e) =>
                        updateLogistics("grossWeight", e.target.value)
                      }
                    />
                    <input
                      className={INPUT_BASE}
                      placeholder="Unit"
                      value={data.logistics.grossWeightUnit}
                      onChange={(e) =>
                        updateLogistics("grossWeightUnit", e.target.value)
                      }
                    />
                  </div>
                </div>
                <div>
                  <label className={FIELD_LABEL}>Chargeable Wt / Unit</label>
                  <div className="grid grid-cols-3 gap-1.5">
                    <input
                      className={`${INPUT_BASE} col-span-2`}
                      placeholder="Chg"
                      value={data.logistics.chargeableWeight}
                      onChange={(e) =>
                        updateLogistics("chargeableWeight", e.target.value)
                      }
                    />
                    <input
                      className={INPUT_BASE}
                      placeholder="Unit"
                      value={data.logistics.chargeableWeightUnit}
                      onChange={(e) =>
                        updateLogistics("chargeableWeightUnit", e.target.value)
                      }
                    />
                  </div>
                </div>
                <div>
                  <label className={FIELD_LABEL}>Flight No.</label>
                  <input
                    className={INPUT_BASE}
                    value={data.logistics.flightNo}
                    onChange={(e) =>
                      updateLogistics("flightNo", e.target.value)
                    }
                  />
                </div>
                <div>
                  <label className={FIELD_LABEL}>Flight Date</label>
                  <input
                    type="date"
                    className={INPUT_BASE}
                    value={data.logistics.flightDate}
                    onChange={(e) =>
                      updateLogistics("flightDate", e.target.value)
                    }
                  />
                </div>
                <div>
                  <label className={FIELD_LABEL}>Airline</label>
                  <input
                    className={INPUT_BASE}
                    value={data.logistics.airline}
                    onChange={(e) => updateLogistics("airline", e.target.value)}
                  />
                </div>
                <div>
                  <label className={FIELD_LABEL}>Shipper Ref.</label>
                  <input
                    className={INPUT_BASE}
                    value={data.logistics.shipperRef}
                    onChange={(e) =>
                      updateLogistics("shipperRef", e.target.value)
                    }
                  />
                </div>
                <div>
                  <label className={FIELD_LABEL}>Inco Terms</label>
                  <input
                    className={INPUT_BASE}
                    value={data.logistics.incoTerms}
                    onChange={(e) =>
                      updateLogistics("incoTerms", e.target.value)
                    }
                  />
                </div>
                <div>
                  <label className={FIELD_LABEL}>Shipper</label>
                  <input
                    className={INPUT_BASE}
                    value={data.logistics.shipper}
                    onChange={(e) => updateLogistics("shipper", e.target.value)}
                  />
                </div>
                <div>
                  <label className={FIELD_LABEL}>Consignee</label>
                  <input
                    className={INPUT_BASE}
                    value={data.logistics.consignee}
                    onChange={(e) =>
                      updateLogistics("consignee", e.target.value)
                    }
                  />
                </div>
                <div>
                  <label className={FIELD_LABEL}>Place of Receipt</label>
                  <input
                    className={INPUT_BASE}
                    value={data.logistics.placeOfReceipt}
                    onChange={(e) =>
                      updateLogistics("placeOfReceipt", e.target.value)
                    }
                  />
                </div>
                <div>
                  <label className={FIELD_LABEL}>Loading Port</label>
                  <input
                    className={INPUT_BASE}
                    value={data.logistics.loadingPort}
                    onChange={(e) =>
                      updateLogistics("loadingPort", e.target.value)
                    }
                  />
                </div>
                <div>
                  <label className={FIELD_LABEL}>Discharge Port</label>
                  <input
                    className={INPUT_BASE}
                    value={data.logistics.dischargePort}
                    onChange={(e) =>
                      updateLogistics("dischargePort", e.target.value)
                    }
                  />
                </div>
                <div>
                  <label className={FIELD_LABEL}>Place of Delivery</label>
                  <input
                    className={INPUT_BASE}
                    value={data.logistics.placeOfDelivery}
                    onChange={(e) =>
                      updateLogistics("placeOfDelivery", e.target.value)
                    }
                  />
                </div>
                <div>
                  <label className={FIELD_LABEL}>Destination Port</label>
                  <input
                    className={INPUT_BASE}
                    value={data.logistics.destinationPort}
                    onChange={(e) =>
                      updateLogistics("destinationPort", e.target.value)
                    }
                  />
                </div>
              </div>
            </div>

            {/* Items */}
            <div className={SECTION_CARD}>
              <div className="flex items-center justify-between border-b border-slate-100 pb-1.5">
                <div className="text-xs font-bold uppercase tracking-wider text-slate-800 flex items-center gap-2">
                  <ReceiptText className="h-3.5 w-3.5 text-[#2C5EAD]" />
                  Line Items &amp; Taxes
                </div>
                <button
                  type="button"
                  onClick={addItem}
                  className="inline-flex items-center gap-1 rounded-md bg-slate-100 px-2 py-1 text-[11px] font-bold text-slate-700 hover:bg-slate-200"
                >
                  <Plus className="h-3 w-3" /> Add Item
                </button>
              </div>
              <div className="space-y-3">
                {data.items.map((item) => (
                  <div
                    key={item.id}
                    className="rounded-lg border border-slate-200 p-2.5 space-y-2 bg-slate-50/60"
                  >
                    <div className="flex items-center gap-2">
                      <input
                        className={`${INPUT_BASE} flex-1 font-semibold`}
                        placeholder="Description"
                        value={item.description}
                        onChange={(e) =>
                          updateItem(item.id, { description: e.target.value })
                        }
                      />
                      <input
                        className={`${INPUT_BASE} w-24`}
                        placeholder="SAC/HSN"
                        value={item.sacHsn}
                        onChange={(e) =>
                          updateItem(item.id, { sacHsn: e.target.value })
                        }
                      />
                      <button
                        type="button"
                        onClick={() => removeItem(item.id)}
                        className="p-1 text-rose-500 hover:bg-rose-50 rounded"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                    <div className="grid grid-cols-6 gap-2">
                      <div>
                        <label className={FIELD_LABEL}>Rate</label>
                        <input
                          type="number"
                          className={INPUT_BASE}
                          value={item.rate}
                          onChange={(e) =>
                            updateItem(item.id, {
                              rate: Number(e.target.value) || 0,
                            })
                          }
                        />
                      </div>
                      <div>
                        <label className={FIELD_LABEL}>Amount</label>
                        <input
                          type="number"
                          className={INPUT_BASE}
                          value={item.amount}
                          onChange={(e) =>
                            updateItem(item.id, {
                              amount: Number(e.target.value) || 0,
                            })
                          }
                        />
                      </div>
                      <div>
                        <label className={FIELD_LABEL}>Exempt</label>
                        <input
                          type="number"
                          className={INPUT_BASE}
                          value={item.nonGstExempt}
                          onChange={(e) =>
                            updateItem(item.id, {
                              nonGstExempt: Number(e.target.value) || 0,
                            })
                          }
                        />
                      </div>
                      <div>
                        <label className={FIELD_LABEL}>CGST %</label>
                        <input
                          type="number"
                          className={INPUT_BASE}
                          value={item.cgstPercent}
                          onChange={(e) =>
                            updateItem(item.id, {
                              cgstPercent: Number(e.target.value) || 0,
                            })
                          }
                        />
                      </div>
                      <div>
                        <label className={FIELD_LABEL}>SGST %</label>
                        <input
                          type="number"
                          className={INPUT_BASE}
                          value={item.sgstPercent}
                          onChange={(e) =>
                            updateItem(item.id, {
                              sgstPercent: Number(e.target.value) || 0,
                            })
                          }
                        />
                      </div>
                      <div>
                        <label className={FIELD_LABEL}>IGST %</label>
                        <input
                          type="number"
                          className={INPUT_BASE}
                          value={item.igstPercent}
                          onChange={(e) =>
                            updateItem(item.id, {
                              igstPercent: Number(e.target.value) || 0,
                            })
                          }
                        />
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Bank & Summary */}
            <div className={SECTION_CARD}>
              <div className={SECTION_TITLE}>
                <Landmark className="h-3.5 w-3.5 text-[#2C5EAD]" />
                Bank Details &amp; Summary
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className={FIELD_LABEL}>Bank Name</label>
                  <input
                    className={INPUT_BASE}
                    value={data.bank.bankName}
                    onChange={(e) => updateBank("bankName", e.target.value)}
                  />
                </div>
                <div>
                  <label className={FIELD_LABEL}>Branch</label>
                  <input
                    className={INPUT_BASE}
                    value={data.bank.branch}
                    onChange={(e) => updateBank("branch", e.target.value)}
                  />
                </div>
                <div>
                  <label className={FIELD_LABEL}>A/C No.</label>
                  <input
                    className={INPUT_BASE}
                    value={data.bank.accountNo}
                    onChange={(e) => updateBank("accountNo", e.target.value)}
                  />
                </div>
                <div>
                  <label className={FIELD_LABEL}>NEFT / RTGS</label>
                  <input
                    className={INPUT_BASE}
                    value={data.bank.neftRtgs}
                    onChange={(e) => updateBank("neftRtgs", e.target.value)}
                  />
                </div>
                <div>
                  <label className={FIELD_LABEL}>Swift Code</label>
                  <input
                    className={INPUT_BASE}
                    value={data.bank.swiftCode}
                    onChange={(e) => updateBank("swiftCode", e.target.value)}
                  />
                </div>
                <div>
                  <label className={FIELD_LABEL}>IRN</label>
                  <input
                    className={INPUT_BASE}
                    value={data.bank.irn}
                    onChange={(e) => updateBank("irn", e.target.value)}
                  />
                </div>
                <div>
                  <label className={FIELD_LABEL}>Advance Received</label>
                  <input
                    type="number"
                    className={INPUT_BASE}
                    value={data.summary.advanceReceived}
                    onChange={(e) =>
                      setData((prev) =>
                        recalcInvoiceData({
                          ...prev,
                          summary: {
                            ...prev.summary,
                            advanceReceived: Number(e.target.value) || 0,
                          },
                        }),
                      )
                    }
                  />
                </div>
                <div>
                  <label className={FIELD_LABEL}>Round Off</label>
                  <input
                    type="number"
                    step="0.01"
                    className={INPUT_BASE}
                    value={data.summary.roundOff}
                    onChange={(e) =>
                      setData((prev) =>
                        recalcInvoiceData({
                          ...prev,
                          summary: {
                            ...prev.summary,
                            roundOff: Number(e.target.value) || 0,
                          },
                        }),
                      )
                    }
                  />
                </div>
                <div className="col-span-2">
                  <label className={FIELD_LABEL}>
                    Tax Payable on Reverse Charge
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    className={INPUT_BASE}
                    value={data.summary.taxPayableOnReverseCharge}
                    onChange={(e) =>
                      setData((prev) => ({
                        ...prev,
                        summary: {
                          ...prev.summary,
                          taxPayableOnReverseCharge:
                            Number(e.target.value) || 0,
                        },
                      }))
                    }
                  />
                </div>
                <div className="col-span-2">
                  <label className={FIELD_LABEL}>Amount in Words (INR)</label>
                  <input
                    className={INPUT_BASE}
                    value={data.summary.amountInWords}
                    onChange={(e) =>
                      setData((prev) => ({
                        ...prev,
                        summary: {
                          ...prev.summary,
                          amountInWords: e.target.value,
                        },
                      }))
                    }
                  />
                </div>
                <div className="col-span-2">
                  <label className={FIELD_LABEL}>Remark</label>
                  <input
                    className={INPUT_BASE}
                    value={data.summary.remark}
                    onChange={(e) =>
                      setData((prev) => ({
                        ...prev,
                        summary: { ...prev.summary, remark: e.target.value },
                      }))
                    }
                  />
                </div>
                <div className="col-span-2">
                  <label className={FIELD_LABEL}>
                    Terms &amp; Conditions (one per line)
                  </label>
                  <textarea
                    rows={3}
                    className={INPUT_BASE}
                    value={data.summary.termsAndConditions.join("\n")}
                    onChange={(e) =>
                      setData((prev) => ({
                        ...prev,
                        summary: {
                          ...prev.summary,
                          termsAndConditions: e.target.value.split(/\r?\n/),
                        },
                      }))
                    }
                  />
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Right: Exact Inventory-Management TaxInvoiceSheet Preview */}
        {viewMode !== "edit" && (
          <div className="flex-1 overflow-y-auto bg-slate-200/80 p-6 flex justify-center">
            <TaxInvoiceSheet data={data} />
          </div>
        )}
      </div>
    </div>
  );
}
