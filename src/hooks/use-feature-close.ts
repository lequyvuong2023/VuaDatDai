import { useEffect, useRef } from "react";
import { guardFeatureClose } from "@/lib/feature-close";

export function useFeatureClose(leave: () => Promise<boolean>) {
  const latest = useRef(leave);
  latest.current = leave;
  useEffect(() => guardFeatureClose(() => latest.current()), []);
}