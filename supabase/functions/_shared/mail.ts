/**
 * Deno-only: load a booking, render one of its emails (email.ts, pure and tested in
 * Node) and send it through Resend, in the booking's locale.
 * Optional: without RESEND_API_KEY (local/demo setups) nothing is sent.
 */
import type { SupabaseClient } from 'npm:@supabase/supabase-js@2';
import type { Currency, Lang, PickupType } from './domain.ts';
import { cancellationEmail, confirmationEmail, type ConfirmationEmailData } from './email.ts';

export type BookingEmail = 'confirmation' | 'cancellation';

const TEMPLATES: Record<BookingEmail, (data: ConfirmationEmailData) => { subject: string; html: string; text: string }> = {
  confirmation: confirmationEmail,
  cancellation: cancellationEmail,
};

export async function sendBookingEmail(db: SupabaseClient, bookingId: string, kind: BookingEmail): Promise<void> {
  const apiKey = Deno.env.get('RESEND_API_KEY');
  if (!apiKey) return;

  const { data: b, error } = await db
    .from('bookings')
    .select(
      'reference, contact_name, contact_email, locale, period, pickup_type, delivery_address, total_price, currency, cars(make, model), branches(name, timezone)',
    )
    .eq('id', bookingId)
    .single();
  if (error) throw error;

  const [from, to] = String(b.period).replace(/[[)"]/g, '').split(',');
  const car = b.cars as unknown as { make: string; model: string };
  const branch = b.branches as unknown as { name: string; timezone: string };
  const site = Deno.env.get('SITE_URL') ?? 'http://localhost:5173';
  const email = TEMPLATES[kind]({
    locale: b.locale as Lang,
    reference: b.reference,
    contactName: b.contact_name,
    carName: `${car.make} ${car.model}`,
    branchName: branch.name,
    timezone: branch.timezone,
    pickupAt: new Date(from!),
    returnAt: new Date(to!),
    pickupType: b.pickup_type as PickupType,
    deliveryAddress: b.delivery_address,
    total: b.total_price,
    currency: b.currency as Currency,
    manageUrl: `${site}/${b.locale}/booking/${b.reference}`,
  });

  const response = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      from: Deno.env.get('EMAIL_FROM') ?? 'GoFleet <onboarding@resend.dev>',
      to: [b.contact_email],
      subject: email.subject,
      html: email.html,
      text: email.text,
    }),
  });
  if (!response.ok) throw new Error(`Resend ${response.status}: ${await response.text()}`);
}
