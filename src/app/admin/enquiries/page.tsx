'use client';

import React, { useEffect, useState } from 'react';
import { Mail, Search, CheckCircle2, Clock, RefreshCw, ExternalLink } from 'lucide-react';
import { formatDate } from '@/lib/utils';

interface Enquiry {
  id: string;
  name: string;
  email: string;
  phone?: string | null;
  subject: string;
  orderNumber?: string | null;
  message: string;
  status: string;
  adminNotes?: string | null;
  createdAt: string;
}

export default function AdminEnquiriesPage() {
  const [enquiries, setEnquiries] = useState<Enquiry[]>([]);
  const [loading, setLoading] = useState(true);
  const [filterStatus, setFilterStatus] = useState<'ALL' | 'PENDING' | 'RESOLVED'>('ALL');
  const [search, setSearch] = useState('');
  const [updatingId, setUpdatingId] = useState<string | null>(null);

  const loadEnquiries = async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams();
      if (filterStatus !== 'ALL') qs.set('status', filterStatus);
      if (search.trim()) qs.set('search', search.trim());
      const res = await fetch(`/api/admin/enquiries?${qs.toString()}`);
      const data = await res.json();
      if (data.success) setEnquiries(data.enquiries);
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadEnquiries();
  }, [filterStatus]);

  const toggleStatus = async (item: Enquiry) => {
    setUpdatingId(item.id);
    const nextStatus = item.status === 'PENDING' ? 'RESOLVED' : 'PENDING';
    try {
      const res = await fetch('/api/admin/enquiries', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: item.id, status: nextStatus }),
      });
      const data = await res.json();
      if (data.success) {
        setEnquiries((prev) =>
          prev.map((e) => (e.id === item.id ? { ...e, status: nextStatus } : e))
        );
      }
    } finally {
      setUpdatingId(null);
    }
  };

  return (
    <div className="space-y-6 max-w-6xl">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-serif text-2xl sm:text-3xl text-charcoal-700">Customer Enquiries</h1>
          <p className="text-xs text-cocoa-500 mt-1">
            Review, filter, and resolve parent inquiries submitted from the website contact form.
          </p>
        </div>

        <button
          type="button"
          onClick={loadEnquiries}
          className="px-4 py-2 rounded-full bg-white border border-cocoa-500/15 text-xs font-bold text-charcoal-700 inline-flex items-center gap-1.5 cursor-pointer"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          <span>Refresh</span>
        </button>
      </div>

      {/* Filters & Search */}
      <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
        <div className="flex gap-2 text-xs">
          {(['ALL', 'PENDING', 'RESOLVED'] as const).map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setFilterStatus(st)}
              className={`px-3.5 py-1.5 rounded-full font-bold border transition-colors cursor-pointer ${
                filterStatus === st
                  ? 'bg-strawberry-400 text-white border-strawberry-400'
                  : 'bg-white text-cocoa-600 border-cocoa-500/20'
              }`}
            >
              {st}
            </button>
          ))}
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            loadEnquiries();
          }}
          className="flex gap-2"
        >
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-cocoa-300 absolute left-3 top-2.5" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search name, email, order #..."
              className="pl-9 pr-3 py-2 rounded-xl border border-cocoa-500/20 bg-white text-xs"
            />
          </div>
          <button
            type="submit"
            className="px-4 py-2 rounded-xl bg-charcoal-700 text-white text-xs font-bold cursor-pointer"
          >
            Search
          </button>
        </form>
      </div>

      {/* Enquiries List */}
      <div className="space-y-4">
        {loading ? (
          <div className="p-8 text-center text-xs text-cocoa-500 bg-white rounded-3xl border border-cocoa-500/10">
            Loading customer enquiries...
          </div>
        ) : enquiries.length === 0 ? (
          <div className="p-10 text-center text-xs text-cocoa-500 bg-white rounded-3xl border border-cocoa-500/10">
            No enquiries found for this filter.
          </div>
        ) : (
          enquiries.map((enq) => (
            <div
              key={enq.id}
              className="bg-white p-5 sm:p-6 rounded-3xl border border-cocoa-500/10 shadow-soft space-y-3"
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div className="flex items-center gap-2 flex-wrap">
                  <span
                    className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold inline-flex items-center gap-1 ${
                      enq.status === 'RESOLVED'
                        ? 'bg-emerald-100 text-emerald-800'
                        : 'bg-amber-100 text-amber-800'
                    }`}
                  >
                    {enq.status === 'RESOLVED' ? (
                      <CheckCircle2 className="w-3 h-3" />
                    ) : (
                      <Clock className="w-3 h-3" />
                    )}
                    {enq.status}
                  </span>
                  <h3 className="font-serif text-base font-bold text-charcoal-700">
                    {enq.subject}
                  </h3>
                  {enq.orderNumber && (
                    <span className="font-mono text-[11px] px-2 py-0.5 rounded bg-vanilla-200 text-charcoal-700">
                      Order: {enq.orderNumber}
                    </span>
                  )}
                </div>

                <span className="text-[11px] text-cocoa-400">{formatDate(enq.createdAt)}</span>
              </div>

              <p className="text-xs text-charcoal-700 bg-vanilla-50 p-3.5 rounded-2xl border border-cocoa-500/10 whitespace-pre-line">
                {enq.message}
              </p>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-1 text-xs">
                <div className="text-cocoa-600">
                  <strong>{enq.name}</strong> &bull; {enq.email}{' '}
                  {enq.phone ? `• ${enq.phone}` : ''}
                </div>

                <div className="flex items-center gap-2">
                  <a
                    href={`mailto:${enq.email}?subject=${encodeURIComponent(`Re: ${enq.subject} [Little Cuckoo]`)}`}
                    className="px-3.5 py-1.5 rounded-full bg-vanilla-200 hover:bg-vanilla-300 text-charcoal-700 font-bold inline-flex items-center gap-1"
                  >
                    <Mail className="w-3.5 h-3.5" />
                    <span>Reply via Email</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>

                  <button
                    type="button"
                    disabled={updatingId === enq.id}
                    onClick={() => toggleStatus(enq)}
                    className={`px-4 py-1.5 rounded-full font-bold text-white cursor-pointer ${
                      enq.status === 'PENDING'
                        ? 'bg-emerald-600 hover:bg-emerald-700'
                        : 'bg-amber-600 hover:bg-amber-700'
                    }`}
                  >
                    {enq.status === 'PENDING' ? 'Mark Resolved' : 'Reopen Pending'}
                  </button>
                </div>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
