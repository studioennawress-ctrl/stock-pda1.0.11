import { OrderItem, Product, SaleUnitType } from '../types';

export function isProductActive(product?: Pick<Product, 'active'> | null): boolean {
  return product?.active !== false;
}

export function hasProductColisage(product?: Pick<Product, 'hasColisage' | 'piecesPerCarton'> | null): boolean {
  return Boolean(product?.hasColisage && (product?.piecesPerCarton || 0) > 1);
}

export function getPiecesPerCarton(
  product?: Pick<Product, 'hasColisage' | 'piecesPerCarton'> | null,
  item?: Pick<OrderItem, 'piecesPerCarton'> | null
): number {
  const fromProd = product?.hasColisage ? Number(product.piecesPerCarton || 0) : 0;
  if (fromProd > 1) return Math.floor(fromProd);
  const fromItem = Number(item?.piecesPerCarton || 0);
  if (fromItem > 1) return Math.floor(fromItem);
  return 1;
}

export function isProductUnitCarton(product?: Partial<Pick<Product, 'unit'>> | null): boolean {
  return (product?.unit || '').trim().toUpperCase() === 'CARTON';
}

export function getDefaultProductSaleUnit(
  product?: Partial<Pick<Product, 'unit' | 'hasColisage' | 'piecesPerCarton'>> | null
): SaleUnitType {
  if (isProductUnitCarton(product) || hasProductColisage(product)) {
    return 'CARTON';
  }
  return 'PIECE';
}

export function findProductForOrderItem(
  products: Product[],
  item: Pick<OrderItem, 'productId' | 'productCode'>
): Product | undefined {
  return (
    products.find((p) => p.id === item.productId) ||
    (item.productCode ? products.find((p) => p.code === item.productCode) : undefined)
  );
}

export function getItemSaleUnit(
  item: Pick<OrderItem, 'saleUnit' | 'piecesPerCarton' | 'quantity'>,
  product?: Partial<Pick<Product, 'unit' | 'hasColisage' | 'piecesPerCarton'>> | null
): SaleUnitType {
  if (item.saleUnit === 'CARTON') {
    return 'CARTON';
  }

  const hasProdColis = hasProductColisage(product);
  const itemHasColis = (item.piecesPerCarton || 0) > 1;
  const unitCarton = isProductUnitCarton(product);

  // Article paramétré avec Unité = CARTON (sans sous-colisage en pièces) -> toujours en cartons
  if (unitCarton && !hasProdColis && !itemHasColis) {
    return 'CARTON';
  }

  // Article avec colisage dont la quantité correspond à un nombre entier de cartons et paramétré en carton
  if (hasProdColis) {
    const ppc = getPiecesPerCarton(product, item);
    if (
      ppc > 1 &&
      item.quantity >= ppc &&
      item.quantity % ppc === 0 &&
      (!item.saleUnit || unitCarton)
    ) {
      return 'CARTON';
    }
  }

  return 'PIECE';
}

export function getItemDisplayQty(
  item: Pick<OrderItem, 'quantity' | 'saleUnit' | 'packCount' | 'piecesPerCarton'>,
  product?: Partial<Pick<Product, 'unit' | 'hasColisage' | 'piecesPerCarton'>> | null
): number {
  if (getItemSaleUnit(item, product) === 'CARTON') {
    if (item.packCount && item.packCount > 0) return item.packCount;
    const ppc = getPiecesPerCarton(product, item);
    if (ppc > 1) {
      return Math.max(1, Number((item.quantity / ppc).toFixed(2)));
    }
    return item.quantity;
  }
  return item.quantity;
}

export function formatOrderItemQtyLabel(
  item: Pick<OrderItem, 'quantity' | 'saleUnit' | 'packCount' | 'piecesPerCarton'>,
  compact = false,
  product?: Partial<Pick<Product, 'unit' | 'hasColisage' | 'piecesPerCarton'>> | null
): string {
  if (getItemSaleUnit(item, product) === 'CARTON') {
    const cartons = getItemDisplayQty(item, product);
    return compact
      ? `${cartons} ctn`
      : `${cartons} carton${cartons > 1 ? 's' : ''}`;
  }
  return `${item.quantity} pcs`;
}

export interface StockColisageParts {
  hasColisage: boolean;
  piecesPerCarton: number;
  cartons: number;
  remainingPieces: number;
  totalPieces: number;
  primaryText: string;
  secondaryText: string | null;
  inlineText: string;
}

