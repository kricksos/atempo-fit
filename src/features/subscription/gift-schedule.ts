import type Stripe from "stripe";

type Phase = Stripe.SubscriptionSchedule.Phase;
type ScheduleUpdate = Stripe.SubscriptionScheduleUpdateParams;

export function buildGiftSchedule(phase: Phase, startsAt: number, endsAt: number): ScheduleUpdate {
  if (!Number.isInteger(startsAt) || !Number.isInteger(endsAt) || endsAt <= startsAt || phase.end_date !== startsAt) {
    throw new Error("Las fechas del regalo no coinciden con el periodo de Stripe.");
  }
  if (phase.items.length !== 1 || phase.discounts.length || phase.add_invoice_items.length || phase.trial_end !== null ||
      phase.application_fee_percent !== null || phase.billing_thresholds !== null || phase.on_behalf_of !== null ||
      phase.transfer_data !== null || phase.invoice_settings !== null || phase.trial || phase.automatic_tax?.enabled) {
    throw new Error("Esta suscripción tiene una configuración que requiere revisión antes de asignar el regalo.");
  }
  const item = phase.items[0];
  if (item.discounts.length || item.billing_thresholds !== null) {
    throw new Error("Esta suscripción tiene descuentos o condiciones que requieren revisión.");
  }
  const price = typeof item.price === "string" ? item.price : item.price.id;
  const itemParams = {
    price,
    ...(item.quantity !== undefined ? { quantity: item.quantity } : {}),
    ...(item.metadata ? { metadata: item.metadata } : {}),
    ...(item.tax_rates ? { tax_rates: item.tax_rates.map((tax) => tax.id) } : {}),
  };
  const paymentMethod = phase.default_payment_method;
  const common = {
    items: [itemParams],
    currency: phase.currency,
    ...(phase.metadata ? { metadata: phase.metadata } : {}),
    ...(phase.description !== null ? { description: phase.description } : {}),
    ...(phase.collection_method ? { collection_method: phase.collection_method } : {}),
    ...(phase.default_tax_rates ? { default_tax_rates: phase.default_tax_rates.map((tax) => tax.id) } : {}),
    ...(paymentMethod ? { default_payment_method: typeof paymentMethod === "string" ? paymentMethod : paymentMethod.id } : {}),
    ...(phase.automatic_tax ? { automatic_tax: { enabled: phase.automatic_tax.enabled } } : {}),
  };
  return {
    end_behavior: "release",
    proration_behavior: "none",
    phases: [
      { ...common, start_date: phase.start_date, end_date: startsAt, proration_behavior: "none", ...(phase.billing_cycle_anchor ? { billing_cycle_anchor: phase.billing_cycle_anchor } : {}) },
      { ...common, start_date: startsAt, end_date: endsAt, trial_end: endsAt, proration_behavior: "none" },
    ],
  };
}
