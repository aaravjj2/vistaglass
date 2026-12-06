import type { ComponentContract } from '../../vendor/agentplace-a2ui/contract-schema.ts';
import { VISTAGLASS_PROPOSAL } from './vistaglass-proposal.ts';
import { VISTAGLASS_ESTATE } from './vistaglass-estate.ts';
import { VISTAGLASS_TOUR } from './vistaglass-tour.ts';
import { VISTAGLASS_COLLECTIONS } from './vistaglass-collections.ts';
export const AGENT_SURFACE_CONTRACTS:Record<string,ComponentContract>={[VISTAGLASS_PROPOSAL.component]:VISTAGLASS_PROPOSAL,[VISTAGLASS_ESTATE.component]:VISTAGLASS_ESTATE,[VISTAGLASS_TOUR.component]:VISTAGLASS_TOUR,[VISTAGLASS_COLLECTIONS.component]:VISTAGLASS_COLLECTIONS};
