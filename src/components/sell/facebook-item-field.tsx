import { Input } from "@/components/ui/input";

export function FacebookItemField({ value }: { value?: string | null }) {
  return (
    <label className="block space-y-2 text-sm font-medium">
      <span>Facebook Marketplace item link (optional)</span>
      <Input type="url" name="facebookItem" defaultValue={value ?? ""} maxLength={2048}
        autoComplete="off" placeholder="https://www.facebook.com/marketplace/item/…"
        className="h-12 text-base" />
      <span className="block text-xs font-normal leading-5 text-muted-foreground">
        Already selling this item on Facebook? Open your listing in a browser and paste its address.
      </span>
    </label>
  );
}
