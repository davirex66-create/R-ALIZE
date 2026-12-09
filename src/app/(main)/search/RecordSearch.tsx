"use client";

import { useEffect } from "react";
import { recordSearchAction } from "@/app/actions/settings";

export function RecordSearch({ q }: { q: string }) {
  useEffect(() => {
    if (q) void recordSearchAction(q);
  }, [q]);
  return null;
}
