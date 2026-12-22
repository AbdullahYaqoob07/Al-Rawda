import { z } from "zod";
import { PILOT } from "@/content/pilot";
import { addDays, isValidYmd } from "./dates";
import type { Cohort } from "./types";

export const cohortSchema = z.object({
  name: z.string().trim().min(1).max(100),
  schedule: z.string().trim().min(1).max(200),
  startDate: z.string().refine(isValidYmd),
  endDate: z.string().refine(isValidYmd),
  capacity: z.number().int().positive().safe(),
  feeCents: z.number().int().nonnegative().safe(),
}).refine((c) => c.endDate >= c.startDate);

export function newCohort(input: z.infer<typeof cohortSchema>): Cohort {
  return {
    ...input,
    id: crypto.randomUUID(),
    seatsTaken: 0,
    status: "open",
    currency: PILOT.currency,
    accessPeriod: `Classroom access until ${addDays(input.endDate, 14)} (two weeks after the last class)`,
  };
}
