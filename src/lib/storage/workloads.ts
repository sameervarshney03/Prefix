import { workloadsSchema, type Workload } from "@/features/workloads/schema";
import { models } from "@/features/pricing/catalog";
export const storageKey = "prefix.workloads.v1";
export function decodeStored(raw: string | null): Workload[] | null {
  try {
    if (!raw || raw.length > 100_000) return null;
    const data = JSON.parse(raw);
    if (data.version !== 1) return null;
    if (!Array.isArray(data.workloads)) return null;
    const available = data.workloads.filter((row: unknown) => {
      if (typeof row !== "object" || row === null) return false;
      const item = row as Record<string, unknown>;
      return models.some(
        (model) =>
          model.id === item.modelId && model.provider === item.provider,
      );
    });
    const parsed = workloadsSchema.safeParse(available);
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
