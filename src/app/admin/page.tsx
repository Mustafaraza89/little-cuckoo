import React from 'react';
import Link from 'next/link';
import { prisma } from '@/lib/prisma';
import {
  TrendingUp,
  ShoppingBag,
  Users,
  Package,
  AlertTriangle,
  ArrowUpRight,
  Plus,
} from 'lucide-react';
import { formatPrice, formatDate } from '@/lib/utils';
import { roundMoney } from '@/lib/order-service';

export const revalidate = 0;

const CHANNEL_LABELS: Record<string, string> = {
  WEBSITE: 'Website',
  WHATSAPP: 'WhatsApp',
  PHONE_CALL: 'Phone Call',
  WALK_IN: 'Walk-in Shop',
  MANUAL_ADMIN: 'Manual Admin',
};

export default async function AdminDashboardPage() {
  const [
    totalProducts,
    totalCustomers,
    allOrders,
    lowStockVariants,
    recentOrders,
  ] = await Promise.all([
    prisma.product.count({ where: { status: 'PUBLISHED' } }),
    prisma.user.count({ where: { role: 'CUSTOMER' } }),
    prisma.order.findMany({
      select: {
        totalAmount: true,
        amountPaid: true,
        amountRefunded: true,
        status: true,
        orderSource: true,
      },
    }),
    prisma.productVariant.findMany({
      where: { stock: { lte: 15 } },
      include: { product: true },
      take: 6,
      orderBy: { stock: 'asc' },
    }),
    prisma.order.findMany({
      orderBy: { createdAt: 'desc' },
      take: 8,
      include: { items: true },
    }),
  ]);

  const pendingStatuses = new Set([
    'DRAFT',
    'PENDING',
    'PENDING_CONFIRMATION',
    'REQUEST_CREATED',
    'AWAITING_CONFIRMATION',
    'AWAITING_PAYMENT',
  ]);
  const excludedStatuses = new Set(['CANCELLED', 'RETURNED', 'DRAFT']);

  let netSales = 0;
  let paymentsReceived = 0;
  let outstandingPayments = 0;
  let pendingOrdersCount = 0;
  let cancelledCount = 0;

  const channelMap: Record<string, { orders: number; netSales: number }> = {
    WEBSITE: { orders: 0, netSales: 0 },
    WHATSAPP: { orders: 0, netSales: 0 },
    PHONE_CALL: { orders: 0, netSales: 0 },
    WALK_IN: { orders: 0, netSales: 0 },
    MANUAL_ADMIN: { orders: 0, netSales: 0 },
  };

  for (const o of allOrders) {
    if (pendingStatuses.has(o.status)) pendingOrdersCount += 1;
    if (o.status === 'CANCELLED') cancelledCount += 1;

    const ch = channelMap[o.orderSource] ? o.orderSource : 'MANUAL_ADMIN';
    channelMap[ch].orders += 1;

    if (!excludedStatuses.has(o.status)) {
      netSales = roundMoney(netSales + o.totalAmount);
      paymentsReceived = roundMoney(paymentsReceived + o.amountPaid);
      outstandingPayments = roundMoney(outstandingPayments + Math.max(0, o.totalAmount - o.amountPaid));
      channelMap[ch].netSales = roundMoney(channelMap[ch].netSales + o.totalAmount);
    }
  }

  return (
    <div className="space-y-8 max-w-7xl">
      {/* Welcome Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-serif text-2xl sm:text-3xl text-charcoal-700">Business Overview</h1>
          <p className="text-xs text-cocoa-500 mt-1">
            Real-time multi-channel sales, payment receivables, and live variant inventory at Rajkot unit.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Link
            href="/admin/orders/create"
            className="inline-flex items-center gap-1.5 py-2.5 px-5 rounded-full bg-charcoal-700 hover:bg-charcoal-800 text-white font-bold text-xs shadow-soft transition-all"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>+ Create Order</span>
          </Link>
          <Link
            href="/admin/products"
            className="py-2.5 px-5 rounded-full bg-strawberry-400 hover:bg-strawberry-500 text-white font-bold text-xs shadow-pill transition-all"
          >
            + Add New Product
          </Link>
        </div>
      </div>

      {/* 4 Primary KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
        <div className="p-5 rounded-3xl bg-white border border-cocoa-500/10 shadow-soft space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-cocoa-500 uppercase tracking-wider">Net Active Sales</span>
            <div className="w-8 h-8 rounded-xl bg-emerald-100 text-emerald-600 flex items-center justify-center">
              <TrendingUp className="w-4 h-4" />
            </div>
          </div>
          <h3 className="text-2xl font-bold text-charcoal-700">{formatPrice(netSales)}</h3>
          <p className="text-[11px] text-emerald-700">
            Paid: {formatPrice(paymentsReceived)} • Due: {formatPrice(outstandingPayments)}
          </p>
        </div>

        <div className="p-5 rounded-3xl bg-white border border-cocoa-500/10 shadow-soft space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-cocoa-500 uppercase tracking-wider">Unified Orders</span>
            <div className="w-8 h-8 rounded-xl bg-strawberry-100 text-strawberry-600 flex items-center justify-center">
              <ShoppingBag className="w-4 h-4" />
            </div>
          </div>
          <h3 className="text-2xl font-bold text-charcoal-700">{allOrders.length}</h3>
          <p className="text-[11px] text-cocoa-500">
            {pendingOrdersCount} pending • {cancelledCount} cancelled
          </p>
        </div>

        <div className="p-5 rounded-3xl bg-white border border-cocoa-500/10 shadow-soft space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-cocoa-500 uppercase tracking-wider">Customers Directory</span>
            <div className="w-8 h-8 rounded-xl bg-babyblue-100 text-babyblue-600 flex items-center justify-center">
              <Users className="w-4 h-4" />
            </div>
          </div>
          <h3 className="text-2xl font-bold text-charcoal-700">{totalCustomers}</h3>
          <p className="text-[11px] text-babyblue-600">Online + Offline boutique shoppers</p>
        </div>

        <div className="p-5 rounded-3xl bg-white border border-cocoa-500/10 shadow-soft space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-cocoa-500 uppercase tracking-wider">Active Catalog</span>
            <div className="w-8 h-8 rounded-xl bg-butter-200 text-charcoal-700 flex items-center justify-center">
              <Package className="w-4 h-4" />
            </div>
          </div>
          <h3 className="text-2xl font-bold text-charcoal-700">{totalProducts} SKUs</h3>
          <p className="text-[11px] text-amber-600">{lowStockVariants.length} variants on low stock alert</p>
        </div>
      </div>

      {/* Order Source Analytics */}
      <div className="bg-white p-5 sm:p-6 rounded-3xl border border-cocoa-500/10 shadow-soft space-y-3">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="font-serif text-lg text-charcoal-700">Order Source Analytics</h2>
            <p className="text-xs text-cocoa-500">Live Supabase sales distribution across all 5 channels (excl. cancelled/drafts)</p>
          </div>
          <Link href="/admin/reports" className="text-xs font-bold text-strawberry-600 hover:underline flex items-center gap-1">
            <span>Full Channel &amp; GST Reports</span>
            <ArrowUpRight className="w-3.5 h-3.5" />
          </Link>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 text-xs">
          {Object.entries(channelMap).map(([key, stat]) => (
            <div key={key} className="p-3.5 rounded-2xl bg-vanilla-50 border border-cocoa-500/10">
              <p className="font-bold text-charcoal-700">{CHANNEL_LABELS[key] || key}</p>
              <p className="text-lg font-bold text-strawberry-600 mt-0.5">{formatPrice(stat.netSales)}</p>
              <p className="text-[11px] text-cocoa-500">{stat.orders} total order(s)</p>
            </div>
          ))}
        </div>
      </div>

      {/* Grid: Recent Orders & Low Stock Alerts */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <div className="lg:col-span-8 bg-white p-6 rounded-3xl border border-cocoa-500/10 shadow-soft space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="font-serif text-lg text-charcoal-700">Recent Unified Orders</h3>
              <p className="text-xs text-cocoa-500">Website, WhatsApp, Phone Call &amp; Walk-in orders</p>
            </div>
            <Link
              href="/admin/orders"
              className="text-xs font-bold text-strawberry-600 hover:text-strawberry-700 flex items-center gap-1"
            >
              <span>Manage All</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-vanilla-100/70 text-cocoa-700 font-bold border-b border-cocoa-500/10">
                <tr>
                  <th className="py-2.5 px-3">Order Ref</th>
                  <th className="py-2.5 px-3">Source</th>
                  <th className="py-2.5 px-3">Customer</th>
                  <th className="py-2.5 px-3">Amount</th>
                  <th className="py-2.5 px-3">Payment</th>
                  <th className="py-2.5 px-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-cocoa-500/10">
                {recentOrders.map((order) => (
                  <tr key={order.id} className="hover:bg-vanilla-50 transition-colors">
                    <td className="py-3 px-3 font-mono font-bold text-strawberry-600">
                      <Link href={`/admin/orders/${order.orderNumber}`} className="hover:underline">
                        {order.orderNumber}
                      </Link>
                    </td>
                    <td className="py-3 px-3 text-[11px] font-semibold text-cocoa-600">
                      {CHANNEL_LABELS[order.orderSource] || order.orderSource}
                    </td>
                    <td className="py-3 px-3 font-medium text-charcoal-700">{order.customerName}</td>
                    <td className="py-3 px-3 font-bold text-charcoal-700">{formatPrice(order.totalAmount)}</td>
                    <td className="py-3 px-3">
                      <span className="font-semibold text-emerald-700">{order.paymentStatus}</span>
                    </td>
                    <td className="py-3 px-3">
                      <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-strawberry-100 text-strawberry-700">
                        {order.status}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Low Stock Watchlist */}
        <div className="lg:col-span-4 bg-white p-6 rounded-3xl border border-cocoa-500/10 shadow-soft space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-amber-500" />
              <h3 className="font-serif text-lg text-charcoal-700">Stock Alerts</h3>
            </div>
            <Link
              href="/admin/inventory"
              className="text-xs font-bold text-strawberry-600 hover:text-strawberry-700"
            >
              Restock &rarr;
            </Link>
          </div>
          <p className="text-xs text-cocoa-500">Variants nearing threshold in warehouse</p>

          <div className="space-y-3">
            {lowStockVariants.map((v) => (
              <div
                key={v.id}
                className="p-3 rounded-2xl bg-vanilla-50 border border-cocoa-500/10 flex items-center justify-between text-xs"
              >
                <div>
                  <h4 className="font-semibold text-charcoal-700 line-clamp-1">{v.product.title}</h4>
                  <p className="text-cocoa-500 text-[11px]">{v.size} • {v.colorName}</p>
                </div>
                <div className="text-right">
                  <span
                    className={`px-2 py-0.5 rounded-md font-bold text-xs ${
                      v.stock <= 5 ? 'bg-red-100 text-red-700' : 'bg-amber-100 text-amber-800'
                    }`}
                  >
                    {v.stock} left
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
