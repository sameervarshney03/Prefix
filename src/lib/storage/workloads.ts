import { workloadsSchema, type Workload } from "@/features/workloads/schema";
export const storageKey = "prefix.workloads.v1";
export function decodeStored(raw: string | null): Workload[] | null {
  try {
    if (!raw || raw.length > 100_000) return null;
    const data = JSON.parse(raw);
    if (data.version !== 1) return null;
    const parsed = workloadsSchema.safeParse(data.workloads);
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}
export function encodeStored(workloads: Workload[]) {
  return JSON.stringify({
    version: 1,
    workloads: workloadsSchema.parse(workloads),
  });
}
