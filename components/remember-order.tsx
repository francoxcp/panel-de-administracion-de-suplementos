"use client";

import { useEffect } from "react";
import { saveOrder } from "@/lib/saved-orders";

export function RememberOrder({ id, number }: { id: string; number: number }) {
  useEffect(() => saveOrder({ id, number }), [id, number]);
  return null;
}
