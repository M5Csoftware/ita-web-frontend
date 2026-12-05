export interface TaxInvoiceItem {
  id: string;
  srNo: number;
  description: string;
  sacHsn: string;
  rate: number;
  calculationBasis?: "weight" | "flat";
  amount: number;
  nonGstExempt: number;
  taxableValue: number;
  cgstPercent: number;
  cgstAmount: number;
  sgstPercent: number;
  sgstAmount: number;
  igstPercent: number;
  igstAmount: number;
  total: number;
}

export interface TaxInvoiceData {
  company: {
    name: string;
    addressLine1: string;
    addressLine2: string;
    email: string;
    tel: string;
    gstNo: string;
    panNo: string;
    cinNo: string;
    logoUrl: string;
  };
  recipient: {
    name: string;
    address: string;
    panNo: string;
    gstNo: string;
    state: string;
  };
  invoice: {
    invoiceNo: string;
    invoiceDate: string;
    dueDate: string;
    placeOfSupply: string;
    shipmentNo: string;
    shipmentType: string;
  };
  logistics: {
    mawbNo: string;
    mawbDate: string;
    hawbNo: string;
    hawbDate: string;
    sbNo: string;
    sbDate: string;
    boeNo: string;
    boeDate: string;
    exporterInvNo: string;
    exporterInvDate: string;
    cargoType: string;
    volume: string;
    packages: string;
    grossWeight: string;
    grossWeightUnit: string;
    chargeableWeight: string;
    chargeableWeightUnit: string;
    netWeight: string;
    flightNo: string;
    flightDate: string;
    airline: string;
    shipperRef: string;
    incoTerms: string;
    shipper: string;
    consignee: string;
    placeOfReceipt: string;
    loadingPort: string;
    dischargePort: string;
    placeOfDelivery: string;
    destinationPort: string;
  };
  items: TaxInvoiceItem[];
  bank: {
    bankName: string;
    branch: string;
    accountNo: string;
    neftRtgs: string;
    swiftCode: string;
    irn: string;
  };
  summary: {
    advanceReceived: number;
    roundOff: number;
    taxPayableOnReverseCharge: number;
    amountInWords: string;
    remark: string;
    termsAndConditions: string[];
  };
}
