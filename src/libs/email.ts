import { Resend } from 'resend';
import {
  deliveryLabelForCents,
  orderDeliveryCents,
  type OrderItem,
  type PaymentStatus,
  type ShippingAddress
} from '../domain/order';
import { formatPrice } from '../domain/product';
import { config } from './config';
import { getLocalStore } from './store';

let client: Resend | null = null;

function getResend(): Resend | null {
  const key = config.resendApiKey();
  if (!key) return null;
  if (!client) {
    client = new Resend(key);
  }
  return client;
}

/** Resend's test sender. It can deliver to the Resend account inbox without a verified elboon.com domain. */
const FROM_ADDRESS = 'Elboon <onboarding@resend.dev>';

/** Every message goes to the shop inbox. A buyer address is named in the body, not used as the recipient. */
export function addressMail(
  inbox: string,
  to: string,
  html: string
): { to: string; html: string; replyTo?: string } {
  const shop = inbox.trim();
  const about = to.trim();
  if (about.toLowerCase() === shop.toLowerCase()) return { to: shop, html };
  return { to: shop, html: `<p>For ${escapeHtml(about)}.</p>${html}`, replyTo: about };
}

/** Resend returns `{ error }` instead of throwing. A missing id is also a failed send. */
export function emailFailure(result: {
  data: { id: string } | null;
  error: { message?: string } | null;
}): string | null {
  if (result.error) return result.error.message || 'Email was not sent';
  if (!result.data?.id) return 'Email was not sent';
  return null;
}

async function deliver(to: string, subject: string, html: string, replyTo?: string): Promise<void> {
  const mail = addressMail(config.ownerEmail(), to, html);
  const reply = replyTo ?? mail.replyTo;

  if (config.isDevMode()) {
    await getLocalStore().recordEmail({ to: mail.to, subject, html: mail.html });
    console.info(`[dev email] to=${mail.to} subject=${subject}`);
    return;
  }

  const resend = getResend();
  if (!resend) {
    throw new Error('RESEND_API_KEY is not set');
  }

  const result = await resend.emails.send({
    from: FROM_ADDRESS,
    to: mail.to,
    subject,
    html: mail.html,
    ...(reply ? { replyTo: reply } : {})
  });
  const failure = emailFailure(result);
  if (failure) {
    console.error('[email failed]', failure);
    throw new Error(failure);
  }
}

export async function sendSupportEmail(params: { email: string; message: string }): Promise<void> {
  const body = params.message
    .split('\n')
    .map((line) => escapeHtml(line))
    .join('<br>');
  await deliver(
    config.ownerEmail(),
    'Customer support',
    `<p>${escapeHtml(params.email)} wrote:</p><p>${body}</p>`,
    params.email
  );
}

export async function sendNewOfferAlertEmail(params: {
  productName: string;
  customerEmail: string;
  offerPriceCents: number;
  askingCents: number;
}): Promise<void> {
  const offer = formatPrice(params.offerPriceCents, 'GBP');
  const asking = formatPrice(params.askingCents, 'GBP');
  const adminUrl = `${config.siteUrl()}/admin/offers`;
  await deliver(
    config.ownerEmail(),
    `New offer on ${params.productName}: ${offer}`,
    `<p><strong>${params.customerEmail}</strong> offered <strong>${offer}</strong> on <strong>${params.productName}</strong> (listed ${asking}).</p>
      <p><a href="${adminUrl}">Review in admin</a></p>`
  );
}

export async function sendOfferOutcomeEmail(params: {
  to: string;
  productName: string;
  outcome: 'accepted' | 'countered';
  checkoutUrl?: string;
  counterPriceCents?: number;
}): Promise<void> {
  await deliver(params.to, offerSubject(params.productName, params.outcome), offerBodyHtml(params));
}

function offerSubject(productName: string, outcome: 'accepted' | 'countered'): string {
  if (outcome === 'accepted') return `Your offer for ${productName} was accepted!`;
  return `We countered your offer for ${productName}`;
}

function offerBodyHtml(params: {
  productName: string;
  outcome: 'accepted' | 'countered';
  checkoutUrl?: string;
  counterPriceCents?: number;
}): string {
  if (params.outcome === 'accepted') {
    return `<p>Good news: your offer for <strong>${params.productName}</strong> was accepted.</p>
      <p><a href="${params.checkoutUrl}">Complete your purchase</a></p>
      <p>If you have an account, the deal is also waiting under Your offers.</p>`;
  }

  const counterPrice = formatPrice(params.counterPriceCents ?? 0, 'GBP');
  return `<p>We can't do your price on <strong>${params.productName}</strong>, but we can do <strong>${counterPrice}</strong>.</p>
    <p><a href="${params.checkoutUrl}">Accept and checkout</a></p>`;
}

