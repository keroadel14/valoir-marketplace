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
  delivered: { en: 'Delivered', ar: 'تم التسليم' },
  cancelled: { en: 'Cancelled', ar: 'ملغي' },
  refunded: { en: 'Refunded', ar: 'مسترد' },
  open: { en: 'Open', ar: 'مفتوح' },
  closed: { en: 'Closed', ar: 'مغلق' },
  disputed: { en: 'Disputed', ar: 'متنازع عليه' },
  failed: { en: 'Failed', ar: 'فشل' },
  active: { en: 'Active', ar: 'نشط' },
  inactive: { en: 'Inactive', ar: 'غير نشط' },
}

export function localizeStatus(value: string | null | undefined, lang: 'en' | 'ar'): string {
  if (!value) return '—'
  const label = STATUS_LABELS[value.trim().toLowerCase()]
  return label ? label[lang] : value
}
