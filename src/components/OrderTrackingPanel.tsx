import {
  ArrowLeft,
  CheckCircle2,
  Clock,
  MapPin,
  Package,
  RefreshCw,
  ShieldCheck,
  Truck,
  XCircle,
} from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import type { Order } from '../types/marketplace';
import {
  ORDER_STATUS_LABELS,
  buildOrderTrackingSummary,
  canCancelOrder,
  formatINR,
} from '../utils/commerce';
import { ProductImage } from './ProductImage';

interface OrderTrackingPanelProps {
  order: Order;
  refreshing: boolean;
  onBack: () => void;
  onRefresh: (orderId: string) => Promise<void>;
  onCancelOrder: (orderId: string) => Promise<void>;
}

function formatDateTimeIN(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

export function OrderTrackingPanel({
  order,
  refreshing,
  onBack,
  onRefresh,
  onCancelOrder,
}: OrderTrackingPanelProps) {
  const [confirmCancel, setConfirmCancel] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const summary = buildOrderTrackingSummary(order);

  const historyReverse = [...(order.statusHistory || [])].reverse();

  async function submitCancel() {
    setCancelling(true);
    try {
      await onCancelOrder(order.id);
      setConfirmCancel(false);
    } finally {
      setCancelling(false);
    }
  }

  return (
    <section aria-label={`Order tracking for ${order.orderNumber}`} className="space-y-5">
      {/* Top Action Header */}
      <div className="bg-white border border-[#E4DFD3] rounded-lg p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#122D2B] hover:text-[#B58E44]"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Back to All Orders
          </button>
          <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
            <h2 className="text-lg font-bold text-slate-900 font-mono-num">
              {order.orderNumber}
            </h2>
            <span className="text-xs text-slate-500">
              Placed {formatDateTimeIN(order.createdAt)}
            </span>
          </div>
          <p className="text-xs text-slate-500 font-mono-num">
            Tracking Ref: {summary.shipmentRef} <span aria-hidden="true">·</span> {summary.deliveryTierLabel}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            disabled={refreshing}
            onClick={() => onRefresh(order.id)}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold border border-[#E4DFD3] text-slate-700 rounded-md hover:bg-slate-50 disabled:opacity-60"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} />
            {refreshing ? 'Refreshing...' : 'Refresh Status'}
          </button>

          {canCancelOrder(order.status) && !confirmCancel && (
            <button
              type="button"
              onClick={() => setConfirmCancel(true)}
              className="px-3 py-2 text-xs font-semibold border border-rose-200 text-rose-700 rounded-md hover:bg-rose-50"
            >
              Cancel Order
            </button>
          )}
        </div>
      </div>

      {/* Inline Cancel Confirmation */}
      {confirmCancel && canCancelOrder(order.status) && (
        <div className="bg-rose-50 border border-rose-200 rounded-lg p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="text-xs text-rose-900 space-y-0.5">
            <p className="font-bold">Cancel simulated order {order.orderNumber}?</p>
            <p className="text-rose-800">
              This will immediately restore all reserved stock quantities back to the catalog.
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              disabled={cancelling}
              onClick={submitCancel}
              className="px-3.5 py-2 text-xs font-semibold bg-rose-700 text-white rounded-md hover:bg-rose-800 disabled:opacity-60"
            >
              {cancelling ? 'Cancelling...' : 'Confirm Cancellation'}
            </button>
            <button
              type="button"
              disabled={cancelling}
              onClick={() => setConfirmCancel(false)}
              className="px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-white rounded-md"
            >
              Keep Order
            </button>
          </div>
        </div>
      )}

      {/* Delivery Progress Card */}
      <div className="bg-white border border-[#E4DFD3] rounded-lg p-5 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-100">
          <div className="flex items-start gap-3">
            <div
              className={`p-2.5 rounded-lg shrink-0 ${
                summary.isCancelled
                  ? 'bg-rose-50 text-rose-700'
                  : summary.isDelivered
                    ? 'bg-emerald-50 text-emerald-700'
                    : 'bg-[#F2EFE7] text-[#122D2B]'
              }`}
            >
              {summary.isCancelled ? (
                <XCircle className="w-5 h-5" />
              ) : summary.isDelivered ? (
                <CheckCircle2 className="w-5 h-5" />
              ) : (
                <Truck className="w-5 h-5" />
              )}
            </div>
            <div>
              <p className="text-xs font-semibold text-slate-500">Current Delivery Status</p>
              <h3 className="text-base sm:text-lg font-bold text-slate-900">
                {summary.currentStatusLabel}
              </h3>
              <p className="text-xs text-slate-600 mt-0.5">{summary.estimatedDeliveryText}</p>
            </div>
          </div>

          <div className="text-left sm:text-right">
            <p className="text-xs text-slate-500">Order Progress</p>
            <p className="text-sm font-bold text-slate-900 font-mono-num">
              {summary.isCancelled
                ? 'Cancelled'
                : `Step ${summary.currentStepNumber} of ${summary.totalSteps} (${summary.progressPercent}%)`}
            </p>
          </div>
        </div>

        {/* Visual Progress Bar + Stage Columns */}
        <div className="space-y-4">
          <div
            className="w-full h-2 bg-slate-100 rounded-full overflow-hidden"
            role="progressbar"
            aria-valuenow={summary.progressPercent}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label="Order fulfillment progress"
          >
            <div
              className={`h-full transition-all duration-300 ${
                summary.isCancelled
                  ? 'bg-rose-600'
                  : summary.isDelivered
                    ? 'bg-emerald-600'
                    : 'bg-[#122D2B]'
              }`}
              style={{ width: `${summary.progressPercent}%` }}
            />
          </div>

          <ol className="grid grid-cols-1 sm:grid-cols-5 gap-3" aria-label="Delivery stages">
            {summary.milestones.map((m) => {
              const isDone = m.state === 'completed';
              const isCurrent = m.state === 'current';
              const isCancelledStep = m.state === 'cancelled';

              return (
                <li
                  key={m.status}
                  aria-current={isCurrent ? 'step' : undefined}
                  className={`rounded-md border p-3 transition-colors ${
                    isCancelledStep
                      ? 'border-rose-200 bg-rose-50/70'
                      : isCurrent
                        ? 'border-[#C9A45D] bg-[#F2EFE7]/75'
                        : isDone
                          ? 'border-emerald-200 bg-emerald-50/40'
                          : 'border-[#E4DFD3] bg-[#F8F6EF]/60'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={`text-xs font-bold ${
                        isCancelledStep
                          ? 'text-rose-800'
                          : isCurrent
                            ? 'text-[#122D2B]'
                            : isDone
                              ? 'text-emerald-800'
                              : 'text-slate-500'
                      }`}
                    >
                      {m.label}
                    </span>
                    {isCancelledStep ? (
                      <XCircle className="w-3.5 h-3.5 text-rose-600 shrink-0" />
                    ) : isDone ? (
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
                    ) : isCurrent ? (
                      <Truck className="w-3.5 h-3.5 text-[#122D2B] shrink-0" />
                    ) : (
                      <Clock className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                    )}
                  </div>
                  <p className="mt-1 text-[11px] text-slate-600 line-clamp-2">{m.description}</p>
                  <p className="mt-1.5 text-[10px] font-mono-num text-slate-400">
                    {m.timestamp
                      ? formatDateTimeIN(m.timestamp)
                      : isDone
                        ? 'Completed'
                        : 'Pending'}
                  </p>
                </li>
              );
            })}
          </ol>
        </div>
      </div>

      {/* Detailed Activity Timeline + Address & Summary */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Chronological Status History */}
        <div className="lg:col-span-7 bg-white border border-[#E4DFD3] rounded-lg p-5 space-y-4">
          <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-100">
            <h3 className="text-sm font-bold text-slate-900">Delivery &amp; Activity Timeline</h3>
            <span className="text-[11px] font-mono-num text-slate-500">
              {historyReverse.length} recorded {historyReverse.length === 1 ? 'update' : 'updates'}
            </span>
          </div>

          <ol className="relative pl-5 space-y-5 before:content-[''] before:absolute before:left-[7px] before:top-2 before:bottom-2 before:w-px before:bg-slate-200">
            {historyReverse.map((ev, index) => {
              const isLatest = index === 0;
              const isCancelEv = ev.status === 'cancelled';
              return (
                <li key={`${ev.status}-${ev.timestamp}-${index}`} className="relative">
                  <span
                    aria-hidden="true"
                    className={`absolute -left-5 top-1 w-3.5 h-3.5 rounded-full border-2 border-white ${
                      isCancelEv
                        ? 'bg-rose-600'
                        : isLatest
                          ? 'bg-[#122D2B] ring-2 ring-[#C9A45D]/40'
                          : 'bg-emerald-600'
                    }`}
                  />
                  <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5">
                    <p className="text-xs font-bold text-slate-900">
                      {ORDER_STATUS_LABELS[ev.status] || ev.status}
                    </p>
                    <time className="text-[11px] font-mono-num text-slate-500">
                      {formatDateTimeIN(ev.timestamp)}
                    </time>
                  </div>
                  <p className="mt-0.5 text-xs text-slate-600">{ev.note}</p>
                  {ev.actorName && (
                    <p className="mt-0.5 text-[11px] text-slate-400">
                      Updated by {ev.actorName}
                    </p>
                  )}
                </li>
              );
            })}
          </ol>

          <p className="pt-3 border-t border-slate-100 text-[11px] text-slate-500 flex items-center gap-1.5">
            <ShieldCheck className="w-3.5 h-3.5 text-slate-400 shrink-0" />
            Simulated delivery tracking timeline — order status updates sync here live.
          </p>
        </div>

        {/* Shipping Address + Order Totals */}
        <div className="lg:col-span-5 space-y-5">
          <div className="bg-white border border-[#E4DFD3] rounded-lg p-5 space-y-2.5">
            <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2 pb-2 border-b border-slate-100">
              <MapPin className="w-4 h-4 text-[#122D2B]" />
              Delivery Address Snapshot
            </h3>
            <div className="text-xs text-slate-600 space-y-1">
              <p className="font-bold text-slate-900">
                {order.addressSnapshot.fullName}{' '}
                <span className="font-normal text-slate-500">({order.addressSnapshot.label})</span>
              </p>
              <p>
                {order.addressSnapshot.line1}
                {order.addressSnapshot.line2 ? `, ${order.addressSnapshot.line2}` : ''}
              </p>
              <p>
                {order.addressSnapshot.city}, {order.addressSnapshot.state} —{' '}
                <span className="font-mono-num">{order.addressSnapshot.pincode}</span>
              </p>
              <p className="font-mono-num text-slate-700 pt-0.5">
                Phone: {order.addressSnapshot.phone}
              </p>
              {order.notes && (
                <p className="mt-2 pt-2 border-t border-slate-100 text-slate-600">
                  <span className="font-semibold text-slate-800">Delivery Note:</span> {order.notes}
                </p>
              )}
            </div>
          </div>

          <div className="bg-white border border-[#E4DFD3] rounded-lg p-5 space-y-3">
            <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2 pb-2 border-b border-slate-100">
              <Package className="w-4 h-4 text-[#122D2B]" />
              Shipment Items ({order.items.length})
            </h3>
            <div className="divide-y divide-slate-100">
              {order.items.map((item) => (
                <div key={item.productId} className="py-2.5 flex items-center gap-3 text-xs">
                  <Link
                    to={`/product/${item.slug}`}
                    className="w-12 shrink-0 rounded overflow-hidden border border-[#E4DFD3]"
                  >
                    <ProductImage src={item.imageUrl} alt={item.title} />
                  </Link>
                  <div className="flex-1 min-w-0">
                    <Link
                      to={`/product/${item.slug}`}
                      className="font-semibold text-slate-900 hover:text-[#122D2B] line-clamp-1"
                    >
                      {item.title}
                    </Link>
                    <p className="text-slate-500 font-mono-num">
                      {item.sku} · Qty {item.quantity} × {formatINR(item.unitPrice)}
                    </p>
                  </div>
                  <span className="font-mono-num font-bold text-slate-900 shrink-0">
                    {formatINR(item.lineTotal)}
                  </span>
                </div>
              ))}
            </div>

            <dl className="pt-3 border-t border-slate-100 space-y-1.5 text-xs">
              <div className="flex justify-between text-slate-600">
                <dt>Items Subtotal</dt>
                <dd className="font-mono-num">{formatINR(order.subtotal)}</dd>
              </div>
              <div className="flex justify-between text-slate-600">
                <dt>Delivery Fee</dt>
                <dd className="font-mono-num">
                  {order.deliveryFee === 0 ? 'Free' : formatINR(order.deliveryFee)}
                </dd>
              </div>
              <div className="flex justify-between text-sm font-bold text-slate-900 pt-2 border-t border-slate-100">
                <dt>Total (Simulated Payment)</dt>
                <dd className="font-mono-num">{formatINR(order.total)}</dd>
              </div>
            </dl>
          </div>
        </div>
      </div>
    </section>
  );
}