export function shortOrderNumber(orderId: string): string {
  const clean = orderId.trim();
  if (!clean) return '—';
  return clean.length > 12 ? `#${clean.slice(0, 8).toUpperCase()}` : `#${clean.toUpperCase()}`;
}

export function formatOrderDate(iso?: string): string {
  const date = iso ? new Date(iso) : new Date();
  const valid = Number.isNaN(date.getTime()) ? new Date() : date;
  return valid.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
}

function formatPaymentStatus(status?: PaymentStatus | string): string {
  if (!status || status === 'paid') return 'Paid';
  if (status === 'pending') return 'Pending';
  if (status === 'failed') return 'Failed';
  return status.charAt(0).toUpperCase() + status.slice(1);
}

function formatItemDetail(item: OrderItem): string {
  return [item.productName, item.color, item.size].filter((part) => part && part.trim()).join(', ');
}

function formatItemRows(items: OrderItem[]): string {
  return items
    .map((item) => {
      const detail = formatItemDetail(item);
      const lineTotal = formatPrice(item.unitPriceCents * item.quantity, 'GBP');
      return `<tr>
        <td style="padding:8px 0;border-bottom:1px solid #e5e5e5;font-size:14px;color:#111111;">${item.quantity} × ${escapeHtml(detail)}</td>
        <td style="padding:8px 0 8px 16px;border-bottom:1px solid #e5e5e5;font-size:14px;font-weight:600;color:#111111;text-align:right;white-space:nowrap;">${lineTotal}</td>
      </tr>`;
    })
    .join('');
}

function emailShell(title: string, badge: string, bodyHtml: string): string {
  return `<div style="max-width:560px;margin:0 auto;font-family:-apple-system,BlinkMacSystemFont,'Inter',sans-serif;color:#111111;background:#ffffff;border:1px solid #111111;">
    <div style="background:#111111;color:#ffffff;padding:14px 20px;">
      <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="border-collapse:collapse;">
        <tr>
          <td style="font-size:15px;font-weight:700;letter-spacing:-0.03em;color:#ffffff;">e. elboon</td>
          <td style="font-size:11px;font-weight:600;letter-spacing:0.12em;text-transform:uppercase;color:#ffe14a;text-align:right;">${escapeHtml(badge)}</td>
        </tr>
      </table>
    </div>
    <div style="padding:22px 20px;">
      ${title ? `<h1 style="margin:0 0 14px;font-size:20px;line-height:1.25;font-weight:700;color:#111111;">${title}</h1>` : ''}
      ${bodyHtml}
    </div>
  </div>`;
}

export async function sendOwnerOrderEmail(params: {
  orderId: string;
  customerEmail: string;
  createdAt?: string;
  totalCents: number;
  items: OrderItem[];
  shipping: ShippingAddress;
  booked?: boolean;
  trackingNumber?: string | null;
}): Promise<void> {
  const total = formatPrice(params.totalCents, 'GBP');
  const deliveryCents = orderDeliveryCents({ items: params.items, total_cents: params.totalCents });
  const deliveryCharge = deliveryCents > 0 ? formatPrice(deliveryCents, 'GBP') : null;
  const deliveryLabel = deliveryCents > 0 ? deliveryLabelForCents(deliveryCents) : null;
  const adminUrl = `${config.siteUrl()}/admin/orders`;
  const customer = params.shipping.fullName.trim() || params.customerEmail;
  const orderRef = shortOrderNumber(params.orderId);
  await deliver(
    config.ownerEmail(),
    `Order paid: ${total} · ${customer} (${orderRef})`,
    ownerOrderHtml({ ...params, total, deliveryCharge, deliveryLabel, adminUrl })
  );
}

