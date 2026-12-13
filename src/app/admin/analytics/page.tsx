import React from 'react';
import { prisma } from '@/lib/prisma';
import { formatPrice } from '@/lib/utils';
import { BarChart3, ShoppingBag, Users, Package, MessageSquare } from 'lucide-react';

export const revalidate = 0;

export default async function AdminAnalyticsPage() {
  const [orders, totalProducts, totalCustomers, pendingEnquiries, categories] = await Promise.all([
    prisma.order.findMany({
      include: { items: true },
      orderBy: { createdAt: 'desc' },
    }),
    prisma.product.count({ where: { status: 'PUBLISHED' } }),
    prisma.user.count({ where: { role: 'CUSTOMER' } }),
    prisma.contactEnquiry.count({ where: { status: 'PENDING' } }),
    prisma.category.findMany({
      include: { _count: { select: { products: true } } },
      orderBy: { sortOrder: 'asc' },
    }),
  ]);

  const confirmedOrders = orders.filter((o) =>
    ['CONFIRMED', 'PROCESSING', 'SHIPPED', 'DELIVERED'].includes(o.status)
  );
  const whatsappRequests = orders.filter((o) => o.orderSource === 'WHATSAPP');
  const grossRevenue = confirmedOrders.reduce((sum, o) => sum + o.totalAmount, 0);
  const avgOrderValue = confirmedOrders.length > 0 ? Math.round(grossRevenue / confirmedOrders.length) : 0;

  return (
    <div className="p-4 sm:p-6 lg:p-8 space-y-6 max-w-6xl">
      <div>
        <span className="text-xs font-bold text-strawberry-500 uppercase tracking-widest">
          Live Store Telemetry
        </span>
        <h1 className="font-serif text-2xl sm:text-3xl text-charcoal-700">Analytics &amp; Insights</h1>
        <p className="text-xs text-cocoa-500">
          Real database aggregates across website orders, WhatsApp requests, products, and enquiries.
        </p>
      </div>

      {/* KPI Cards (Live DB Figures) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-5 rounded-3xl bg-white border border-cocoa-500/10 shadow-soft space-y-2">
          <div className="flex items-center justify-between text-xs text-cocoa-400">
            <span>Confirmed Revenue</span>
            <BarChart3 className="w-4 h-4 text-strawberry-400" />
          </div>
          <p className="text-2xl font-serif text-charcoal-700 font-bold">{formatPrice(grossRevenue)}</p>
          <p className="text-[11px] text-cocoa-400">From {confirmedOrders.length} confirmed orders</p>
        </div>

        <div className="p-5 rounded-3xl bg-white border border-cocoa-500/10 shadow-soft space-y-2">
          <div className="flex items-center justify-between text-xs text-cocoa-400">
            <span>Total Orders &amp; Requests</span>
            <ShoppingBag className="w-4 h-4 text-babyblue-500" />
          </div>
          <p className="text-2xl font-serif text-charcoal-700 font-bold">{orders.length}</p>
          <p className="text-[11px] text-cocoa-400">{whatsappRequests.length} WhatsApp order requests</p>
        </div>

        <div className="p-5 rounded-3xl bg-white border border-cocoa-500/10 shadow-soft space-y-2">
          <div className="flex items-center justify-between text-xs text-cocoa-400">
            <span>Average Order Value</span>
            <Package className="w-4 h-4 text-emerald-600" />
          </div>
          <p className="text-2xl font-serif text-charcoal-700 font-bold">{formatPrice(avgOrderValue)}</p>
          <p className="text-[11px] text-cocoa-400">{totalProducts} published products</p>
        </div>

        <div className="p-5 rounded-3xl bg-white border border-cocoa-500/10 shadow-soft space-y-2">
          <div className="flex items-center justify-between text-xs text-cocoa-400">
            <span>Customers / Pending Enquiries</span>
            <MessageSquare className="w-4 h-4 text-amber-500" />
          </div>
          <p className="text-2xl font-serif text-charcoal-700 font-bold">
            {totalCustomers} / {pendingEnquiries}
          </p>
          <p className="text-[11px] text-cocoa-400">Registered parents / open support tickets</p>
        </div>
      </div>

      {/* Category Catalog Distribution */}
      <div className="bg-white p-6 rounded-3xl border border-cocoa-500/10 shadow-soft space-y-4">
        <h2 className="font-serif text-lg text-charcoal-700 font-bold">Catalog Coverage by Category</h2>
        <div className="space-y-3 text-xs">
          {categories.map((c) => {
            const pct = totalProducts > 0 ? Math.round((c._count.products / totalProducts) * 100) : 0;
            return (
              <div key={c.id}>
                <div className="flex justify-between font-bold mb-1">
                  <span>{c.name}</span>
                  <span>
                    {c._count.products} items ({pct}%)
                  </span>
                </div>
                <div className="h-2 rounded-full bg-vanilla-200 overflow-hidden">
                  <div className="h-full bg-strawberry-400 rounded-full" style={{ width: `${pct}%` }} />
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
