"use client";

import { cn } from "@/lib/utils";
import { IconBrandWaze, IconBrandWhatsapp, IconMapPin, IconPhone } from "@tabler/icons-react";

/** Numéro au format international pour WhatsApp (06 12 34 56 78 → 33612345678). */
export function whatsappNumber(phone: string): string | null {
  const raw = phone.trim();
  let digits = raw.replace(/\D/g, "");
  if (!digits) return null;
  if (raw.startsWith("00")) digits = digits.slice(2);
  else if (!raw.startsWith("+") && digits.startsWith("0") && digits.length === 10) digits = `33${digits.slice(1)}`;
  return digits.length >= 8 ? digits : null;
}

export const whatsappUrl = (phone: string) => {
  const n = whatsappNumber(phone);
  return n ? `https://wa.me/${n}` : null;
};

export const fullAddress = (street?: string | null, postalCode?: string | null, city?: string | null) =>
  [street?.trim(), [postalCode?.trim(), city?.trim()].filter(Boolean).join(" ")].filter(Boolean).join(", ");

export const wazeUrl = (address: string) => `https://waze.com/ul?q=${encodeURIComponent(address)}&navigate=yes`;

// Téléphone (→ WhatsApp) puis adresse (→ Waze) d'une commande.
// Les boutons ouvrent l'app sur le téléphone (ou le site web sur ordinateur).
export function OrderContact({
  phone,
  street,
  postalCode,
  city,
  className,
}: {
  phone?: string | null;
  street?: string | null;
  postalCode?: string | null;
  city?: string | null;
  className?: string;
}) {
  const address = fullAddress(street, postalCode, city);
  const wa = phone ? whatsappUrl(phone) : null;
  if (!phone && !address) return null;

  const row = "flex items-center gap-2 rounded-xl bg-neutral-50 py-1.5 pr-1.5 pl-3";
  const action =
    "flex h-9 shrink-0 items-center gap-1.5 rounded-lg px-3 text-sm font-semibold text-white active:scale-95";

  return (
    <div className={cn("space-y-1.5", className)}>
      {phone && (
        <div className={row}>
          <IconPhone className="size-4 shrink-0 text-neutral-400" />
          <a href={`tel:${phone.replace(/\s/g, "")}`} className="min-w-0 flex-1 truncate text-sm font-medium">
            {phone}
          </a>
          {wa && (
            <a href={wa} target="_blank" rel="noopener noreferrer" className={cn(action, "bg-[#25D366]")}>
              <IconBrandWhatsapp className="size-5" />
              WhatsApp
            </a>
          )}
        </div>
      )}
      {address && (
        <div className={row}>
          <IconMapPin className="size-4 shrink-0 text-neutral-400" />
          <span className="min-w-0 flex-1 text-sm leading-snug">{address}</span>
          <a href={wazeUrl(address)} target="_blank" rel="noopener noreferrer" className={cn(action, "bg-[#33CCFF]")}>
            <IconBrandWaze className="size-5" />
            Waze
          </a>
        </div>
      )}
    </div>
  );
}
