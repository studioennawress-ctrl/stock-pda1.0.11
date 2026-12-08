import React, { useState } from 'react';
import { AppProvider, useApp } from './context/AppContext';
import { HeaderPDA } from './components/HeaderPDA';
import { BottomNavPDA } from './components/BottomNavPDA';
import { ScannerModal } from './components/ScannerModal';
import { PrintReceiptModal, PrintableType } from './components/PrintReceiptModal';
import { DownloadAppModal } from './components/DownloadAppModal';
import { ConsultationStockModal } from './components/ConsultationStockModal';
import { ConsultationFacturesJourModal } from './components/ConsultationFacturesJourModal';
import { EtatStockModal } from './components/EtatStockModal';
import { EtatBonSortieModal } from './components/EtatBonSortieModal';
import { EtatArticlesInactifsModal } from './components/EtatArticlesInactifsModal';
import { EtatFacturesDetailleModal } from './components/EtatFacturesDetailleModal';
import { EtatCreditsModal } from './components/EtatCreditsModal';
import { EtatMargeModal } from './components/EtatMargeModal';
import { EtatCaisseTresorerieModal } from './components/EtatCaisseTresorerieModal';
import { CompanySettingsModal } from './components/CompanySettingsModal';
import { BonEntreeModal } from './components/BonEntreeModal';
import { DepotAuthModal } from './components/DepotAuthModal';
import { BackupRestoreModal } from './components/BackupRestoreModal';
import { CloudSupervisionModal } from './components/CloudSupervisionModal';
import { QuitAppModal, type AppExitedSummary } from './components/QuitAppModal';
import { ReportSwitcherBar, type ReportModalId } from './components/ReportSwitcherBar';
import { ErrorBoundary } from './components/ErrorBoundary';
import { OfflineIndicator } from './components/OfflineIndicator';
import { StockView } from './views/StockView';
import { OrdersView } from './views/OrdersView';
import { InvoicesView } from './views/InvoicesView';
import { PaymentsView } from './views/PaymentsView';
import { Product, Invoice } from './types';
import { getFirstPermittedTab } from './utils/permissions';
import { isProductActive } from './utils/packaging';
import { APP_VERSION_LABEL } from './utils/appVersion';
import { ScanBarcode, Lock, CheckCircle2, RotateCcw, ShieldCheck } from 'lucide-react';