export function getStockDisplayParts(
  qtyPieces: number,
  product?: (Pick<Product, 'hasColisage' | 'piecesPerCarton'> & { unit?: string }) | null
): StockColisageParts {
  const unitLabel = product?.unit || 'pcs';
  if (!hasProductColisage(product)) {
    return {
      hasColisage: false,
      piecesPerCarton: 1,
      cartons: 0,
      remainingPieces: qtyPieces,
      totalPieces: qtyPieces,
      primaryText: `${qtyPieces} ${unitLabel}`,
      secondaryText: null,
      inlineText: `${qtyPieces} ${unitLabel}`,
    };
  }

  const ppc = getPiecesPerCarton(product);
  const cartons = Math.floor(qtyPieces / ppc);
  const rem = qtyPieces % ppc;
  const primaryText = `${cartons} ctn`;
  const secondaryText = `Reste : ${rem} pcs`;
  const inlineText = `${cartons} ctn · Reste : ${rem} pcs`;

  return {
    hasColisage: true,
    piecesPerCarton: ppc,
    cartons,
    remainingPieces: rem,
    totalPieces: qtyPieces,
    primaryText,
    secondaryText,
    inlineText,
  };
}

export function formatStockWithColisage(
  qtyPieces: number,
  product?: Pick<Product, 'hasColisage' | 'piecesPerCarton'> | null
): string | null {
  if (!hasProductColisage(product)) return null;
  const parts = getStockDisplayParts(qtyPieces, product);
  return parts.inlineText;
}

type ColisagePricingProduct = Pick<
  Product,
  'sellPriceHT' | 'vatRate' | 'hasColisage' | 'piecesPerCarton' | 'pieceSellPriceHT'
>;

export function getCartonSellPriceHT(
  product?: Pick<Product, 'sellPriceHT'> | null
): number {
  return Math.max(0, Number(product?.sellPriceHT) || 0);
}

export function getCartonSellPriceTTC(
  product?: Pick<Product, 'sellPriceHT' | 'vatRate'> | null,
  defaultVat = 19
): number {
  const ht = getCartonSellPriceHT(product);
  const vat = product?.vatRate ?? defaultVat;
  return Number((ht * (1 + vat / 100)).toFixed(3));
}

export function getCalculatedPieceSellPriceHT(
  product?: Pick<Product, 'sellPriceHT' | 'hasColisage' | 'piecesPerCarton'> | null
): number {
  const baseHT = getCartonSellPriceHT(product);
  if (!hasProductColisage(product)) return baseHT;
  const ppc = getPiecesPerCarton(product);
  return Number((baseHT / ppc).toFixed(3));
}

export function getPieceSellPriceHT(
  product?: Partial<ColisagePricingProduct> | null
): number {
  const baseHT = getCartonSellPriceHT(product as Pick<Product, 'sellPriceHT'>);
  if (!hasProductColisage(product)) return baseHT;
  const minPieceHT = getCalculatedPieceSellPriceHT(product as Pick<Product, 'sellPriceHT' | 'hasColisage' | 'piecesPerCarton'>);
  const configured = product?.pieceSellPriceHT;
  if (configured !== undefined && Number.isFinite(Number(configured))) {
    return Number(Math.max(minPieceHT, Number(configured)).toFixed(3));
  }
  return minPieceHT;
}

export function getPieceSellPriceTTC(
  product?: Partial<ColisagePricingProduct> | null,
  defaultVat = 19
): number {
  const ht = getPieceSellPriceHT(product);
  const vat = product?.vatRate ?? defaultVat;
  return Number((ht * (1 + vat / 100)).toFixed(3));
}

export function getStockSaleValueHT(
  qtyPieces: number,
  product?: Partial<ColisagePricingProduct> | null
): number {
  const safeQty = Math.max(0, Number(qtyPieces) || 0);
  if (!hasProductColisage(product)) {
    return Number((safeQty * getCartonSellPriceHT(product as Pick<Product, 'sellPriceHT'>)).toFixed(3));
  }
  const ppc = getPiecesPerCarton(product);
  const cartons = Math.floor(safeQty / ppc);
  const rem = safeQty % ppc;
  return Number((cartons * getCartonSellPriceHT(product as Pick<Product, 'sellPriceHT'>) + rem * getPieceSellPriceHT(product)).toFixed(3));
}