export function ownerOrderHtml(params: {
  orderId?: string;
  customerEmail: string;
  createdAt?: string;
  total: string;
  deliveryCharge?: string | null;
  deliveryLabel?: string | null;
  items: OrderItem[];
  shipping: ShippingAddress;
  booked?: boolean;
  trackingNumber?: string | null;
  adminUrl: string;
}): string {
  const orderRef = params.orderId ? shortOrderNumber(params.orderId) : 'New order';
  const orderDate = formatOrderDate(params.createdAt);
  const addressLines = [
    params.shipping.fullName.trim(),
    params.shipping.line1.trim(),
    params.shipping.line2?.trim() ?? '',
    [params.shipping.city.trim(), params.shipping.postcode.trim()].filter(Boolean).join(', '),
    params.shipping.country.trim()
  ]
    .filter(Boolean)
    .map((part) => escapeHtml(part));

  const tracking = params.trackingNumber ? escapeHtml(params.trackingNumber) : '';
  const delivery = tracking
    ? `Booked with Royal Mail · Tracking: <strong>${tracking}</strong>`
    : params.booked
      ? 'Booked with Royal Mail. No tracking number yet.'
      : 'Not booked with Royal Mail yet.';

  const deliveryRow = params.deliveryCharge
    ? `<tr>
        <td style="padding:8px 0;border-bottom:1px solid #e5e5e5;font-size:14px;color:#444444;">${escapeHtml(params.deliveryLabel ?? 'Standard delivery')}</td>
        <td style="padding:8px 0 8px 16px;border-bottom:1px solid #e5e5e5;font-size:14px;font-weight:600;color:#111111;text-align:right;white-space:nowrap;">${escapeHtml(params.deliveryCharge)}</td>
      </tr>`
    : '';

  const itemsTable = `<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="border-collapse:collapse;margin:12px 0 16px;">
    ${formatItemRows(params.items)}
    ${deliveryRow}
    <tr>
      <td style="padding:10px 0 0;font-size:14px;font-weight:700;color:#111111;">Total paid</td>
      <td style="padding:10px 0 0 16px;font-size:16px;font-weight:700;color:#111111;text-align:right;white-space:nowrap;">${escapeHtml(params.total)}</td>
    </tr>
  </table>`;

  const body = `
    <p style="margin:0 0 14px;font-size:15px;line-height:1.5;color:#111111;">
      <strong>${escapeHtml(params.customerEmail)}</strong> paid <strong>${escapeHtml(params.total)}</strong>
      <span style="color:#666666;font-size:13px;"> · ${escapeHtml(orderDate)}</span>
    </p>
    ${params.orderId ? `<p style="margin:0 0 14px;font-size:12px;color:#666666;font-family:monospace;">Order ID: ${escapeHtml(params.orderId)}</p>` : ''}
    <div style="border-top:1px solid #111111;padding-top:10px;">
      <p style="margin:0 0 4px;font-size:11px;font-weight:700;letter-spacing:0.08em;text-transform:uppercase;color:#666666;">Items ordered</p>
      ${itemsTable}
    </div>
    <div style="background:#f5f5f5;border:1px solid #e5e5e5;padding:12px 14px;margin:0 0 14px;">
      <p style="margin:0 0 6px;font-size:11px;font-weight:700;letter-spacing:0.08em;text-transform:uppercase;color:#666666;">Ship to</p>
      <p style="margin:0;font-size:14px;line-height:1.5;color:#111111;">${addressLines.join('<br>')}</p>
      <p style="margin:6px 0 0;font-size:13px;color:#444444;">Phone: ${escapeHtml(params.shipping.phone.trim())}</p>
    </div>
    <p style="margin:0 0 18px;font-size:13px;color:#444444;">${delivery}</p>
    <p style="margin:0;">
      <a href="${escapeHtml(params.adminUrl)}" style="display:inline-block;padding:11px 18px;background:#ffe14a;color:#111111;border:1px solid #111111;font-size:14px;font-weight:700;text-decoration:none;">Open in Orders</a>
    </p>`;

  return emailShell(`New order ${escapeHtml(orderRef)}`, 'Shop Alert', body);
}

export async function sendOrderConfirmationEmail(params: {
  to: string;
  orderId: string;
  customerName?: string;
  createdAt?: string;
  totalCents: number;
  items?: OrderItem[];
  paymentStatus?: PaymentStatus | string;
  booked?: boolean;
  trackingNumber?: string | null;
}): Promise<void> {
  const total = formatPrice(params.totalCents, 'GBP');
  const deliveryCents = params.items?.length ? orderDeliveryCents({ items: params.items, total_cents: params.totalCents }) : 0;
  const deliveryCharge = deliveryCents > 0 ? formatPrice(deliveryCents, 'GBP') : null;
  const deliveryLabel = deliveryCents > 0 ? deliveryLabelForCents(deliveryCents) : null;
  const orderRef = shortOrderNumber(params.orderId);
  await deliver(
    params.to,
    `Order confirmed (${orderRef}) — Elboon`,
    orderConfirmationHtml({
      orderNumber: orderRef,
      orderDate: formatOrderDate(params.createdAt),
      customerName: params.customerName,
      items: params.items ?? [],
      deliveryCharge,
      deliveryLabel,
      total,
      paymentStatus: formatPaymentStatus(params.paymentStatus),
      booked: params.booked,
      trackingNumber: params.trackingNumber
    })
  );
}