function PDAAppContent() {
  const {
    products,
    activeTab,
    setActiveTab,
    deviceMode,
    ruggedBezel,
    accessRole,
    isSuperAdmin,
    hasFormAccess,
    hasActionAccess,
  } = useApp();

  // Scanner modal state
  const [isScannerOpen, setIsScannerOpen] = useState(false);
  const [scannerCallback, setScannerCallback] = useState<((prod: Product) => void) | null>(null);

  // Download / Install, Backup & Cloud modals state
  const [isDownloadModalOpen, setIsDownloadModalOpen] = useState(false);
  const [isBackupModalOpen, setIsBackupModalOpen] = useState(false);
  const [isCloudModalOpen, setIsCloudModalOpen] = useState(false);

  // Unified Consultation & États modal state (prevents modal conflicts & enables 1-click switching)
  const [activeReportModal, setActiveReportModal] = useState<ReportModalId | null>(null);
  const [creditsModalClientId, setCreditsModalClientId] = useState<string | undefined>(undefined);

  // Paramétrage Société & Bons d'Entrée & Authentification Dépôt & Quitter
  const [isCompanySettingsOpen, setIsCompanySettingsOpen] = useState(false);
  const [isBonEntreeOpen, setIsBonEntreeOpen] = useState(false);
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);
  const [isQuitModalOpen, setIsQuitModalOpen] = useState(false);
  const [exitedSummary, setExitedSummary] = useState<AppExitedSummary | null>(null);

  // Settlement prefill
  const [invoiceForPayment, setInvoiceForPayment] = useState<Invoice | null>(null);
  const [clientForPayment, setClientForPayment] = useState<string | null>(null);

  // Thermal Receipt & Continuous Roll Modal
  const [isPrintModalOpen, setIsPrintModalOpen] = useState(false);
  const [printData, setPrintData] = useState<{
    type: PrintableType;
    item: any;
  } | null>(null);

  const handleOpenScanner = (callback?: (prod: Product) => void) => {
    if (callback) {
      setScannerCallback(() => callback);
    } else {
      setScannerCallback(null);
    }
    setIsScannerOpen(true);
  };

  const handleOpenPaymentForInvoice = (invoice: Invoice) => {
    setActiveReportModal(null);
    setClientForPayment(null);
    setInvoiceForPayment(invoice);
    setActiveTab('payments');
  };

  const handleOpenPaymentForClient = (clientId: string) => {
    setActiveReportModal(null);
    setInvoiceForPayment(null);
    setClientForPayment(clientId);
    setActiveTab('payments');
  };

  const handleOpenCreditsModal = (clientId?: string) => {
    setCreditsModalClientId(clientId);
    setActiveReportModal('credits');
  };

  const canStockReport = hasFormAccess('stock');
  const canTodayInvoices =
    hasFormAccess('reports') &&
    hasFormAccess('invoices') &&
    hasActionAccess('reports.view_today_invoices');
  const canEtatStock =
    hasFormAccess('reports') &&
    hasFormAccess('stock') &&
    hasActionAccess('reports.view_stock_report');
  const canBonSortie =
    isSuperAdmin ||
    canEtatStock ||
    (hasFormAccess('stock') && hasFormAccess('bon_entree'));
  const canInactiveProducts = hasFormAccess('stock');
  const canDetailedInvoices =
    hasFormAccess('reports') &&
    hasFormAccess('invoices') &&
    hasActionAccess('reports.view_detailed_invoices');
  const canCreditsReport =
    hasFormAccess('reports') &&
    (hasFormAccess('invoices') || hasFormAccess('payments')) &&
    hasActionAccess('reports.view_credits');
  const canViewMarginReport =
    isSuperAdmin ||
    (hasFormAccess('reports') &&
      hasFormAccess('invoices') &&
      hasActionAccess('stock.view_purchase_price') &&
      hasActionAccess('reports.view_margin_report'));
  const canViewTreasuryReport = isSuperAdmin;

  const allowedReports = {
    stock: canStockReport,
    today_invoices: canTodayInvoices,
    etat_stock: canEtatStock,
    bon_sortie: canBonSortie,
    inactifs: canInactiveProducts,
    detailed_invoices: canDetailedInvoices,
    credits: canCreditsReport,
    margin: canViewMarginReport,
    treasury: canViewTreasuryReport,
  };
  const inactiveProductsCount = products.filter((p) => !isProductActive(p)).length;

  const renderReportSwitcher = (current: ReportModalId) => (
    <ReportSwitcherBar
      activeReport={current}
      onSwitch={(next) => {
        if (next === 'credits') {
          setCreditsModalClientId(undefined);
        }
        setActiveReportModal(next);
      }}
      allowedReports={allowedReports}
      inactiveCount={inactiveProductsCount}
    />
  );

  const handleOpenPrintReceipt = (data: {
    type: PrintableType;
    item: any;
  }) => {
    setPrintData(data);
    setIsPrintModalOpen(true);
  };

  // Render current active tab content (strictly respecting form permissions)
  const renderTabContent = () => {
    const canStock = hasFormAccess('stock');
    const canOrders = hasFormAccess('orders');
    const canInvoices = hasFormAccess('invoices');
    const canPayments = hasFormAccess('payments');

    if (!canStock && !canOrders && !canInvoices && !canPayments) {
      return (
        <div className="flex-1 flex flex-col items-center justify-center p-6 text-center space-y-3 bg-slate-950">
          <div className="w-14 h-14 rounded-2xl bg-slate-900 border border-slate-700 flex items-center justify-center text-amber-400">
            <Lock size={26} />
          </div>
          <h3 className="text-sm font-black text-white uppercase">Accès aux formulaires limité</h3>
          <p className="text-xs text-slate-400 max-w-xs">
            Aucun formulaire principal (Stock, Commandes, Factures, Règlements) n'est activé pour ce compte.
          </p>
          <div className="flex flex-wrap gap-2 justify-center pt-1">
            {hasFormAccess('bon_entree') && (
              <button
                onClick={() => setIsBonEntreeOpen(true)}
                className="px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold rounded-xl cursor-pointer"
              >
                Ouvrir Bon d'Entrée
              </button>
            )}
            <button
              onClick={() => setIsAuthModalOpen(true)}
              className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-amber-300 text-xs font-bold rounded-xl border border-slate-700 cursor-pointer"
            >
              Changer d'utilisateur
            </button>
          </div>
        </div>
      );
    }

    const isTabPermitted =
      (activeTab === 'stock' && canStock) ||
      (activeTab === 'orders' && canOrders) ||
      (activeTab === 'invoices' && canInvoices) ||
      (activeTab === 'payments' && canPayments);

    const targetTab = isTabPermitted ? activeTab : getFirstPermittedTab(hasFormAccess);

    switch (targetTab) {
      case 'stock':
        return (
          <StockView
            onOpenScanner={handleOpenScanner}
            onOpenPrintReceipt={handleOpenPrintReceipt}
            onNavigateToInvoices={canInvoices ? () => setActiveTab('invoices') : undefined}
            onOpenBonEntree={hasFormAccess('bon_entree') ? () => setIsBonEntreeOpen(true) : undefined}
            onOpenBonSortie={canBonSortie ? () => setActiveReportModal('bon_sortie') : undefined}
            onOpenInactiveProducts={() => setActiveReportModal('inactifs')}
          />
        );
      case 'orders':
        return (
          <OrdersView
            onOpenScanner={handleOpenScanner}
            onOpenPrintReceipt={handleOpenPrintReceipt}
          />
        );
      case 'invoices':
        return (
          <InvoicesView
            onOpenScanner={handleOpenScanner}
            onOpenPaymentForInvoice={canPayments && hasActionAccess('payments.create') ? handleOpenPaymentForInvoice : undefined}
            onOpenPrintReceipt={handleOpenPrintReceipt}
            onOpenDetailedInvoices={canDetailedInvoices ? () => setActiveReportModal('detailed_invoices') : undefined}
            onOpenCreditsModal={canCreditsReport ? handleOpenCreditsModal : undefined}
            onOpenMarginReport={canViewMarginReport ? () => setActiveReportModal('margin') : undefined}
          />
        );
      case 'payments':
        return (
          <PaymentsView
            initialInvoiceToPay={invoiceForPayment}
            onClearInitialInvoice={() => setInvoiceForPayment(null)}
            initialClientIdToPay={clientForPayment}
            onClearInitialClient={() => setClientForPayment(null)}
            onOpenPrintReceipt={handleOpenPrintReceipt}
            onOpenCreditsModal={hasFormAccess('reports') && hasActionAccess('reports.view_credits') ? handleOpenCreditsModal : undefined}
            onOpenTreasuryReport={canViewTreasuryReport ? () => setActiveReportModal('treasury') : undefined}
          />
        );
      default:
        return (
          <OrdersView
            onOpenScanner={handleOpenScanner}
            onOpenPrintReceipt={handleOpenPrintReceipt}
          />
        );
    }
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col justify-center items-center">
      {/* Offline Status Floating Pill */}
      <OfflineIndicator />

      {/* If deviceMode is expanded (Desktop mode) */}
      {deviceMode === 'expanded' ? (
        <div className="w-full h-screen flex flex-col">
          <HeaderPDA
            onOpenScanner={hasFormAccess('scanner') && hasActionAccess('scanner.camera') ? () => handleOpenScanner() : undefined}
            onOpenDownloadModal={isSuperAdmin ? () => setIsDownloadModalOpen(true) : undefined}
            onOpenStockConsultation={canStockReport ? () => setActiveReportModal('stock') : undefined}
            onOpenTodayInvoices={canTodayInvoices ? () => setActiveReportModal('today_invoices') : undefined}
            onOpenEtatStock={canEtatStock ? () => setActiveReportModal('etat_stock') : undefined}
            onOpenBonSortie={canBonSortie ? () => setActiveReportModal('bon_sortie') : undefined}
            onOpenInactiveProducts={canInactiveProducts ? () => setActiveReportModal('inactifs') : undefined}
            onOpenDetailedInvoices={canDetailedInvoices ? () => setActiveReportModal('detailed_invoices') : undefined}
            onOpenCreditsModal={canCreditsReport ? () => handleOpenCreditsModal() : undefined}
            onOpenMarginReport={canViewMarginReport ? () => setActiveReportModal('margin') : undefined}
            onOpenTreasuryReport={canViewTreasuryReport ? () => setActiveReportModal('treasury') : undefined}
            onOpenCompanySettings={isSuperAdmin ? () => setIsCompanySettingsOpen(true) : undefined}
            onOpenAuthModal={() => setIsAuthModalOpen(true)}
            onOpenBackupModal={isSuperAdmin ? () => setIsBackupModalOpen(true) : undefined}
            onOpenCloudModal={() => setIsCloudModalOpen(true)}
            onOpenQuitModal={() => setIsQuitModalOpen(true)}
          />
          <main className="flex-1 flex flex-col min-h-0 overflow-hidden max-w-7xl w-full mx-auto p-2 sm:p-4">
            <div className="flex-1 flex flex-col min-h-0 rounded-2xl overflow-hidden border border-slate-800 bg-slate-900 shadow-2xl">
              {renderTabContent()}
              <BottomNavPDA onOpenScanner={() => handleOpenScanner()} />
            </div>
          </main>
        </div>
      ) : (
        /* PDA Handheld Mode */
        <div className="w-full flex justify-center items-center p-0 sm:p-4 md:p-6 lg:p-8">
          {ruggedBezel ? (
            /* Rugged Industrial Handheld Enclosure (Zebra/Honeywell style) */
            <div className="relative w-full max-w-[440px] h-[100dvh] sm:h-[840px] bg-slate-900 sm:rounded-[42px] sm:border-[8px] sm:border-slate-800 shadow-[0_25px_60px_-15px_rgba(0,0,0,0.9)] flex flex-col overflow-hidden sm:ring-4 sm:ring-slate-950">
              {/* Rugged Top Emitter & Scanner Lens */}
              <div className="hidden sm:flex items-center justify-between px-6 py-2 bg-slate-900 border-b border-slate-800/80 shrink-0 select-none">
                <div className="flex items-center gap-1.5">
                  <div className="w-2 h-2 rounded-full bg-amber-500" />
                  <span className="text-[10px] font-mono font-bold text-slate-400">ZEBRA / HONEYWELL COMPATIBLE</span>
                </div>
                {/* Physical Laser Window simulation */}
                <div className="w-16 h-2 rounded-full bg-red-950 border border-red-700/60 shadow-[0_0_8px_#ef4444]" />
              </div>

              {/* Touch Screen Area */}
              <div className="flex-1 flex flex-col min-h-0 bg-slate-950 overflow-hidden relative">
                <HeaderPDA
                  onOpenScanner={hasFormAccess('scanner') && hasActionAccess('scanner.camera') ? () => handleOpenScanner() : undefined}
                  onOpenDownloadModal={isSuperAdmin ? () => setIsDownloadModalOpen(true) : undefined}
                  onOpenStockConsultation={canStockReport ? () => setActiveReportModal('stock') : undefined}
                  onOpenTodayInvoices={canTodayInvoices ? () => setActiveReportModal('today_invoices') : undefined}
                  onOpenEtatStock={canEtatStock ? () => setActiveReportModal('etat_stock') : undefined}
            onOpenBonSortie={canBonSortie ? () => setActiveReportModal('bon_sortie') : undefined}
                  onOpenInactiveProducts={canInactiveProducts ? () => setActiveReportModal('inactifs') : undefined}
                  onOpenDetailedInvoices={canDetailedInvoices ? () => setActiveReportModal('detailed_invoices') : undefined}
                  onOpenCreditsModal={canCreditsReport ? () => handleOpenCreditsModal() : undefined}
                  onOpenMarginReport={canViewMarginReport ? () => setActiveReportModal('margin') : undefined}
            onOpenTreasuryReport={canViewTreasuryReport ? () => setActiveReportModal('treasury') : undefined}
                  onOpenCompanySettings={isSuperAdmin ? () => setIsCompanySettingsOpen(true) : undefined}
                  onOpenAuthModal={() => setIsAuthModalOpen(true)}
                  onOpenBackupModal={isSuperAdmin ? () => setIsBackupModalOpen(true) : undefined}
                  onOpenCloudModal={() => setIsCloudModalOpen(true)}
                  onOpenQuitModal={() => setIsQuitModalOpen(true)}
                />
                <div className="flex-1 flex flex-col min-h-0 overflow-hidden relative">
                  {renderTabContent()}
                </div>
                <BottomNavPDA onOpenScanner={() => handleOpenScanner()} />
              </div>

              {/* Rugged Bottom Chin with Physical Scan & Keypad Grips */}
              <div className="hidden sm:flex items-center justify-between px-6 py-2.5 bg-slate-900 border-t border-slate-800 shrink-0 select-none">
                <div className="w-8 h-2 rounded-full bg-slate-800" />

                {/* Hardware Central Scan Trigger */}
                {hasFormAccess('scanner') && hasActionAccess('scanner.camera') ? (
                  <button
                    onClick={() => handleOpenScanner()}
                    className="px-6 py-1.5 bg-amber-500 hover:bg-amber-400 active:scale-95 text-slate-950 rounded-xl font-black text-xs tracking-wider flex items-center gap-1.5 shadow-lg shadow-amber-500/20 border-2 border-slate-800 transition-all cursor-pointer"
                    title="Déclencheur Matériel Laser"
                  >
                    <ScanBarcode size={15} />
                    <span>DÉCLENCHEUR SCAN</span>
                  </button>
                ) : (
                  <div className="text-[10px] font-mono text-slate-500">SESSION RESTREINTE</div>
                )}

                <div className="w-8 h-2 rounded-full bg-slate-800" />
              </div>
            </div>
          ) : (
            /* Clean Full Mobile View */
            <div className="w-full max-w-[430px] h-[100dvh] flex flex-col bg-slate-950 overflow-hidden border-x border-slate-800 shadow-2xl">
              <HeaderPDA
                onOpenScanner={hasFormAccess('scanner') && hasActionAccess('scanner.camera') ? () => handleOpenScanner() : undefined}
                onOpenDownloadModal={isSuperAdmin ? () => setIsDownloadModalOpen(true) : undefined}
                onOpenStockConsultation={canStockReport ? () => setActiveReportModal('stock') : undefined}
                onOpenTodayInvoices={canTodayInvoices ? () => setActiveReportModal('today_invoices') : undefined}
                onOpenEtatStock={canEtatStock ? () => setActiveReportModal('etat_stock') : undefined}
            onOpenBonSortie={canBonSortie ? () => setActiveReportModal('bon_sortie') : undefined}
                onOpenInactiveProducts={canInactiveProducts ? () => setActiveReportModal('inactifs') : undefined}
                onOpenDetailedInvoices={canDetailedInvoices ? () => setActiveReportModal('detailed_invoices') : undefined}
                onOpenCreditsModal={canCreditsReport ? () => handleOpenCreditsModal() : undefined}
                onOpenMarginReport={canViewMarginReport ? () => setActiveReportModal('margin') : undefined}
            onOpenTreasuryReport={canViewTreasuryReport ? () => setActiveReportModal('treasury') : undefined}
                onOpenCompanySettings={isSuperAdmin ? () => setIsCompanySettingsOpen(true) : undefined}
                onOpenAuthModal={() => setIsAuthModalOpen(true)}
                onOpenBackupModal={isSuperAdmin ? () => setIsBackupModalOpen(true) : undefined}
                onOpenCloudModal={() => setIsCloudModalOpen(true)}
                onOpenQuitModal={() => setIsQuitModalOpen(true)}
              />
              <div className="flex-1 flex flex-col min-h-0 overflow-hidden">
                {renderTabContent()}
              </div>
              <BottomNavPDA onOpenScanner={() => handleOpenScanner()} />
            </div>
          )}
        </div>
      )}

      {/* Global Barcode Scanner Modal */}
      <ScannerModal
        isOpen={hasFormAccess('scanner') && hasActionAccess('scanner.camera') && isScannerOpen}
        onClose={() => setIsScannerOpen(false)}
        onProductScanned={(prod) => {
          if (scannerCallback) {
            scannerCallback(prod);
          }
        }}
        title="Scanner Code-Barres Laser"
      />

      {/* Download & Installation Modal (Super Admin uniquement - accès base complète) */}
      <DownloadAppModal
        isOpen={isSuperAdmin && isDownloadModalOpen}
        onClose={() => setIsDownloadModalOpen(false)}
      />

      {/* Dedicated Back Up & Restauration Modal (Super Admin uniquement) */}
      <BackupRestoreModal
        isOpen={isSuperAdmin && isBackupModalOpen}
        onClose={() => setIsBackupModalOpen(false)}
      />

      {/* Cloud Multi-Téléphones & Supervision Temps Réel Super Admin */}
      <CloudSupervisionModal
        isOpen={isCloudModalOpen}
        onClose={() => setIsCloudModalOpen(false)}
      />

      {/* Quick Stock Consultation Modal */}
      <ConsultationStockModal
        isOpen={canStockReport && activeReportModal === 'stock'}
        onClose={() => setActiveReportModal(null)}
        onOpenScanner={handleOpenScanner}
        onOpenPrintReceipt={handleOpenPrintReceipt}
        reportSwitcher={renderReportSwitcher('stock')}
      />

      {/* Today's Invoices Consultation Modal */}
      <ConsultationFacturesJourModal
        isOpen={canTodayInvoices && activeReportModal === 'today_invoices'}
        onClose={() => setActiveReportModal(null)}
        onOpenPaymentForInvoice={hasFormAccess('payments') && hasActionAccess('payments.create') ? handleOpenPaymentForInvoice : undefined}
        onOpenPrintReceipt={handleOpenPrintReceipt}
        reportSwitcher={renderReportSwitcher('today_invoices')}
      />

      {/* Global État de Stock Valorisé Modal */}
      <EtatStockModal
        isOpen={canEtatStock && activeReportModal === 'etat_stock'}
        onClose={() => setActiveReportModal(null)}
        onOpenPrintReceipt={handleOpenPrintReceipt}
        reportSwitcher={renderReportSwitcher('etat_stock')}
      />

      {/* État Bon de Sortie (Stock Restant J-1 + Tous les BE du Jour) */}
      <EtatBonSortieModal
        isOpen={canBonSortie && activeReportModal === 'bon_sortie'}
        onClose={() => setActiveReportModal(null)}
        onOpenPrintReceipt={handleOpenPrintReceipt}
        reportSwitcher={renderReportSwitcher('bon_sortie')}
      />

      {/* État des Articles Inactifs Modal (avec réactivation en un clic) */}
      <EtatArticlesInactifsModal
        isOpen={canInactiveProducts && activeReportModal === 'inactifs'}
        onClose={() => setActiveReportModal(null)}
        reportSwitcher={renderReportSwitcher('inactifs')}
      />

      {/* État des Factures Détaillé Modal */}
      <EtatFacturesDetailleModal
        isOpen={canDetailedInvoices && activeReportModal === 'detailed_invoices'}
        onClose={() => setActiveReportModal(null)}
        onOpenPrintReceipt={handleOpenPrintReceipt}
        reportSwitcher={renderReportSwitcher('detailed_invoices')}
      />

      {/* État des Crédits Clients (Global & Par Client) Modal */}
      <EtatCreditsModal
        isOpen={canCreditsReport && activeReportModal === 'credits'}
        onClose={() => setActiveReportModal(null)}
        onOpenPaymentForInvoice={hasFormAccess('payments') && hasActionAccess('payments.create') ? handleOpenPaymentForInvoice : undefined}
        onOpenPaymentForClient={hasFormAccess('payments') && hasActionAccess('payments.create') ? handleOpenPaymentForClient : undefined}
        onOpenPrintReceipt={handleOpenPrintReceipt}
        initialClientId={creditsModalClientId}
        reportSwitcher={renderReportSwitcher('credits')}
      />

      {/* État de Marge Bénéficiaire (Par Date & Par Mois) Modal */}
      <EtatMargeModal
        isOpen={canViewMarginReport && activeReportModal === 'margin'}
        onClose={() => setActiveReportModal(null)}
        onOpenPrintReceipt={handleOpenPrintReceipt}
        reportSwitcher={renderReportSwitcher('margin')}
      />

      {/* État Admin Caisse & Trésorerie (Super Admin uniquement) */}
      <EtatCaisseTresorerieModal
        isOpen={canViewTreasuryReport && activeReportModal === 'treasury'}
        onClose={() => setActiveReportModal(null)}
        onOpenPrintReceipt={handleOpenPrintReceipt}
        reportSwitcher={renderReportSwitcher('treasury')}
      />

      {/* Paramétrage de la Société & Multi-Dépôts Modal (Super Admin uniquement) */}
      <CompanySettingsModal
        isOpen={isSuperAdmin && isCompanySettingsOpen}
        onClose={() => setIsCompanySettingsOpen(false)}
      />

      {/* Bons d'Entrée & Réception Stock Modal */}
      <BonEntreeModal
        isOpen={hasFormAccess('bon_entree') && isBonEntreeOpen}
        onClose={() => setIsBonEntreeOpen(false)}
        onOpenScanner={handleOpenScanner}
        onOpenPrintReceipt={handleOpenPrintReceipt}
      />

      {/* Printable Thermal Receipt & Invoice Modal (mounted after all report modals & z-[90]) */}
      <PrintReceiptModal
        isOpen={isPrintModalOpen}
        onClose={() => setIsPrintModalOpen(false)}
        data={printData}
      />

      {/* Authentification Super Admin ou Mot de passe Dépôt */}
      <DepotAuthModal
        isOpen={!exitedSummary && (accessRole === null || isAuthModalOpen)}
        canDismiss={accessRole !== null}
        onClose={() => setIsAuthModalOpen(false)}
      />

      {/* Confirmation de quitter avec sauvegarde des données */}
      <QuitAppModal
        isOpen={isQuitModalOpen}
        onClose={() => setIsQuitModalOpen(false)}
        onAppExited={(summary) => setExitedSummary(summary)}
      />

      {/* Écran de fermeture sécurisée (pour navigateurs / PWA où window.close est bloqué) */}
      {exitedSummary && (
        <div className="fixed inset-0 z-[130] bg-slate-950 flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-slate-900 border border-emerald-500/40 rounded-2xl p-6 text-center space-y-4 shadow-2xl">
            <div className="w-14 h-14 rounded-2xl bg-emerald-500/20 border border-emerald-500/40 text-emerald-400 flex items-center justify-center mx-auto">
              <CheckCircle2 size={30} />
            </div>
            <div className="space-y-1">
              <h2 className="text-base font-black text-white uppercase tracking-wide">
                Application Sauvegardée &amp; Fermée
              </h2>
              <p className="text-xs text-slate-300">
                Toutes vos données ont été sauvegardées en toute sécurité à{' '}
                <strong className="text-emerald-400 font-mono">{exitedSummary.savedAt}</strong>.
              </p>
            </div>

            <div className="p-3 bg-slate-950 rounded-xl border border-slate-800 text-[11px] text-slate-300 space-y-1.5 text-left">
              <div className="flex items-center gap-1.5 font-bold text-emerald-300">
                <ShieldCheck size={14} />
                <span>Résumé enregistré sur l&apos;appareil :</span>
              </div>
              <div className="text-slate-400">
                {exitedSummary.counts.products} articles · {exitedSummary.counts.clients} clients ·{' '}
                {exitedSummary.counts.orders} commandes · {exitedSummary.counts.invoices} factures ·{' '}
                {exitedSummary.counts.payments} règlements
              </div>
              {exitedSummary.backupFileSavedPath && (
                <div className="text-emerald-300 font-medium">
                  Fichier Back Up : {exitedSummary.backupFileSavedPath}
                </div>
              )}
              {exitedSummary.syncedToCloud && (
                <div className="text-sky-300 font-medium">
                  Synchronisation Google Cloud terminée.
                </div>
              )}
              {exitedSummary.cloudPending && (
                <div className="text-amber-300 font-medium">
                  Copie locale sécurisée (envoi Cloud reprendra à la prochaine connexion).
                </div>
              )}
            </div>

            <p className="text-[11px] text-slate-400">
              Vous pouvez maintenant fermer cet onglet ou cette fenêtre en toute tranquillité.
            </p>

            <button
              onClick={() => setExitedSummary(null)}
              className="w-full py-2.5 px-4 bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-xs uppercase tracking-wider rounded-xl flex items-center justify-center gap-2 cursor-pointer"
            >
              <RotateCcw size={15} />
              <span>Rouvrir l&apos;application</span>
            </button>

            <div className="pt-2 border-t border-slate-800 text-[10px] font-mono text-slate-400">
              {APP_VERSION_LABEL}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <AppProvider>
        <PDAAppContent />
      </AppProvider>
    </ErrorBoundary>
  );
}
