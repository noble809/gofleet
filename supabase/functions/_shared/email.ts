/**
 * Booking confirmation email, in the booking's locale (CLAUDE.md i18n).
 * Pure: returns subject/html/text; the webhook sends it through Resend.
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

export function confirmationEmail(data: ConfirmationEmailData): { subject: string; html: string; text: string } {
  const c = COPY[data.locale];
  const place = data.pickupType === 'delivery' && data.deliveryAddress ? c.delivery(data.deliveryAddress) : data.branchName;
  const rows: Array<[string, string]> = [
    [c.reference, data.reference],
    [c.car, data.carName],
    [c.pickup, formatDateTime(data.pickupAt, data.locale, data.timezone)],
    [c.return, formatDateTime(data.returnAt, data.locale, data.timezone)],
    [c.place, place],
    [c.total, formatPrice(data.total, data.currency, data.locale, { exact: true })],
  ];

  const text = [
    c.hello(data.contactName),
    '',
    c.intro,
    '',
    ...rows.map(([k, v]) => `${k}: ${v}`),
    '',
    c.bring,
    '',
    `${c.manage}: ${data.manageUrl}`,
    '',
    c.footer,
  ].join('\n');

  const html = `<!doctype html>
<html lang="${data.locale === 'fr' ? 'fr-FR' : 'en-GB'}">
<body style="margin:0;background:#F7F4EE;font-family:'DM Sans',Arial,sans-serif;color:#0F1115">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="padding:32px 16px">
    <tr><td align="center">
      <table role="presentation" width="560" cellpadding="0" cellspacing="0" style="max-width:560px;background:#FFFFFF;border:1px solid #E4DED3;border-radius:16px;padding:32px">
        <tr><td style="font-family:'Playfair Display',Georgia,serif;font-size:28px">GoFleet<span style="color:#B8925A">.</span></td></tr>
        <tr><td style="padding-top:24px;font-size:16px;line-height:1.5">${escape(c.hello(data.contactName))}<br>${escape(c.intro)}</td></tr>
        <tr><td style="padding-top:24px">
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="font-size:14px;line-height:1.45">
            ${rows
              .map(
                ([k, v]) =>
                  `<tr><td style="padding:8px 0;color:#6B6F76;border-bottom:1px solid #E4DED3">${escape(k)}</td><td align="right" style="padding:8px 0;border-bottom:1px solid #E4DED3;font-weight:600">${escape(v)}</td></tr>`,
              )
              .join('\n            ')}
          </table>
        </td></tr>
        <tr><td style="padding-top:24px;font-size:14px;line-height:1.45">${escape(c.bring)}</td></tr>
        <tr><td style="padding-top:24px"><a href="${escape(data.manageUrl)}" style="display:inline-block;background:#B8925A;color:#0F1115;text-decoration:none;font-weight:600;padding:14px 24px;border-radius:8px">${escape(c.manage)}</a></td></tr>
        <tr><td style="padding-top:32px;font-size:12px;color:#6B6F76">${escape(c.footer)}</td></tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`;

  return { subject: c.subject(data.reference), html, text };
}