export function getStockSaleValueTTC(
  qtyPieces: number,
  product?: Partial<ColisagePricingProduct> | null,
  defaultVat = 19
): number {
  const safeQty = Math.max(0, Number(qtyPieces) || 0);
  if (!hasProductColisage(product)) {
    return Number((safeQty * getCartonSellPriceTTC(product as Pick<Product, 'sellPriceHT' | 'vatRate'>, defaultVat)).toFixed(3));
  }
  const ppc = getPiecesPerCarton(product);
  const cartons = Math.floor(safeQty / ppc);
  const rem = safeQty % ppc;
  return Number(
    (
      cartons * getCartonSellPriceTTC(product as Pick<Product, 'sellPriceHT' | 'vatRate'>, defaultVat) +
      rem * getPieceSellPriceTTC(product, defaultVat)
    ).toFixed(3)
  );
}

export function getStockPurchaseValueHT(
  qtyPieces: number,
  product?: Partial<Pick<Product, 'purchasePrice' | 'hasColisage' | 'piecesPerCarton'>> | null
): number {
  const safeQty = Math.max(0, Number(qtyPieces) || 0);
  const purchasePrice = Math.max(0, Number(product?.purchasePrice) || 0);
  if (!hasProductColisage(product)) {
    return Number((safeQty * purchasePrice).toFixed(3));
  }
  const ppc = getPiecesPerCarton(product);
  return Number(((safeQty / ppc) * purchasePrice).toFixed(3));
}

export function getOrderItemCatalogDisplayTTC(
  item: Pick<
    OrderItem,
    | 'quantity'
    | 'saleUnit'
    | 'piecesPerCarton'
    | 'unitPriceHT'
    | 'vatRate'
    | 'catalogUnitPriceTTC'
    | 'catalogCartonUnitPriceTTC'
  >,
  prod?: Partial<ColisagePricingProduct & Pick<Product, 'unit'>> | null
): number {
  const saleUnit = getItemSaleUnit(item, prod);
  if (saleUnit === 'CARTON') {
    if (item.catalogCartonUnitPriceTTC && item.catalogCartonUnitPriceTTC > 0) {
      return Number(item.catalogCartonUnitPriceTTC.toFixed(3));
    }
    if (prod && (hasProductColisage(prod) || isProductUnitCarton(prod as Pick<Product, 'unit'>))) {
      return getCartonSellPriceTTC(prod as Pick<Product, 'sellPriceHT' | 'vatRate'>, item.vatRate);
    }
    const ppc = getPiecesPerCarton(prod, item);
    const pieceTTC =
      item.catalogUnitPriceTTC && item.catalogUnitPriceTTC > 0
        ? item.catalogUnitPriceTTC
        : Number((item.unitPriceHT * (1 + item.vatRate / 100)).toFixed(3));
    return Number((pieceTTC * ppc).toFixed(3));
  }
  if (item.catalogUnitPriceTTC && item.catalogUnitPriceTTC > 0) {
    return Number(item.catalogUnitPriceTTC.toFixed(3));
  }
  if (prod) {
    return getPieceSellPriceTTC(prod, item.vatRate);
  }
  return Number((item.unitPriceHT * (1 + item.vatRate / 100)).toFixed(3));
}

export function getOrderItemGrossLineTTC(
  item: Pick<
    OrderItem,
    | 'quantity'
    | 'packCount'
    | 'saleUnit'
    | 'piecesPerCarton'
    | 'unitPriceHT'
    | 'vatRate'
    | 'catalogUnitPriceTTC'
    | 'catalogCartonUnitPriceTTC'
  >,
  prod?: Partial<ColisagePricingProduct & Pick<Product, 'unit'>> | null
): number {
  const saleUnit = getItemSaleUnit(item, prod);
  const displayQty = saleUnit === 'CARTON' ? getItemDisplayQty(item, prod) : item.quantity;
  const catalogDisplayTTC = getOrderItemCatalogDisplayTTC(item, prod);
  return Number((catalogDisplayTTC * displayQty).toFixed(3));
}

