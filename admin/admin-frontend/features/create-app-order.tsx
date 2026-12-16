"use client";
import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { api } from "../lib/api";

type Address = { name: string; phone: string; address: string; area: string; plusCode: string; latitude: string; longitude: string };
type Quote = { quoteId: string; environment: string; fare: { amountPaise: number }; riderEarningsPaise: number; incentivePaise: number; expiresAt: string };
const emptyAddress: Address = { name: "", phone: "", address: "", area: "Erode", plusCode: "", latitude: "", longitude: "" };

export function CreateAppOrder({ environment, pricingReady, onConfigurePricing }: { environment?: "test" | "live"; pricingReady: boolean; onConfigurePricing: () => void }) {
  const client = useQueryClient();
  const [pickup, setPickup] = useState<Address>({ ...emptyAddress });
  const [dropoff, setDropoff] = useState<Address>({ ...emptyAddress });
  const [reference, setReference] = useState("");
  const [quote, setQuote] = useState<Quote | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const point = (address: Address) => ({ latitude: Number(address.latitude), longitude: Number(address.longitude), plusCode: address.plusCode });
  async function submit() {
    setBusy(true); setError(""); setSuccess("");
    try {
      if (!quote) {
        setQuote(await api<Quote>("/admin/delivery/quote", { method: "POST", body: JSON.stringify({ pickup: point(pickup), dropoff: point(dropoff) }) }));
      } else {
        const order = await api<{ id: string; environment: string; expiresAt: string }>("/admin/delivery/orders", {
          method: "POST", body: JSON.stringify({ quoteId: quote.quoteId, externalOrderId: reference,
            pickup: { ...pickup, ...point(pickup) }, dropoff: { ...dropoff, ...point(dropoff) }, paymentMode: "PREPAID" }),
        });
        setSuccess(`Order ${order.id} created in ${order.environment}. Available to eligible online riders until ${new Date(order.expiresAt).toLocaleTimeString()}.`);
        setQuote(null); setReference("");
        await client.invalidateQueries({ queryKey: ["app-deliveries"] });
      }
    } catch (error) { setError(error instanceof Error ? error.message : "Could not create order"); }
    finally { setBusy(false); }
  }
  return <form className="card stack order-create" onSubmit={event => { event.preventDefault(); void submit(); }}>
    <h2>Create mobile app order</h2>
    <p>Uses the rider app delivery environment{environment ? ` (${environment})` : ""}. Enter real pickup and delivery coordinates near your phone. This creates a prepaid delivery; use a unique reference for each order.</p>
    {!pricingReady && environment && <p className="notice" role="status">{environment === "live" ? "Live" : "Test"} delivery pricing must be saved and enabled before requesting a quote. <button type="button" onClick={onConfigurePricing}>Configure {environment} pricing</button></p>}
    <fieldset disabled={busy || !pricingReady} className="stack">
      <label>Order reference<input required maxLength={100} value={reference} onChange={event => { setReference(event.target.value); setQuote(null); }} placeholder="mobile-check-001" /></label>
      {([{ title: "Pickup", value: pickup, update: setPickup }, { title: "Delivery", value: dropoff, update: setDropoff }]).map(({ title, value, update }) =>
        <fieldset key={title} className="address-fields"><legend>{title}</legend>
          {(["name", "phone", "address", "area", "plusCode", "latitude", "longitude"] as const).map(key =>
            <label key={key}>{({ name: "Contact name", phone: "Phone", address: "Street address", area: "Area", plusCode: "Google Maps Plus Code", latitude: "Latitude", longitude: "Longitude" })[key]}
              <input required value={value[key]} type={key === "latitude" || key === "longitude" ? "number" : "text"}
                step={key === "latitude" || key === "longitude" ? "any" : undefined}
                min={key === "latitude" ? -90 : key === "longitude" ? -180 : undefined}
                max={key === "latitude" ? 90 : key === "longitude" ? 180 : undefined}
                minLength={key === "address" ? 5 : key === "plusCode" ? 3 : 1}
                maxLength={key === "address" ? 500 : key === "plusCode" ? 80 : 120}
                pattern={key === "phone" ? "\\+?[0-9]{10,15}" : undefined}
                onChange={event => { update({ ...value, [key]: event.target.value }); setQuote(null); }} />
            </label>)}
        </fieldset>)}
      {quote && <p>Fare: ₹{(quote.fare.amountPaise / 100).toFixed(2)} · Rider earnings: ₹{(quote.riderEarningsPaise / 100).toFixed(2)} (includes ₹{(quote.incentivePaise / 100).toFixed(2)} incentive) · {quote.environment} · Quote expires {new Date(quote.expiresAt).toLocaleTimeString()}</p>}
      <button disabled={busy} type="submit">{busy ? "Please wait…" : quote ? "Create prepaid order" : "Get delivery quote"}</button>
    </fieldset>
    {error && <p className="error" role="alert">{error}</p>}
    {success && <p role="status">{success}</p>}
  </form>;
}
