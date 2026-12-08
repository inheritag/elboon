import { describe, expect, it } from 'vitest';
import {
  addressMail,
  emailFailure,
  formatOrderDate,
  orderConfirmationHtml,
  ownerOrderHtml,
  shortOrderNumber
} from './email';

describe('owner order email', () => {
  it('tells the shop who paid, what to send, and where', () => {
    const html = ownerOrderHtml({
      customerEmail: 'ada@example.com',
      total: '£49.99',
      items: [{ productId: '1', productName: 'Wireless Earbuds', quantity: 1, unitPriceCents: 4999, color: 'Black', size: null }],
      shipping: {
        fullName: 'Ada <script>',
        phone: '07000000000',
        line1: '1 Road',
        line2: null,
        city: 'London',
        postcode: 'SW1A 1AA',
        country: 'United Kingdom'
      },
      booked: false,
      trackingNumber: null,
      adminUrl: 'https://elboon.com/admin/orders'
    });

    expect(html).toContain('ada@example.com');
    expect(html).toContain('paid');
    expect(html).toContain('£49.99');
    expect(html).toContain('1 × Wireless Earbuds, Black');
    expect(html).toContain('Ada &lt;script&gt;');
    expect(html).toContain('Not booked with Royal Mail yet.');
    expect(html).toContain('https://elboon.com/admin/orders');
  });
});

describe('customer order confirmation email', () => {
  it('renders the customer order confirmation template safely', () => {
    const html = orderConfirmationHtml({
      customerName: 'Blessing <script>',
      orderNumber: shortOrderNumber('760b77dd-770e-4138-8d0c-77cf3c7ce130'),
      orderDate: formatOrderDate('2026-11-17T10:00:00.000Z'),
      items: [
        { productId: '1', productName: 'Mini Wine Bottles', quantity: 2, unitPriceCents: 157, color: null, size: null }
      ],
      deliveryCharge: '£3.99',
      total: '£7.13',
      paymentStatus: 'Paid'
    });

    expect(html).toContain('Hello Blessing &lt;script&gt;,');
    expect(html).toContain('#760B77DD');
    expect(html).toContain('17 November 2026');
    expect(html).toContain('2 × Mini Wine Bottles — £3.14');
    expect(html).toContain('£3.99');
    expect(html).toContain('Paid');
    expect(html).toContain('The Elboon Team');
    expect(html).toContain('www.elboon.com');
  });
});

describe('email send result', () => {
  it('treats a Resend error as a failed send', () => {
    expect(emailFailure({ data: null, error: { message: 'The domain is not verified' } })).toBe(
      'The domain is not verified'
    );
    expect(emailFailure({ data: null, error: { message: '' } })).toBe('Email was not sent');
  });

  it('treats a missing id as a failed send', () => {
    expect(emailFailure({ data: null, error: null })).toBe('Email was not sent');
  });

  it('accepts a send that returned an id', () => {
    expect(emailFailure({ data: { id: 'em_1' }, error: null })).toBeNull();
  });
});

describe('shop inbox', () => {
  it('sends every message to the shop, and names a buyer in the body', () => {
    const mail = addressMail('elboonltd@gmail.com', 'ada@example.com', '<p>Payment received.</p>');
    expect(mail.to).toBe('elboonltd@gmail.com');
    expect(mail.html).toContain('For ada@example.com.');
    expect(mail.html).toContain('Payment received.');
    expect(mail.replyTo).toBe('ada@example.com');
  });

  it('does not add a for-line when the shop is already the recipient', () => {
    const mail = addressMail('elboonltd@gmail.com', 'elboonltd@gmail.com', '<p>Paid.</p>');
    expect(mail.to).toBe('elboonltd@gmail.com');
    expect(mail.html).toBe('<p>Paid.</p>');
    expect(mail.replyTo).toBeUndefined();
  });
});
