import React, { useMemo, useState } from 'react';
import {
  Bot,
  Cloud,
  Crown,
  ExternalLink,
  Loader2,
  Palette,
  RefreshCw,
  ShoppingCart,
  Smartphone,
  TrendingUp,
  Video,
  Zap
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { CloudSkuId, RazorpayPaymentLink } from '../../types';
import { requestCloudSkuPurchase } from '../../lib/firestoreService';
import { resolveEntitlements, hasSku, entitlementSummary, skuNextRenewal } from '../../lib/entitlements';
import { usageBoard, estimatedMonthlyCloudCost, skuGrantLabel, storeCatalog } from '../../lib/cloudStore';
import { ConsoleCard, StatusChip } from '../ui';

interface AdminSubscriptionModuleProps {
  paymentLinks: RazorpayPaymentLink[];
}

export const AdminSubscriptionModule: React.FC<AdminSubscriptionModuleProps> = ({ paymentLinks }) => {
  const { currentOrg, showToast } = useApp();
  const [rzpBusy, setRzpBusy] = useState(false);

  const ent = useMemo(() => resolveEntitlements(currentOrg), [currentOrg]);
  const board = useMemo(() => usageBoard(ent, currentOrg?.usage), [ent, currentOrg?.usage]);
  const monthlyCloudCost = useMemo(() => estimatedMonthlyCloudCost(ent), [ent]);
  const skuPurchaseLinks = paymentLinks.filter(l => l.notes?.sku);

  const skuIcon = (id: string) => {
    const cls = 'w-4 h-4';
    switch (id) {
      case 'media': return <Cloud className={`${cls} text-[#AB47BC]`} />;
      case 'messaging': return <Zap className={`${cls} text-[var(--fb-primary)]`} />;
      case 'growth': return <TrendingUp className={`${cls} text-[#188038]`} />;
      case 'brand': return <Palette className={`${cls} text-[#F9AB00]`} />;
      case 'app': return <Smartphone className={`${cls} text-[#188038]`} />;
      case 'video': return <Video className={`${cls} text-[#E8710A]`} />;
      case 'ai': return <Bot className={`${cls} text-[#9334E6]`} />;
      default: return <Crown className={`${cls} text-[#B06000]`} />;
    }
  };

  const handleBuySku = async (skuId: CloudSkuId) => {
    if (rzpBusy || !currentOrg?.id) return;
    setRzpBusy(true);
    try {
      await requestCloudSkuPurchase(currentOrg.id, skuId, {
        customerName: currentOrg.ownerName
      });
      showToast('SKU purchase queued — the payment link goes live once Cloud Billing is enabled.', 'success');
    } catch (error) {
      showToast(error instanceof Error ? error.message : 'Could not queue the purchase.', 'error');
    } finally {
      setRzpBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <ConsoleCard
        title="VidyaOS Cloud Plan"
        subtitle="Free core ERP — pay only for the cloud services you use"
        action={
          <div className="flex items-center gap-2">
            <StatusChip
              label={ent.period === 'free' ? 'FREE TIER' : 'CLOUD ACTIVE'}
              variant={ent.period === 'free' ? 'neutral' : 'warning'}
              size="xs"
            />
            <StatusChip
              label={ent.skus.length === 0 ? 'NO SKUS' : `${ent.skus.length} SKU${ent.skus.length === 1 ? '' : 'S'}`}
              variant="success"
              size="xs"
            />
          </div>
        }
      >
        <div className="p-4 rounded-xl border border-[#DADCE0] dark:border-[#3C4043] bg-[#F8F9FA] dark:bg-[#282A2C] space-y-4 text-xs">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-[#DADCE0]/60 dark:border-[#3C4043] pb-3">
            <div>
              <div className="font-semibold text-sm text-[#202124] dark:text-[#E8EAED]">
                {currentOrg.name} — Cloud usage & cost guardrail
              </div>
              <div className="text-[11px] text-[#5F6368] dark:text-[#9AA0A6] mt-0.5">
                Metered monthly; the queue writer hard-stops at each cap.
              </div>
            </div>
            <div className="text-right">
              <div className={`text-lg font-bold ${monthlyCloudCost > 0 ? 'text-[#E65100] dark:text-[#FFCA28]' : 'text-[#188038] dark:text-[#81C995]'}`}>
                {monthlyCloudCost > 0 ? `₹${monthlyCloudCost.toLocaleString('en-IN')}` : 'FREE'}
                <span className="text-xs font-normal text-[#5F6368] dark:text-[#9AA0A6]">/month est.</span>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            {board.map(row => (
              <div key={row.key}>
                <span className="text-[#5F6368] dark:text-[#9AA0A6]">{row.label}:</span>
                <div className="text-base font-bold text-[#202124] dark:text-[#E8EAED] mt-0.5">
                  {row.usedLabel}{' '}
                  <span className="text-[11px] font-medium text-[#5F6368] dark:text-[#9AA0A6]">
                    / {row.quotaLabel}
                  </span>
                </div>
                <div className="w-full bg-[#E8EAED] dark:bg-[#3C4043] h-1.5 rounded-full overflow-hidden mt-1.5">
                  <div
                    className={`h-full rounded-full transition-all ${
                      row.tone === 'over'
                        ? 'bg-[#D93025]'
                        : row.tone === 'warn'
                          ? 'bg-[#F9AB00]'
                          : row.tone === 'empty'
                            ? 'bg-[#9AA0A6]/40'
                            : 'bg-[var(--fb-primary)]'
                    }`}
                    style={{ width: `${row.tone === 'empty' ? 4 : Math.max(row.pct, 0)}%` }}
                  />
                </div>
                <div
                  className={`text-[10px] mt-1 font-medium ${
                    row.tone === 'over'
                      ? 'text-[#D93025]'
                      : row.tone === 'warn'
                        ? 'text-[#E8710A]'
                        : 'text-[#5F6368] dark:text-[#9AA0A6]'
                  }`}
                >
                  {row.note}
                </div>
              </div>
            ))}
          </div>

          <div className="flex flex-wrap gap-1.5 pt-1">
            {entitlementSummary(ent).map(line => (
              <span
                key={line}
                className="text-[10px] px-2 py-1 rounded-full bg-white dark:bg-[#1E1F20] border border-[#DADCE0] dark:border-[#3C4043] text-[#5F6368] dark:text-[#9AA0A6]"
              >
                {line}
              </span>
            ))}
          </div>
        </div>
      </ConsoleCard>

      {/* Cloud Store */}
      <div className="space-y-3">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h3 className="font-google-sans font-bold text-sm text-[#202124] dark:text-[#E8EAED]">
              Cloud Store
            </h3>
            <p className="text-[11px] text-[#5F6368] dark:text-[#9AA0A6] mt-0.5">
              The core ERP is free forever. Add a cloud service only when you need it — billed
              via a Razorpay link, auto-granted once the payment clears.
            </p>
          </div>
          <span className="text-[10px] font-semibold text-[#5F6368] dark:text-[#9AA0A6] whitespace-nowrap">
            {ent.skus.length} active
          </span>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {storeCatalog().map(sku => {
            const owned = hasSku(ent, sku.id);
            const renewsAt = skuNextRenewal(ent, sku.id);
            const wasGranted = !!ent.skuMeta?.[sku.id]?.renewsAt;
            const purchase = skuPurchaseLinks.find(l => l.notes?.sku === sku.id);
            const renewsLabel = renewsAt
              ? new Date(renewsAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })
              : null;
            return (
              <div
                key={sku.id}
                className={`rounded-2xl p-5 border flex flex-col justify-between space-y-4 transition ${
                  owned
                    ? 'border-2 border-[#188038]/50 bg-[#E6F4EA]/20 dark:bg-[#188038]/10 shadow-md'
                    : wasGranted
                      ? 'border-2 border-[#D93025]/40 bg-[#FCE8E6]/15 dark:bg-[#D93025]/10'
                      : 'border-[#DADCE0] dark:border-[#3C4043] bg-white dark:bg-[#1E1F20]'
                }`}
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <div className="w-9 h-9 rounded-xl bg-black/[0.04] dark:bg-white/[0.06] border border-black/[0.06] dark:border-white/[0.08] flex items-center justify-center">
                      {skuIcon(sku.id)}
                    </div>
                    {owned ? (
                      <StatusChip label={renewsLabel ? `RENEWS ${renewsLabel}` : 'ACTIVE'} variant="success" size="xs" />
                    ) : wasGranted ? (
                      <StatusChip label="EXPIRED" variant="error" size="xs" />
                    ) : null}
                  </div>

                  <div>
                    <div className="font-bold text-xs uppercase tracking-wider text-[#5F6368] dark:text-[#9AA0A6]">
                      {sku.name}
                    </div>
                    <p className="text-[11px] text-[#5F6368] dark:text-[#9AA0A6] mt-0.5 leading-relaxed">
                      {sku.tagline}
                    </p>
                  </div>

                  <div className="text-2xl font-bold font-google-sans text-[#202124] dark:text-white">
                    ₹{sku.priceMonthly.toLocaleString('en-IN')}
                    <span className="text-xs font-normal text-[#5F6368] dark:text-[#9AA0A6]">/month</span>
                  </div>

                  <div className="text-[11px] text-[#5F6368] dark:text-[#9AA0A6] bg-slate-50 dark:bg-[#282A2C] p-2.5 rounded-xl border border-[#DADCE0]/60 dark:border-[#3C4043]/60">
                    {skuGrantLabel(sku)}
                  </div>
                </div>

                <div>
                  {owned ? (
                    <div className="w-full text-center py-2 px-3 rounded-xl bg-[#E6F4EA] dark:bg-[#188038]/20 text-[#188038] dark:text-[#81C995] font-bold text-xs">
                      {renewsLabel ? `Included · renews ${renewsLabel}` : 'Included in your plan'}
                    </div>
                  ) : wasGranted ? (
                    <button
                      type="button"
                      onClick={() => void handleBuySku(sku.id)}
                      disabled={rzpBusy}
                      className="w-full py-2 bg-[#D93025] hover:bg-[#B3261E] text-white rounded-xl text-xs font-bold transition flex items-center justify-center space-x-1.5 shadow-md shadow-red-700/20 disabled:opacity-50 cursor-pointer"
                    >
                      {rzpBusy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <RefreshCw className="w-3.5 h-3.5" />}
                      <span>Renew ₹{sku.priceMonthly.toLocaleString('en-IN')}/mo</span>
                    </button>
                  ) : purchase?.url ? (
                    <a
                      href={purchase.url}
                      target="_blank"
                      rel="noreferrer"
                      className="w-full py-2 bg-[var(--fb-primary)] hover:bg-[var(--fb-primary-hover)] text-white rounded-xl text-xs font-bold transition flex items-center justify-center space-x-1.5 shadow-md shadow-indigo-700/20 cursor-pointer"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                      <span>Pay ₹{(purchase.amount || sku.priceMonthly).toLocaleString('en-IN')} via link</span>
                    </a>
                  ) : (
                    <button
                      type="button"
                      onClick={() => void handleBuySku(sku.id)}
                      disabled={rzpBusy}
                      className="w-full py-2 border border-[var(--fb-primary)]/40 text-[var(--fb-primary)] dark:text-[var(--fb-primary-light)] rounded-xl text-xs font-bold transition hover:bg-[var(--fb-primary)]/10 disabled:opacity-50 flex items-center justify-center space-x-1.5 cursor-pointer"
                    >
                      {rzpBusy ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <ShoppingCart className="w-3.5 h-3.5" />
                      )}
                      <span>Add {sku.name.replace(' Cloud', '').replace(' Credits', '')}</span>
                    </button>
                  )}
                  {!owned && purchase && !purchase.url && (
                    <p className="text-[10px] text-center text-[#5F6368] dark:text-[#9AA0A6] mt-1.5 leading-relaxed">
                      Purchase queued — the link goes live once Cloud Billing is enabled.
                    </p>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
