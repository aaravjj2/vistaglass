import type { FC } from 'react';
import type { A2uiNodeViewProps } from '@/app/lib/a2ui/catalog.tsx';
import { VistaglassProposal } from './VistaglassProposal.tsx';
import { VistaglassEstate } from './VistaglassEstate.tsx';
import { VistaglassTour } from './VistaglassTour.tsx';
import { VistaglassCollections } from './VistaglassCollections.tsx';
export const AGENT_SURFACE_COMPONENTS:Record<string,FC<A2uiNodeViewProps>>={VistaglassProposal,VistaglassEstate,VistaglassTour,VistaglassCollections};
