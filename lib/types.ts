export type Category = { id: string; name: string; position: number };

export type Variant = {
  id: string;
  label: string;
  price: number;
  compare_at_price: number | null;
  stock: number;
  position: number;
};

export type Media = {
  id: string;
  kind: "image" | "video";
  path: string;
  thumb_path: string | null;
  width: number;
  height: number;
  bytes: number;
  position: number;
};

export type Product = {
  id: string;
  slug: string;
  name: string;
  brand: string;
  description: string;
  category_id: string | null;
  active: boolean;
  featured: boolean;
  created_at: string;
  variants: Variant[];
  media: Media[];
};

export type Settings = {
  name: string;
  tagline: string;
  whatsapp: string;
  currency: string;
  delivery_info: string;
};

export type OrderStatus = "pendiente" | "pagado" | "entregado" | "cancelado";

export type Order = {
  id: string;
  number: number;
  customer_name: string;
  phone: string;
  notes: string;
  status: OrderStatus;
  total: number;
  created_at: string;
  items: { id: string; product_name: string; variant_label: string; unit_price: number; quantity: number }[];
};

export type PlacedOrder = {
  number: number;
  total: number;
  items: { name: string; label: string; price: number; quantity: number }[];
};
