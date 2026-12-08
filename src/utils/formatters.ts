export function formatCurrency(amount: number, currency = 'TND'): string {
  if (isNaN(amount) || amount === null || amount === undefined) {
    return `0,000 ${currency}`;
  }
  const isTND = currency === 'TND' || currency === 'DT';
  const fractionDigits = isTND ? 3 : 2;
  return (
    new Intl.NumberFormat('fr-TN', {
      minimumFractionDigits: fractionDigits,
      maximumFractionDigits: fractionDigits,
    }).format(amount) + ` ${currency}`
  );
}

export function formatDate(dateStr: string): string {
  try {
    const d = new Date(dateStr);
    return new Intl.DateTimeFormat('fr-FR', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(d);
  } catch {
    return dateStr;
  }
}

export function formatDateShort(dateStr: string): string {
  try {
    const d = new Date(dateStr);
    return new Intl.DateTimeFormat('fr-FR', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
    }).format(d);
  } catch {
    return dateStr;
  }
}

export function getTodayDateString(): string {
  return new Date().toISOString();
}

export function isToday(dateStr?: string | null): boolean {
  if (!dateStr) return false;
  try {
    const d = new Date(dateStr);
    const now = new Date();
    return (
      d.getFullYear() === now.getFullYear() &&
      d.getMonth() === now.getMonth() &&
      d.getDate() === now.getDate()
    );
  } catch {
    return false;
  }
}

export function isSameDay(dateStr1?: string | null, dateStr2?: string | null): boolean {
  if (!dateStr1 || !dateStr2) return false;
  try {
    const d1 = new Date(dateStr1);
    const d2 = new Date(dateStr2);
    return (
      d1.getFullYear() === d2.getFullYear() &&
      d1.getMonth() === d2.getMonth() &&
      d1.getDate() === d2.getDate()
    );
  } catch {
    return false;
  }
}

export function formatDayOnly(dateStr?: string | null): string {
  if (!dateStr) return '';
  try {
    const d = new Date(dateStr);
    return new Intl.DateTimeFormat('fr-FR', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
    }).format(d);
  } catch {
    return dateStr;
  }
}

export function formatTimeOnly(dateStr?: string | null): string {
  if (!dateStr) return '';
  try {
    const d = new Date(dateStr);
    return new Intl.DateTimeFormat('fr-FR', {
      hour: '2-digit',
      minute: '2-digit',
    }).format(d);
  } catch {
    return '';
  }
}

