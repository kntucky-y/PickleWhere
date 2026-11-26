/** Map an amenity label to a Material Symbols icon name. */
export function amenityIcon(amenity: string): string {
  const a = amenity.toLowerCase();
  if (a.includes("park")) return "local_parking";
  if (a.includes("air") || a.includes("a/c") || a.includes("condition")) return "ac_unit";
  if (a.includes("restroom") || a.includes("toilet")) return "wc";
  if (a.includes("shower")) return "shower";
  if (a.includes("rental") || a.includes("paddle")) return "pickleball";
  if (a.includes("water")) return "local_drink";
  if (a.includes("light")) return "lightbulb";
  if (a.includes("cafe") || a.includes("café") || a.includes("food")) return "restaurant";
  if (a.includes("shop") || a.includes("pro shop")) return "storefront";
  if (a.includes("wifi")) return "wifi";
  if (a.includes("court")) return "stadium";
  return "check_circle";
}
