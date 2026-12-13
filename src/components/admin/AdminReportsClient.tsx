'use client';

import React, { useState, useEffect, useCallback } from 'react';
import {
  Download,
  Printer,
  CheckCircle2,
  FileSpreadsheet,
  RefreshCw,
} from 'lucide-react';
import { BRAND } from '@/lib/constants';
import { formatPrice, formatDate } from '@/lib/utils';

const CHANNEL_LABELS: Record<string, string> = {
  WEBSITE: 'Website',
  WHATSAPP: 'WhatsApp',
  PHONE_CALL: 'Phone Call',
  WALK_IN: 'Walk-in Shop',
  MANUAL_ADMIN: 'Manual Admin',
};

export default function AdminReportsClient() {
  const [preset, setPreset] = useState('30d');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [orderSource, setOrderSource] = useState('ALL');
  const [paymentMethod, setPaymentMethod] = useState('ALL');
  const [paymentStatus, setPaymentStatus] = useState('ALL');
  const [status, setStatus] = useState('ALL');
  const [loading, setLoading] = useState(true);
  const [report, setReport] = useState<any>(null);

  const loadReport = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams({
        preset,
        orderSource,
        paymentMethod,
        paymentStatus,
        status,
        ...(fromDate ? { from: fromDate } : {}),
        ...(toDate ? { to: toDate } : {}),
      });
      const res = await fetch(`/api/admin/reports?${qs.toString()}`);
      const data = await res.json();
      if (data.success) setReport(data);
    } finally {
      setLoading(false);
    }
  }, [preset, fromDate, toDate, orderSource, paymentMethod, paymentStatus, status]);

  useEffect(() => {
    loadReport();
  }, [loadReport]);

  const exportCsv = (asExcel = false) => {
    if (!report?.orders) return;
    const headers = [
      'Order Number',
      'Invoice Number',
      'Date',
      'Channel',
      'Customer Name',
      'Mobile',
      'Status',
      'Payment Method',
      'Payment Status',
      'Subtotal (INR)',
      'Discount (INR)',
      'Shipping (INR)',
      'Tax Included (INR)',
      'Grand Total (INR)',
      'Amount Paid (INR)',
      'Refunded (INR)',
      'Outstanding (INR)',
    ];
    const sep = asExcel ? '\t' : ',';
    const esc = (v: any) => `"${String(v ?? '').replace(/"/g, '""')}"`;

    const rows = report.orders.map((o: any) => {
      const bal = Math.max(0, Math.round(((o.totalAmount || 0) - (o.amountPaid || 0)) * 100) / 100);
      return [
        o.orderNumber,
        o.invoiceNumber || '',
        new Date(o.createdAt).toISOString().slice(0, 10),
        o.orderSource,
        o.customerName,
        o.phone,
        o.status,
        o.paymentMethod,
        o.paymentStatus,
        o.subtotal,
        o.discount,
        o.shippingFee,
        o.taxAmount,
        o.totalAmount,
        o.amountPaid,
        o.amountRefunded,
        bal,
      ]
        .map(esc)
        .join(sep);
    });

    const content = '\uFEFF' + [headers.map(esc).join(sep), ...rows].join('\n');
    const blob = new Blob([content], {
      type: asExcel ? 'application/vnd.ms-excel;charset=utf-8;' : 'text/csv;charset=utf-8;',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `little-cuckoo-sales-${preset}.${asExcel ? 'xls' : 'csv'}`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const s = report?.summary;
  const gst = report?.gst;

  return (
    <div className="space-y-6 max-w-7xl">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 print:hidden">
        <div>
          <span className="text-xs font-bold text-strawberry-500 uppercase tracking-widest">
            Live Database Analytics &amp; Tax Ledger
          </span>
          <h1 className="font-serif text-2xl sm:text-3xl text-charcoal-700">
            Sales, Channel &amp; GST Reports
          </h1>
          <p className="text-xs text-cocoa-500">
            Real-time database reporting across Website, WhatsApp, Phone Call, Walk-in Shop &amp; Manual Admin channels.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={loadReport}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full border border-cocoa-500/20 text-xs font-bold text-charcoal-700 hover:bg-vanilla-100 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full border border-cocoa-500/20 text-xs font-bold text-cocoa-700 hover:bg-vanilla-200 cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>Print / Save PDF</span>
          </button>
          <button
            type="button"
            onClick={() => exportCsv(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-white border border-cocoa-500/20 text-xs font-bold text-charcoal-700 hover:bg-vanilla-100 cursor-pointer"
          >
            <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-600" />
            <span>Excel (.xls)</span>
          </button>
          <button
            type="button"
            onClick={() => exportCsv(false)}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-strawberry-400 hover:bg-strawberry-500 text-white font-bold text-xs shadow-pill cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Download CSV</span>
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="bg-white p-4 rounded-3xl border border-cocoa-500/10 shadow-soft space-y-3 text-xs print:hidden">
        <div className="flex flex-wrap gap-1.5">
          {[
            { id: 'today', label: 'Today' },
            { id: 'yesterday', label: 'Yesterday' },
            { id: '7d', label: 'Last 7 Days' },
            { id: '30d', label: 'Last 30 Days' },
            { id: 'this_month', label: 'This Month' },
            { id: 'all', label: 'All Time' },
            { id: 'custom', label: 'Custom Range' },
          ].map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => setPreset(p.id)}
              className={`px-3 py-1.5 rounded-full font-bold border cursor-pointer ${
                preset === p.id
                  ? 'bg-charcoal-700 text-white border-charcoal-700'
                  : 'bg-vanilla-50 text-charcoal-700 border-cocoa-500/15'
              }`}
            >
              {p.label}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-2.5">
          {preset === 'custom' && (
            <>
              <input
                type="date"
                value={fromDate}
                onChange={(e) => setFromDate(e.target.value)}
                className="px-3 py-2 rounded-xl border border-cocoa-500/20"
              />
              <input
                type="date"
                value={toDate}
                onChange={(e) => setToDate(e.target.value)}
                className="px-3 py-2 rounded-xl border border-cocoa-500/20"
              />
            </>
          )}
          <select value={orderSource} onChange={(e) => setOrderSource(e.target.value)} className="px-3 py-2 rounded-xl border border-cocoa-500/20 bg-white">
            <option value="ALL">All Order Sources</option>
            <option value="WEBSITE">Website</option>
            <option value="WHATSAPP">WhatsApp</option>
            <option value="PHONE_CALL">Phone Call</option>
            <option value="WALK_IN">Walk-in Shop</option>
            <option value="MANUAL_ADMIN">Manual Admin</option>
          </select>
          <select value={paymentMethod} onChange={(e) => setPaymentMethod(e.target.value)} className="px-3 py-2 rounded-xl border border-cocoa-500/20 bg-white">
            <option value="ALL">All Payment Methods</option>
            <option value="COD">COD</option>
            <option value="CASH">Cash</option>
            <option value="MANUAL_UPI">UPI Manual</option>
            <option value="BANK_TRANSFER">Bank Transfer</option>
            <option value="SHOP_CARD">Shop Card</option>
            <option value="RAZORPAY">Razorpay</option>
            <option value="WHATSAPP">WhatsApp</option>
          </select>
          <select value={paymentStatus} onChange={(e) => setPaymentStatus(e.target.value)} className="px-3 py-2 rounded-xl border border-cocoa-500/20 bg-white">
            <option value="ALL">All Payment Statuses</option>
            <option value="PAID">Paid</option>
            <option value="PARTIALLY_PAID">Partially Paid</option>
            <option value="UNPAID">Unpaid</option>
            <option value="REFUNDED">Refunded</option>
          </select>
          <select value={status} onChange={(e) => setStatus(e.target.value)} className="px-3 py-2 rounded-xl border border-cocoa-500/20 bg-white">
            <option value="ALL">All Fulfillment Statuses</option>
            <option value="CONFIRMED">Confirmed</option>
            <option value="PROCESSING">Processing</option>
            <option value="SHIPPED">Shipped</option>
            <option value="DELIVERED">Delivered</option>
            <option value="CANCELLED">Cancelled</option>
            <option value="RETURNED">Returned</option>
          </select>
        </div>
      </div>

      {/* KPI Financial Distinctions */}
      {s && (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
          <StatCard label="Total Orders" value={String(s.totalOrders)} sub={`${s.confirmedOrders} confirmed • ${s.pendingOrders} pending • ${s.cancelledOrders} cancelled`} />
          <StatCard label="Gross Order Value" value={formatPrice(s.grossOrderValue)} sub="All non-draft orders incl. cancelled" />
          <StatCard label="Net Sales" value={formatPrice(s.netSales)} sub="Excludes Cancelled, Returned & Drafts" highlight="text-strawberry-600" />
          <StatCard label="Payments Received" value={formatPrice(s.paymentsReceived)} sub={`Refunds: ${formatPrice(s.refundsTotal)}`} highlight="text-emerald-700" />
          <StatCard label="Outstanding Balance" value={formatPrice(s.outstandingPayments)} sub="Pending receivables on active orders" highlight="text-amber-700" />
        </div>
      )}

      {/* Channel Analytics Breakdown */}
      {report?.channelBreakdown && (
        <div className="bg-white p-5 rounded-3xl border border-cocoa-500/10 shadow-soft space-y-3">
          <h2 className="font-serif text-lg text-charcoal-700">Order Source Analytics (Unified Channels)</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 text-xs">
            {report.channelBreakdown.map((ch: any) => (
              <div key={ch.source} className="p-3.5 rounded-2xl bg-vanilla-50 border border-cocoa-500/10 space-y-1">
                <p className="font-bold text-charcoal-700">{CHANNEL_LABELS[ch.source] || ch.source}</p>
                <p className="text-lg font-bold text-strawberry-600">{formatPrice(ch.netSales)}</p>
                <p className="text-[11px] text-cocoa-500">{ch.orders} order(s)</p>
                <p className="text-[11px] text-emerald-700">Paid: {formatPrice(ch.paid)}</p>
                <p className="text-[11px] text-amber-700">Due: {formatPrice(ch.outstanding)}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Top Products + Low Stock */}
      {report && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="bg-white p-5 rounded-3xl border border-cocoa-500/10 shadow-soft space-y-3 text-xs">
            <h2 className="font-serif text-lg text-charcoal-700">Top-Selling Products (Net Active)</h2>
            {report.topSellingProducts.length > 0 ? (
              <div className="divide-y divide-cocoa-500/10">
                {report.topSellingProducts.map((p: any) => (
                  <div key={p.productId} className="py-2 flex items-center justify-between">
                    <div>
                      <p className="font-bold text-charcoal-700">{p.title}</p>
                      <p className="text-[11px] text-cocoa-400">SKU: {p.sku} • {p.qty} units sold</p>
                    </div>
                    <strong className="text-charcoal-700">{formatPrice(p.revenue)}</strong>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-cocoa-400">No active sales found in selected range.</p>
            )}
          </div>

          <div className="bg-white p-5 rounded-3xl border border-cocoa-500/10 shadow-soft space-y-3 text-xs">
            <h2 className="font-serif text-lg text-charcoal-700">Low-Stock Variants (≤ 10 Units)</h2>
            {report.lowStockVariants.length > 0 ? (
              <div className="divide-y divide-cocoa-500/10">
                {report.lowStockVariants.map((v: any) => (
                  <div key={v.id} className="py-2 flex items-center justify-between">
                    <div>
                      <p className="font-bold text-charcoal-700">{v.product?.title}</p>
                      <p className="text-[11px] text-cocoa-400">{v.size} • {v.colorName} • {v.sku}</p>
                    </div>
                    <span className={`px-2 py-0.5 rounded font-bold ${v.stock <= 3 ? 'bg-rose-100 text-rose-700' : 'bg-amber-100 text-amber-800'}`}>
                      {v.stock} left
                    </span>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-cocoa-400">All variants healthy above threshold.</p>
            )}
          </div>
        </div>
      )}

      {/* Legal Entity Card */}
      <div className="p-5 rounded-3xl bg-vanilla-200/80 border border-cocoa-500/10 flex flex-col sm:flex-row sm:items-center justify-between gap-4 text-xs">
        <div>
          <p className="font-bold text-charcoal-700 text-sm">{BRAND.legalName} (Little Cuckoo)</p>
          <p className="text-cocoa-500">Proprietor: {BRAND.proprietor}</p>
          <p className="text-cocoa-500">
            {BRAND.address.line1}, {BRAND.address.road}, {BRAND.address.city}, {BRAND.address.state} - {BRAND.address.pincode}
          </p>
        </div>
        <div className="space-y-1 sm:text-right sm:border-l sm:border-cocoa-500/10 sm:pl-6">
          <p className="font-mono font-bold text-charcoal-700">GSTIN: {BRAND.gstin}</p>
          <p className="font-mono text-cocoa-500">UDYAM: {BRAND.udyam}</p>
          <p className="text-emerald-700 font-bold inline-flex items-center gap-1">
            <CheckCircle2 className="w-3.5 h-3.5" />
            <span>Verified Registered Business</span>
          </p>
        </div>
      </div>

      {/* Live GST Breakdown Table */}
      {gst && (
        <div className="bg-white rounded-3xl border border-cocoa-500/10 shadow-soft overflow-hidden">
          <div className="p-4 sm:p-5 border-b border-cocoa-500/10 flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-serif text-base font-bold text-charcoal-700">
              Live GST Ledger Summary (Database Computed)
            </h3>
            <span className="text-xs font-mono bg-vanilla-100 px-2.5 py-1 rounded-lg text-cocoa-600">
              HSN 6111 (5% GST Active Orders)
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-vanilla-100 text-charcoal-700 font-bold border-b border-cocoa-500/10">
                <tr>
                  <th className="p-4">Tax Head</th>
                  <th className="p-4">Rate</th>
                  <th className="p-4">Taxable Value</th>
                  <th className="p-4 text-right">Computed Tax Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-cocoa-500/10 text-cocoa-600">
                <tr>
                  <td className="p-4 font-bold text-charcoal-700">CGST (Intrastate — Gujarat)</td>
                  <td className="p-4">2.5%</td>
                  <td className="p-4">{formatPrice(gst.intrastateTaxable)}</td>
                  <td className="p-4 text-right font-mono font-bold text-charcoal-700">{formatPrice(gst.cgst)}</td>
                </tr>
                <tr>
                  <td className="p-4 font-bold text-charcoal-700">SGST (Intrastate — Gujarat)</td>
                  <td className="p-4">2.5%</td>
                  <td className="p-4">{formatPrice(gst.intrastateTaxable)}</td>
                  <td className="p-4 text-right font-mono font-bold text-charcoal-700">{formatPrice(gst.sgst)}</td>
                </tr>
                <tr>
                  <td className="p-4 font-bold text-charcoal-700">IGST (Interstate — Outside Gujarat)</td>
                  <td className="p-4">5.0%</td>
                  <td className="p-4">{formatPrice(gst.interstateTaxable)}</td>
                  <td className="p-4 text-right font-mono font-bold text-charcoal-700">{formatPrice(gst.igst)}</td>
                </tr>
                <tr className="bg-vanilla-100/60 font-bold text-charcoal-700">
                  <td className="p-4">Total Net Active GST</td>
                  <td className="p-4">5% Blend</td>
                  <td className="p-4">{formatPrice(gst.intrastateTaxable + gst.interstateTaxable)}</td>
                  <td className="p-4 text-right font-mono text-strawberry-600 text-sm">{formatPrice(gst.totalTax)}</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Matching Order Ledger */}
      {report?.orders && (
        <div className="bg-white rounded-3xl border border-cocoa-500/10 shadow-soft overflow-hidden">
          <div className="p-4 border-b border-cocoa-500/10">
            <h3 className="font-serif text-base font-bold text-charcoal-700">
              Ledger Entries ({report.orders.length})
            </h3>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-vanilla-100 text-charcoal-700 font-bold border-b border-cocoa-500/10">
                <tr>
                  <th className="p-3">Order #</th>
                  <th className="p-3">Date</th>
                  <th className="p-3">Channel</th>
                  <th className="p-3">Customer</th>
                  <th className="p-3">Status</th>
                  <th className="p-3 text-right">Total</th>
                  <th className="p-3 text-right">Paid</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-cocoa-500/10">
                {report.orders.map((o: any) => (
                  <tr key={o.orderNumber}>
                    <td className="p-3 font-mono font-bold text-strawberry-600">{o.orderNumber}</td>
                    <td className="p-3 text-cocoa-500">{formatDate(o.createdAt)}</td>
                    <td className="p-3">{CHANNEL_LABELS[o.orderSource] || o.orderSource}</td>
                    <td className="p-3 font-semibold text-charcoal-700">{o.customerName}</td>
                    <td className="p-3">{o.status}</td>
                    <td className="p-3 text-right font-bold">{formatPrice(o.totalAmount)}</td>
                    <td className="p-3 text-right text-emerald-700 font-semibold">{formatPrice(o.amountPaid)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}

function StatCard({
  label,
  value,
  sub,
  highlight = 'text-charcoal-700',
}: {
  label: string;
  value: string;
  sub: string;
  highlight?: string;
}) {
  return (
    <div className="p-4 rounded-3xl bg-white border border-cocoa-500/10 shadow-soft space-y-1">
      <p className="text-[11px] font-bold uppercase tracking-wider text-cocoa-500">{label}</p>
      <p className={`text-xl font-bold ${highlight}`}>{value}</p>
      <p className="text-[10px] text-cocoa-400">{sub}</p>
    </div>
  );
}