export function getLocalDateInputValue(dateInput?: Date | string): string {
  const d = dateInput ? new Date(dateInput) : new Date();
  if (isNaN(d.getTime())) {
    const now = new Date();
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, '0');
    const day = String(now.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  }
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function getYesterdayDateInputValue(): string {
  const d = new Date();
  d.setDate(d.getDate() - 1);
  return getLocalDateInputValue(d);
}

export function isSameLocalDate(dateStr?: string | null, yyyyMmDd?: string): boolean {
  if (!dateStr || !yyyyMmDd) return false;
  try {
    const parts = yyyyMmDd.split('-').map(Number);
    if (parts.length !== 3 || parts.some((n) => isNaN(n))) return false;
    const [year, month, day] = parts;
    const d = new Date(dateStr);
    if (isNaN(d.getTime())) return false;
    return (
      d.getFullYear() === year &&
      d.getMonth() + 1 === month &&
      d.getDate() === day
    );
  } catch {
    return false;
  }
}

export function formatLocalDateInputLabel(yyyyMmDd?: string | null): string {
  if (!yyyyMmDd) return '';
  const parts = yyyyMmDd.split('-');
  if (parts.length !== 3) return yyyyMmDd;
  return `${parts[2]}/${parts[1]}/${parts[0]}`;
}

export function resolvePaymentBalances(params: {
  payment: {
    id: string;
    clientId: string;
    date: string;
    amount: number;
    balanceBefore?: number;
    balanceAfter?: number;
  };
  clients: Array<{ id: string; initialBalance?: number }>;
  invoices: Array<{ id: string; clientId: string; date: string; totalTTC: number; status?: string }>;
  payments: Array<{ id: string; clientId: string; date: string; amount: number }>;
  currentClientTotalDue: number;
}): { soldeTotal: number; montantRestant: number } {
  const { payment, clients, invoices, payments, currentClientTotalDue } = params;

  if (
    typeof payment.balanceBefore === 'number' &&
    !isNaN(payment.balanceBefore) &&
    typeof payment.balanceAfter === 'number' &&
    !isNaN(payment.balanceAfter)
  ) {
    return {
      soldeTotal: Math.max(0, Number(payment.balanceBefore.toFixed(3))),
      montantRestant: Math.max(0, Number(payment.balanceAfter.toFixed(3))),
    };
  }

  const client = clients.find((c) => c.id === payment.clientId);
  const initialBal = Number((client?.initialBalance || 0).toFixed(3));
  const clientInvoices = invoices.filter(
    (i) => i.clientId === payment.clientId && i.status !== 'CANCELLED'
  );
  const clientPayments = payments.filter((p) => p.clientId === payment.clientId);
  const isInPayments = clientPayments.some((p) => p.id === payment.id);
  const payTime = new Date(payment.date).getTime();

  const hasLaterInvoice = clientInvoices.some((i) => new Date(i.date).getTime() > payTime);
  const hasLaterPayment = clientPayments.some(
    (p) => p.id !== payment.id && new Date(p.date).getTime() > payTime
  );

  if (!hasLaterInvoice && !hasLaterPayment) {
    if (isInPayments) {
      const montantRestant = Math.max(0, Number(currentClientTotalDue.toFixed(3)));
      const soldeTotal = Math.max(0, Number((montantRestant + payment.amount).toFixed(3)));
      return { soldeTotal, montantRestant };
    }
    const soldeTotal = Math.max(0, Number(currentClientTotalDue.toFixed(3)));
    const montantRestant = Math.max(0, Number((soldeTotal - payment.amount).toFixed(3)));
    return { soldeTotal, montantRestant };
  }

  const orderedPayments = [...clientPayments]
    .reverse()
    .sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());

  const payIdx = orderedPayments.findIndex((p) => p.id === payment.id);
  const priorPaymentsSum = (
    payIdx >= 0
      ? orderedPayments.slice(0, payIdx)
      : orderedPayments.filter((p) => new Date(p.date).getTime() < payTime)
  ).reduce((s, p) => s + p.amount, 0);

  const invoicesUpTo = clientInvoices
    .filter((i) => new Date(i.date).getTime() <= payTime)
    .reduce((s, i) => s + i.totalTTC, 0);

  const soldeTotal = Math.max(0, Number((initialBal + invoicesUpTo - priorPaymentsSum).toFixed(3)));
  const montantRestant = Math.max(0, Number((soldeTotal - payment.amount).toFixed(3)));
  return { soldeTotal, montantRestant };
}

export function getPaymentCashBreakdown(payment: {
  method: string;
  amount: number;
  cashBilletsAmount?: number;
  cashMonnaieAmount?: number;
}): { billets: number; monnaie: number } {
  if (payment.method !== 'CASH') {
    return { billets: 0, monnaie: 0 };
  }
  const hasExplicit =
    typeof payment.cashBilletsAmount === 'number' ||
    typeof payment.cashMonnaieAmount === 'number';
  if (hasExplicit) {
    const rawBillets = Number((payment.cashBilletsAmount || 0).toFixed(3));
    const billets = Number((Math.trunc(rawBillets / 5) * 5).toFixed(3));
    const monnaie = Number(
      ((payment.cashMonnaieAmount || 0) + (rawBillets - billets)).toFixed(3)
    );
    return { billets, monnaie };
  }
  // Règlements espèces antérieurs sans ventilation saisie : multiples de 5 DT en billets, reste en monnaie
  const billets = Number((Math.floor(Math.max(0, payment.amount) / 5) * 5).toFixed(3));
  const monnaie = Number((payment.amount - billets).toFixed(3));
  return { billets, monnaie };
}

export function getPaymentReceivedCashBreakdown(payment: {
  receivedCash?: number;
  receivedBilletsAmount?: number;
  receivedMonnaieAmount?: number;
}): { billets: number; monnaie: number } {
  const totalRec = Math.max(0, Number((payment.receivedCash || 0).toFixed(3)));
  if (totalRec <= 0) {
    return { billets: 0, monnaie: 0 };
  }
  const hasExplicit =
    typeof payment.receivedBilletsAmount === 'number' ||
    typeof payment.receivedMonnaieAmount === 'number';
  if (hasExplicit) {
    const rawBillets = Math.max(0, Number((payment.receivedBilletsAmount || 0).toFixed(3)));
    const billets = Number((Math.floor(rawBillets / 5) * 5).toFixed(3));
    const monnaie = Math.max(
      0,
      Number(((payment.receivedMonnaieAmount || 0) + (rawBillets - billets)).toFixed(3))
    );
    return { billets, monnaie };
  }
  const billets = Number((Math.floor(totalRec / 5) * 5).toFixed(3));
  const monnaie = Math.max(0, Number((totalRec - billets).toFixed(3)));
  return { billets, monnaie };
}

