import type { JobType, RiskLevel } from '../types';

export interface WorkRestCycle {
  workMinutes: number;
  restMinutes: number;
}

/**
 * Editable work–rest minutes by job type and risk level.
 * PROTOTYPE ONLY — NOT VALIDATED REGULATORY OR MEDICAL STANDARDS.
 * Heavy physical jobs (construction, farming) receive shorter work blocks
 * and longer rest blocks as an illustrative starting point.
 */
export const WORK_REST_RULES: Record<JobType, Record<RiskLevel, WorkRestCycle>> = {
  rider: {
    green: { workMinutes: 60, restMinutes: 5 },
    yellow: { workMinutes: 45, restMinutes: 10 },
    orange: { workMinutes: 30, restMinutes: 15 },
    red: { workMinutes: 15, restMinutes: 20 },
  },
  construction: {
    green: { workMinutes: 50, restMinutes: 10 },
    yellow: { workMinutes: 35, restMinutes: 15 },
    orange: { workMinutes: 25, restMinutes: 20 },
    red: { workMinutes: 15, restMinutes: 30 },
  },
  farming: {
    green: { workMinutes: 50, restMinutes: 10 },
    yellow: { workMinutes: 40, restMinutes: 15 },
    orange: { workMinutes: 25, restMinutes: 20 },
    red: { workMinutes: 15, restMinutes: 25 },
  },
};

export const JOB_TYPES: JobType[] = ['rider', 'construction', 'farming'];

export function getWorkRestRule(jobType: JobType, riskLevel: RiskLevel): WorkRestCycle {
  return WORK_REST_RULES[jobType]?.[riskLevel] ?? { workMinutes: 30, restMinutes: 15 };
}
