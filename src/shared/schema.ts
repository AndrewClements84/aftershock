import { z } from 'zod';

export const serviceIds = [
  'gateway',
  'checkout',
  'payments',
  'inventory',
  'catalogue',
  'recommendations',
] as const;
export type ServiceId = (typeof serviceIds)[number];
export const experimentSchema = z
  .object({
    version: z.literal(1),
    name: z.string().trim().min(1).max(80),
    seed: z.number().int().min(1).max(2147483647),
    traffic: z.number().int().min(40).max(500),
    fault: z.enum(['latency', 'outage', 'surge']),
    target: z.enum(serviceIds),
    faultStart: z.number().int().min(5).max(35),
    faultDuration: z.number().int().min(5).max(20),
    retries: z.number().int().min(0).max(3),
    circuitBreaker: z.boolean(),
    retryBudget: z.boolean(),
    extraCapacity: z.boolean(),
  })
  .strict()
  .refine((value) => value.fault !== 'surge' || value.target === 'gateway', {
    message: 'Traffic surges must target the gateway.',
    path: ['target'],
  });
export type Experiment = z.infer<typeof experimentSchema>;
export const defaultExperiment: Experiment = {
  version: 1,
  name: 'The payment domino',
  seed: 42,
  traffic: 180,
  fault: 'latency',
  target: 'payments',
  faultStart: 12,
  faultDuration: 20,
  retries: 2,
  circuitBreaker: false,
  retryBudget: false,
  extraCapacity: false,
};
export const presets: { id: string; title: string; description: string; config: Experiment }[] = [
  {
    id: 'domino',
    title: 'The payment domino',
    description: 'One slow dependency. A very long shadow.',
    config: defaultExperiment,
  },
  {
    id: 'blackout',
    title: 'The inventory blackout',
    description: 'A hard outage tests your recovery plan.',
    config: {
      ...defaultExperiment,
      name: 'The inventory blackout',
      fault: 'outage',
      target: 'inventory',
    },
  },
  {
    id: 'stampede',
    title: 'The midnight stampede',
    description: 'Three times the visitors. Same infrastructure.',
    config: {
      ...defaultExperiment,
      name: 'The midnight stampede',
      fault: 'surge',
      target: 'gateway',
      traffic: 200,
    },
  },
];
