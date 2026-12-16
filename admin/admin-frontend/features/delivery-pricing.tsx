"use client";
import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { api } from "../lib/api";

export type DeliveryPricing = {
  environment: string;
  enabled: boolean;
  baseFeePaise: number;
  includedMeters: number;
  perKmPaise: number;
  minimumFeePaise: number;
  commissionPercent: number;
  nightChargePaise: number;
  incentivePaise: number;
  taxIncluded: boolean;
  version: number;
};

type Draft = Omit<DeliveryPricing, "environment" | "version">;
const fields: { key: keyof Pick<Draft, "baseFeePaise" | "includedMeters" | "perKmPaise" | "minimumFeePaise" | "commissionPercent" | "nightChargePaise" | "incentivePaise">; label: string; max: number }[] = [
  { key: "baseFeePaise", label: "Base fare (₹)", max: 1000000 },
  { key: "includedMeters", label: "Included distance (metres)", max: 100000 },
  { key: "perKmPaise", label: "Fare per extra kilometre (₹/km)", max: 100000 },
  { key: "minimumFeePaise", label: "Minimum fare (₹)", max: 1000000 },
  { key: "commissionPercent", label: "Platform commission (%)", max: 100 },
  { key: "nightChargePaise", label: "Night charge (₹)", max: 100000 },
  { key: "incentivePaise", label: "Rider incentive per completed order (₹)", max: 100000 },
];

export function PricingForm({ environment, pricing, canManage }: { environment: "test" | "live"; pricing?: DeliveryPricing; canManage: boolean }) {
  const client = useQueryClient();
  const [draft, setDraft] = useState<Draft | null>(null);
  const [saved, setSaved] = useState(false);
  const values: Draft = draft ?? (pricing ? {
    enabled: pricing.enabled, baseFeePaise: pricing.baseFeePaise, includedMeters: pricing.includedMeters,
    perKmPaise: pricing.perKmPaise, minimumFeePaise: pricing.minimumFeePaise,
    commissionPercent: pricing.commissionPercent, nightChargePaise: pricing.nightChargePaise,
    incentivePaise: pricing.incentivePaise ?? 0,
    taxIncluded: pricing.taxIncluded,
  } : { enabled: false, baseFeePaise: 5000, includedMeters: 2000, perKmPaise: 1000,
    minimumFeePaise: 5000, commissionPercent: 20, nightChargePaise: 0, incentivePaise: 0, taxIncluded: true });
  const update = (patch: Partial<Draft>) => { setDraft({ ...values, ...patch }); setSaved(false); };
  const save = useMutation({
    mutationFn: () => api<DeliveryPricing>(`/admin/delivery/pricing/${environment}`, { method: "PUT", body: JSON.stringify(values) }),
    onSuccess: pricing => {
      client.setQueryData<{ pricing: DeliveryPricing[] }>(["app-deliveries"], current => current && ({
        ...current,
        pricing: [...current.pricing.filter(item => item.environment !== environment), pricing],
      }));
      setDraft(null);
      setSaved(true);
      void client.invalidateQueries({ queryKey: ["app-deliveries"] });
    },
  });
  return <form className="card stack" onSubmit={event => { event.preventDefault(); save.mutate(); }}>
    <h3>{environment === "test" ? "Test" : "Live"} delivery pricing</h3>
    <p>{pricing ? `Version ${pricing.version} · ${pricing.enabled ? "Enabled" : "Disabled"}` : "No pricing saved yet"}</p>
    <p>The per kilometre rate applies after the included distance. The incentive increases rider earnings for delivered orders without increasing the customer fare.</p>
    <fieldset className="pricing-fields" disabled={!canManage || save.isPending}>
      <label><input type="checkbox" checked={values.enabled} onChange={event => update({ enabled: event.target.checked })} /> Enable quotes</label>
      <label><input type="checkbox" checked={values.taxIncluded} onChange={event => update({ taxIncluded: event.target.checked })} /> Fare includes tax</label>
      {fields.map(field => {
        const rupees = field.key.endsWith("Paise");
        return <label key={field.key}>{field.label}
          <input type="number" required min="0" max={rupees ? field.max / 100 : field.max}
            step={rupees || field.key === "commissionPercent" ? "0.01" : "1"}
            value={rupees ? values[field.key] / 100 : values[field.key]}
            onChange={event => update({ [field.key]: rupees ? Math.round(Number(event.target.value) * 100) : Number(event.target.value) })} />
        </label>;
      })}
      {canManage && <button type="submit" disabled={save.isPending || (values.enabled && !values.taxIncluded)}>{save.isPending ? "Saving..." : "Save pricing"}</button>}
    </fieldset>
    {save.error && <p className="error" role="alert">{save.error.message}</p>}
    {saved && <p role="status">Pricing saved.</p>}
  </form>;
}