export function getEffectiveDocumentDiscount(doc: {
  items: OrderItem[];
  discountAmount?: number;
  globalDiscountAmount?: number;
}): number {
  const globalDisc = Math.max(0, Number(doc.globalDiscountAmount || 0));
  const hasAnyItemDiscount = doc.items.some(
    (it) => (it.discountPercent || 0) > 0 || (it.discountAmount || 0) > 0.005
  );
  if (!hasAnyItemDiscount && globalDisc <= 0.005) {
    return 0;
  }
  if (typeof doc.discountAmount === 'number' && !isNaN(doc.discountAmount)) {
    return Math.max(0, Number(doc.discountAmount.toFixed(3)));
  }
  const itemsDisc = doc.items.reduce((acc, it) => {
    if ((it.discountAmount || 0) > 0.005) return acc + (it.discountAmount || 0);
    if ((it.discountPercent || 0) > 0) {
      const gross = it.totalTTC / (1 - it.discountPercent / 100);
      return acc + Math.max(0, gross - it.totalTTC);
    }
    return acc;
  }, 0);
  return Math.max(0, Number((itemsDisc + globalDisc).toFixed(3)));
}

export function computeDocumentTaxTotals(
  items: OrderItem[],
  globalDiscountTTC = 0,
  defaultTaxRate = 19,
  products: Product[] = []
): {
  totalBrutTTC: number;
  totalBrutHT: number;
  totalLineDiscount: number;
  totalDiscount: number;
  netGoodsTTC: number;
  totalHT: number;
  totalVAT: number;
} {
  let rawBrutTTC = 0;
  let rawBrutHT = 0;
  let rawLineDiscount = 0;
  let rawSumLineTTC = 0;
  let rawSumLineHT = 0;

  items.forEach((item) => {
    const vat = item.vatRate ?? defaultTaxRate;
    const vatDiv = 1 + vat / 100;
    const hasLineDiscount = (item.discountPercent || 0) > 0 || (item.discountAmount || 0) > 0.005;
    const prodRef = products.length > 0 ? findProductForOrderItem(products, item) : undefined;
    const lineTTC = Number((item.totalTTC || 0).toFixed(3));
    const lineHT =
      typeof item.totalHT === 'number' &&
      !isNaN(item.totalHT) &&
      (item.totalHT > 0 || lineTTC <= 0)
        ? Number(item.totalHT.toFixed(3))
        : Number((lineTTC / vatDiv).toFixed(3));

    const grossLineTTC = hasLineDiscount ? getOrderItemGrossLineTTC(item, prodRef) : lineTTC;
    const grossLineHT = hasLineDiscount ? Number((grossLineTTC / vatDiv).toFixed(3)) : lineHT;
    const lineDisc = hasLineDiscount ? Math.max(0, grossLineTTC - lineTTC) : 0;

    rawBrutTTC += grossLineTTC;
    rawBrutHT += grossLineHT;
    rawLineDiscount += lineDisc > 0.005 ? lineDisc : 0;
    rawSumLineTTC += lineTTC;
    rawSumLineHT += lineHT;
  });

  const totalBrutTTC = Number(rawBrutTTC.toFixed(3));
  const totalBrutHT = Number(rawBrutHT.toFixed(3));
  const totalLineDiscount = Number(rawLineDiscount.toFixed(3));
  const safeGlobalDisc = Math.max(0, Number(globalDiscountTTC) || 0);
  const totalDiscount = Number((totalLineDiscount + safeGlobalDisc).toFixed(3));
  const netGoodsTTC = Math.max(0, Number((totalBrutTTC - totalDiscount).toFixed(3)));

  let totalHT = Number(rawSumLineHT.toFixed(3));
  if (safeGlobalDisc > 0.005 && rawSumLineTTC > 0) {
    const ratio = Math.max(0, (rawSumLineTTC - safeGlobalDisc) / rawSumLineTTC);
    totalHT = Number((rawSumLineHT * ratio).toFixed(3));
  }
  const totalVAT = Math.max(0, Number((netGoodsTTC - totalHT).toFixed(3)));

  return {
    totalBrutTTC,
    totalBrutHT,
    totalLineDiscount,
    totalDiscount,
    netGoodsTTC,
    totalHT,
    totalVAT,
  };
}

