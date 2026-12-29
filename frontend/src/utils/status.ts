/** Localizes API status values for display without changing the values sent to the API. */
const STATUS_LABELS: Record<string, { en: string; ar: string }> = {
  pending: { en: 'Pending', ar: 'قيد الانتظار' },
  approved: { en: 'Approved', ar: 'معتمد' },
  rejected: { en: 'Rejected', ar: 'مرفوض' },
  suspended: { en: 'Suspended', ar: 'موقوف' },
  published: { en: 'Published', ar: 'منشور' },
  draft: { en: 'Draft', ar: 'مسودة' },
  unlisted: { en: 'Unlisted', ar: 'غير مدرج' },
  paid: { en: 'Paid', ar: 'مدفوع' },
  pendingpayment: { en: 'Pending payment', ar: 'بانتظار الدفع' },
  pendingreview: { en: 'Pending review', ar: 'قيد المراجعة' },
  processing: { en: 'Processing', ar: 'قيد التجهيز' },
  shipped: { en: 'Shipped', ar: 'تم الشحن' },
  dispatched: { en: 'Dispatched', ar: 'تم الإرسال' },
  intransit: { en: 'In transit', ar: 'في الطريق' },
  delivered: { en: 'Delivered', ar: 'تم التسليم' },
  cancelled: { en: 'Cancelled', ar: 'ملغي' },
  refunded: { en: 'Refunded', ar: 'مسترد' },
  partiallyrefunded: { en: 'Partially refunded', ar: 'مسترد جزئياً' },
  open: { en: 'Open', ar: 'مفتوح' },
  closed: { en: 'Closed', ar: 'مغلق' },
  vendorreview: { en: 'Vendor review', ar: 'عند البائع' },
  escalatedtoadmin: { en: 'Escalated', ar: 'محوّل للإدارة' },
  resolvedapproved: { en: 'Resolved – approved', ar: 'اتحل لصالح المشتري' },
  resolvedrejected: { en: 'Resolved – rejected', ar: 'اترفض' },
  disputed: { en: 'Disputed', ar: 'متنازع عليه' },
  failed: { en: 'Failed', ar: 'فشل' },
  active: { en: 'Active', ar: 'نشط' },
  inactive: { en: 'Inactive', ar: 'غير نشط' },
  locked: { en: 'Locked', ar: 'مقفول' },
}

/** Lower-cased lookup key for a status. Tolerates numbers or other unexpected values instead of throwing. */
export function statusKey(value: unknown): string {
  if (value === null || value === undefined) return ''
  return String(value).trim().toLowerCase()
}

export function localizeStatus(value: string | number | null | undefined, lang: 'en' | 'ar'): string {
  const key = statusKey(value)
  if (!key) return '—'
  const label = STATUS_LABELS[key]
  return label ? label[lang] : String(value)
}