"use client";

import { useQuery } from "convex/react";
import { useMemo } from "react";
import { api } from "@/convex/_generated/api";
import { assistedCheck, type AssistedCheck } from "@/shared/lib/assisted";
import { bodyWeightAt, type VolumeOptions } from "@/shared/lib/volume";

/**
 * What the app needs to count volume the right way for assisted exercises:
 * which exercises are assisted, and her body weight at a given moment.
 */
export function useVolumeOptions(): {
  assisted: AssistedCheck;
  at: (ts: number) => VolumeOptions;
} {
  const prefs = useQuery(api.exercises.getAssistedPrefs);
  const measurements = useQuery(api.measurements.list);
  return useMemo(() => {
    const assisted = assistedCheck(prefs ?? []);
    const weighings = measurements ?? [];
    return { assisted, at: (ts: number) => ({ assisted, bodyWeight: bodyWeightAt(weighings, ts) }) };
  }, [prefs, measurements]);
}