export function orderConfirmationHtml(params: {
  customerName?: string;
  orderNumber: string;
  orderDate: string;
  items: OrderItem[];
  deliveryCharge?: string | null;
  deliveryLabel?: string | null;
  total: string;
  paymentStatus: string;
  booked?: boolean;
  trackingNumber?: string | null;
}): string {
  const greetingName = params.customerName?.trim() ? escapeHtml(params.customerName.trim()) : 'there';
  const itemsHtml =
    params.items.length > 0
      ? `<ul style="margin:6px 0 0;padding-left:18px;">${params.items
          .map((item) => {
            const detail = formatItemDetail(item);
            const lineTotal = formatPrice(item.unitPriceCents * item.quantity, 'GBP');
            return `<li style="margin:3px 0;">${item.quantity} × ${escapeHtml(detail)} — ${lineTotal}</li>`;
          })
          .join('')}</ul>`
      : '—';

  const trackingNote = params.trackingNumber
    ? `<p style="margin:12px 0 0;font-size:14px;color:#111111;">Royal Mail tracking: <strong>${escapeHtml(params.trackingNumber)}</strong></p>`
    : params.booked
      ? '<p style="margin:12px 0 0;font-size:14px;color:#111111;">Booked for dispatch with Royal Mail.</p>'
      : '';

  const body = `
    <p style="margin:0 0 12px;font-size:15px;line-height:1.6;">Hello ${greetingName},</p>
    <p style="margin:0 0 10px;font-size:14px;line-height:1.6;color:#222222;">Thank you for shopping with Elboon!</p>
    <p style="margin:0 0 18px;font-size:14px;line-height:1.6;color:#222222;">We’re pleased to confirm that we’ve received your order.</p>
    <div style="background:#f5f5f5;border:1px solid #e5e5e5;padding:14px 16px;margin:0 0 18px;">
      <p style="margin:0 0 10px;font-size:12px;font-weight:700;letter-spacing:0.08em;text-transform:uppercase;color:#111111;">Your order details</p>
      <ul style="margin:0;padding-left:18px;font-size:14px;line-height:1.6;color:#111111;">
        <li><strong>Order Number:</strong> ${escapeHtml(params.orderNumber)}</li>
        <li><strong>Order Date:</strong> ${escapeHtml(params.orderDate)}</li>
        <li><strong>Items Ordered:</strong> ${itemsHtml}</li>
        ${params.deliveryCharge ? `<li><strong>Delivery:</strong> ${escapeHtml(params.deliveryLabel ?? 'Standard delivery')} — ${escapeHtml(params.deliveryCharge)}</li>` : ''}
        <li><strong>Total Amount:</strong> ${escapeHtml(params.total)}</li>
        <li><strong>Payment Status:</strong> ${escapeHtml(params.paymentStatus)}</li>
      </ul>
      ${trackingNote}
    </div>
    <p style="margin:0 0 12px;font-size:14px;line-height:1.6;color:#222222;">We’re now preparing your order and will keep you updated as it progresses.</p>
    <p style="margin:0 0 18px;font-size:14px;line-height:1.6;color:#222222;">Thank you for choosing Elboon. We appreciate your business!</p>
    <p style="margin:0;font-size:14px;line-height:1.6;color:#111111;">
      Happy shopping,<br />
      <strong>The Elboon Team</strong><br />
      <a href="https://www.elboon.com" style="color:#111111;text-decoration:underline;">www.elboon.com</a>
    </p>`;

  return emailShell('Order confirmed', 'Receipt', body);
}

function escapeHtml(value: string): string {
  return value.replace(/[&<>"]/g, (char) => {
    if (char === '&') return '&amp;';
    if (char === '<') return '&lt;';
    if (char === '>') return '&gt;';
    return '&quot;';
  });
}