export function getResolvedDocumentTaxBreakdown(
  doc: {
    items: OrderItem[];
    globalDiscountAmount?: number;
    totalHT?: number;
    totalVAT?: number;
    totalTTC?: number;
    timbreFiscal?: number;
  },
  defaultTaxRate = 19,
  products: Product[] = []
): {
  totalHT: number;
  totalVAT: number;
  timbreFiscal: number;
  netGoodsTTC: number;
  totalTTC: number;
  vatLabel: string;
} {
  const timbreFiscal = Number((doc.timbreFiscal || 0).toFixed(3));
  const items = doc.items || [];
  if (items.length === 0) {
    const totalTTC = Number((doc.totalTTC || 0).toFixed(3));
    const netGoodsTTC = Math.max(0, Number((totalTTC - timbreFiscal).toFixed(3)));
    const totalHT =
      typeof doc.totalHT === 'number' && !isNaN(doc.totalHT)
        ? Number(doc.totalHT.toFixed(3))
        : Number((netGoodsTTC / (1 + defaultTaxRate / 100)).toFixed(3));
    const totalVAT = Math.max(0, Number((netGoodsTTC - totalHT).toFixed(3)));
    return {
      totalHT,
      totalVAT,
      timbreFiscal,
      netGoodsTTC,
      totalTTC,
      vatLabel: `TVA (${defaultTaxRate}%)`,
    };
  }

  const computed = computeDocumentTaxTotals(
    items,
    doc.globalDiscountAmount || 0,
    defaultTaxRate,
    products
  );
  const totalTTC =
    typeof doc.totalTTC === 'number' && !isNaN(doc.totalTTC)
      ? Number(doc.totalTTC.toFixed(3))
      : Number((computed.netGoodsTTC + timbreFiscal).toFixed(3));
  const netGoodsTTC = Math.max(0, Number((totalTTC - timbreFiscal).toFixed(3)));
  const totalHT = computed.totalHT;
  const totalVAT = Math.max(0, Number((netGoodsTTC - totalHT).toFixed(3)));

  const distinctRates = Array.from(
    new Set(
      items.map((it) =>
        typeof it.vatRate === 'number' && !isNaN(it.vatRate) ? it.vatRate : defaultTaxRate
      )
    )
  );
  const vatLabel =
    distinctRates.length === 1
      ? `TVA (${distinctRates[0]}%)`
      : 'TVA (Multi-taux)';

  return {
    totalHT,
    totalVAT,
    timbreFiscal,
    netGoodsTTC,
    totalTTC,
    vatLabel,
  };
}

export function computeLockedPurchaseCostFromSnapshot(
  qtyPieces: number,
  purchasePriceHT: number,
  purchaseHasColisage: boolean,
  purchasePiecesPerCarton?: number
): number {
  const safeQty = Math.max(0, Number(qtyPieces) || 0);
  const safePA = Math.max(0, Number(purchasePriceHT) || 0);
  const ppc = Math.max(1, Math.floor(Number(purchasePiecesPerCarton) || 1));
  if (purchaseHasColisage && ppc > 1) {
    return Number(((safeQty / ppc) * safePA).toFixed(3));
  }
  return Number((safeQty * safePA).toFixed(3));
}

export function snapshotOrderItemPurchaseFields(
  item: OrderItem,
  products: Product[],
  forceRefreshFromCatalog = false
): OrderItem {
  const prod = findProductForOrderItem(products, item);
  if (
    !forceRefreshFromCatalog &&
    typeof item.purchasePriceHT === 'number' &&
    !isNaN(item.purchasePriceHT)
  ) {
    const hasColis =
      item.purchaseHasColisage !== undefined
        ? Boolean(item.purchaseHasColisage)
        : hasProductColisage(prod);
    const ppc = hasColis
      ? item.purchasePiecesPerCarton || getPiecesPerCarton(prod, item)
      : undefined;
    return {
      ...item,
      purchasePriceHT: Math.max(0, Number(item.purchasePriceHT) || 0),
      purchaseHasColisage: hasColis,
      purchasePiecesPerCarton: ppc,
      purchaseCostHT: computeLockedPurchaseCostFromSnapshot(
        item.quantity,
        item.purchasePriceHT,
        hasColis,
        ppc
      ),
    };
  }
  if (!prod) {
    return item;
  }
  const purchasePriceHT = Math.max(0, Number(prod.purchasePrice) || 0);
  const purchaseHasColisage = hasProductColisage(prod);
  const purchasePiecesPerCarton = purchaseHasColisage
    ? getPiecesPerCarton(prod, item)
    : undefined;
  const purchaseCostHT = getStockPurchaseValueHT(item.quantity, prod);
  return {
    ...item,
    purchasePriceHT,
    purchaseCostHT,
    purchaseHasColisage,
    purchasePiecesPerCarton,
  };
}


