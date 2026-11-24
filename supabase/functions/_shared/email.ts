/**
 * Booking emails, in the booking's locale (CLAUDE.md i18n): confirmation (sent by the
 * webhook) and cancellation with refund (sent by cancel-booking). Pure: returns
 * subject/html/text; the functions send it through Resend.
 * Emails stay light-only (DESIGN.md §13), so colours are inline hex here on purpose.
 */
import type { Currency, Lang, PickupType } from './domain.ts';
import { formatDateTime, formatPrice } from './format.ts';

export interface ConfirmationEmailData {
  locale: Lang;
  reference: string;
  contactName: string;
  carName: string;
  branchName: string;
  timezone: string;
  pickupAt: Date;
  returnAt: Date;
  pickupType: PickupType;
  deliveryAddress: string | null;
  total: number;
  currency: Currency;
  manageUrl: string;
}

const COPY = {
  en: {
    subject: (ref: string) => `Your GoFleet booking ${ref} is confirmed`,
    hello: (name: string) => `Hello ${name},`,
    intro: 'Thank you — your booking is confirmed and paid in full.',
    reference: 'Booking reference',
    car: 'Car',
    pickup: 'Pick-up',
    return: 'Return',
    place: 'Place',
    delivery: (address: string) => `Delivered to ${address}`,
    total: 'Total paid',
    bring: 'Please bring the driving licence of every driver. We will check it when you collect the car.',
    manage: 'View your booking',
    footer: 'GoFleet is a fictional company built as a portfolio project. Payments are in Stripe test mode.',
  },
  fr: {
    subject: (ref: string) => `Votre réservation GoFleet ${ref} est confirmée`,
    hello: (name: string) => `Bonjour ${name},`,
    intro: 'Merci — votre réservation est confirmée et entièrement payée.',
    reference: 'Référence de réservation',
    car: 'Voiture',
    pickup: 'Départ',
    return: 'Retour',
    place: 'Lieu',
    delivery: (address: string) => `Livraison : ${address}`,
    total: 'Total payé',
    bring: 'Merci de vous munir du permis de conduire de chaque conducteur. Nous le vérifierons au retrait de la voiture.',
    manage: 'Voir ma réservation',
    footer: 'GoFleet est une entreprise fictive réalisée pour un portfolio. Les paiements sont en mode test Stripe.',
  },
} as const;

const escape = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

interface Layout {
  locale: Lang;
  subject: string;
  hello: string;
  intro: string;
  rows: Array<[string, string]>;
  note: string;
  cta: string;
  url: string;
  footer: string;
}

/** The shared look: logo, greeting, a table of details, a note, one gold button. */
function render(l: Layout): { subject: string; html: string; text: string } {
  const text = [l.hello, '', l.intro, '', ...l.rows.map(([k, v]) => `${k}: ${v}`), '', l.note, '', `${l.cta}: ${l.url}`, '', l.footer].join('\n');

  const html = `<!doctype html>
<html lang="${l.locale === 'fr' ? 'fr-FR' : 'en-GB'}">
<body style="margin:0;background:#F7F4EE;font-family:'DM Sans',Arial,sans-serif;color:#0F1115">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="padding:32px 16px">
    <tr><td align="center">
      <table role="presentation" width="560" cellpadding="0" cellspacing="0" style="max-width:560px;background:#FFFFFF;border:1px solid #E4DED3;border-radius:16px;padding:32px">
        <tr><td style="font-family:'Playfair Display',Georgia,serif;font-size:28px">GoFleet<span style="color:#B8925A">.</span></td></tr>
        <tr><td style="padding-top:24px;font-size:16px;line-height:1.5">${escape(l.hello)}<br>${escape(l.intro)}</td></tr>
        <tr><td style="padding-top:24px">
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="font-size:14px;line-height:1.45">
            ${l.rows
              .map(
                ([k, v]) =>
                  `<tr><td style="padding:8px 0;color:#6B6F76;border-bottom:1px solid #E4DED3">${escape(k)}</td><td align="right" style="padding:8px 0;border-bottom:1px solid #E4DED3;font-weight:600">${escape(v)}</td></tr>`,
              )
              .join('\n            ')}
          </table>
        </td></tr>
        <tr><td style="padding-top:24px;font-size:14px;line-height:1.45">${escape(l.note)}</td></tr>
        <tr><td style="padding-top:24px"><a href="${escape(l.url)}" style="display:inline-block;background:#B8925A;color:#0F1115;text-decoration:none;font-weight:600;padding:14px 24px;border-radius:8px">${escape(l.cta)}</a></td></tr>
        <tr><td style="padding-top:32px;font-size:12px;color:#6B6F76">${escape(l.footer)}</td></tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`;

  return { subject: l.subject, html, text };
}

function detailRows(data: ConfirmationEmailData, c: (typeof COPY)[Lang]): Array<[string, string]> {
  const place = data.pickupType === 'delivery' && data.deliveryAddress ? c.delivery(data.deliveryAddress) : data.branchName;
  return [
    [c.reference, data.reference],
    [c.car, data.carName],
    [c.pickup, formatDateTime(data.pickupAt, data.locale, data.timezone)],
    [c.return, formatDateTime(data.returnAt, data.locale, data.timezone)],
    [c.place, place],
  ];
}

export function confirmationEmail(data: ConfirmationEmailData): { subject: string; html: string; text: string } {
  const c = COPY[data.locale];
  return render({
    locale: data.locale,
    subject: c.subject(data.reference),
    hello: c.hello(data.contactName),
    intro: c.intro,
    rows: [...detailRows(data, c), [c.total, formatPrice(data.total, data.currency, data.locale, { exact: true })]],
    note: c.bring,
    cta: c.manage,
    url: data.manageUrl,
    footer: c.footer,
  });
}

const CANCELLED = {
  en: {
    subject: (ref: string) => `Your GoFleet booking ${ref} is cancelled`,
    intro: (amount: string) => `Your booking has been cancelled and we have refunded ${amount} in full.`,
    refunded: 'Refunded',
    note: 'The refund goes back to the card you paid with. It usually appears within 5 to 10 working days, depending on your bank.',
  },
  fr: {
    subject: (ref: string) => `Votre réservation GoFleet ${ref} est annulée`,
    intro: (amount: string) => `Votre réservation a été annulée et nous vous avons intégralement remboursé ${amount}.`,
    refunded: 'Remboursé',
    note: 'Le remboursement est versé sur la carte utilisée pour le paiement. Il apparaît généralement sous 5 à 10 jours ouvrés, selon votre banque.',
  },
} as const;

/** Sent when staff cancel a paid booking, once the full refund has gone through. */
export function cancellationEmail(data: ConfirmationEmailData): { subject: string; html: string; text: string } {
  const c = COPY[data.locale];
  const x = CANCELLED[data.locale];
  const amount = formatPrice(data.total, data.currency, data.locale, { exact: true });
  return render({
    locale: data.locale,
    subject: x.subject(data.reference),
    hello: c.hello(data.contactName),
    intro: x.intro(amount),
    rows: [...detailRows(data, c), [x.refunded, amount]],
    note: x.note,
    cta: c.manage,
    url: data.manageUrl,
    footer: c.footer,
  });
}