export function getPaymentReturnedChangeBreakdown(payment: {
  returnedChange?: number;
  returnedChangeBillets?: number;
  returnedChangeMonnaie?: number;
}): { billets: number; monnaie: number } {
  const totalChange = Math.max(0, Number((payment.returnedChange || 0).toFixed(3)));
  if (totalChange <= 0) {
    return { billets: 0, monnaie: 0 };
  }
  const hasExplicit =
    typeof payment.returnedChangeBillets === 'number' ||
    typeof payment.returnedChangeMonnaie === 'number';
  if (hasExplicit) {
    const rawBillets = Math.max(0, Number((payment.returnedChangeBillets || 0).toFixed(3)));
    const maxBillets = Number((Math.floor(totalChange / 5) * 5).toFixed(3));
    const billets = Math.min(maxBillets, Number((Math.floor(rawBillets / 5) * 5).toFixed(3)));
    const monnaie = Math.max(0, Number((totalChange - billets).toFixed(3)));
    return { billets, monnaie };
  }
  const billets = Number((Math.floor(totalChange / 5) * 5).toFixed(3));
  const monnaie = Math.max(0, Number((totalChange - billets).toFixed(3)));
  return { billets, monnaie };
}

export function resolvePaymentStatusInfo(params: {
  payment: {
    id: string;
    invoiceId: string;
    invoiceNumber: string;
    amount: number;
    settlementScope?: 'CLIENT_GLOBAL' | 'INVOICE' | 'INITIAL_BALANCE';
    isPartial?: boolean;
    invoiceRemainingBefore?: number;
    invoiceRemainingAfter?: number;
  };
  montantRestantClient: number;
}): {
  scope: 'CLIENT_GLOBAL' | 'INVOICE' | 'INITIAL_BALANCE';
  isPartial: boolean;
  invoiceBefore?: number;
  invoiceAfter?: number;
  statusLabel: string;
  shortTag: string;
} {
  const { payment, montantRestantClient } = params;
  const scope: 'CLIENT_GLOBAL' | 'INVOICE' | 'INITIAL_BALANCE' =
    payment.settlementScope ||
    (payment.invoiceId?.startsWith('init-') || payment.invoiceNumber === 'RÈGLEMENT ANCIEN SOLDE'
      ? 'INITIAL_BALANCE'
      : payment.invoiceId &&
        !payment.invoiceId.startsWith('cli-') &&
        payment.invoiceNumber !== 'RÈGLEMENT SOLDE GLOBAL'
      ? 'INVOICE'
      : 'CLIENT_GLOBAL');

  const invoiceBefore =
    typeof payment.invoiceRemainingBefore === 'number'
      ? Math.max(0, Number(payment.invoiceRemainingBefore.toFixed(3)))
      : undefined;
  const invoiceAfter =
    typeof payment.invoiceRemainingAfter === 'number'
      ? Math.max(0, Number(payment.invoiceRemainingAfter.toFixed(3)))
      : undefined;

  const isPartial =
    typeof payment.isPartial === 'boolean'
      ? payment.isPartial
      : (scope === 'INVOICE' || scope === 'INITIAL_BALANCE') && typeof invoiceAfter === 'number'
      ? invoiceAfter > 0.005
      : montantRestantClient > 0.005;

  const statusLabel =
    scope === 'INVOICE'
      ? isPartial
        ? 'RÈGLEMENT PARTIEL FACTURE'
        : 'FACTURE SOLDÉE'
      : scope === 'INITIAL_BALANCE'
      ? isPartial
        ? 'RÈGLEMENT PARTIEL ANCIEN SOLDE'
        : 'ANCIEN SOLDE SOLDÉ'
      : isPartial
      ? 'RÈGLEMENT PARTIEL COMPTE'
      : 'COMPTE CLIENT SOLDÉ';

  const shortTag = isPartial ? 'PARTIEL' : 'SOLDÉ';

  return {
    scope,
    isPartial,
    invoiceBefore,
    invoiceAfter,
    statusLabel,
    shortTag,
  };
}
