import { PrerequisiteEdge } from '../../../models/prerequisite';

// Sucht aus allen Kanten die direkten und indirekten Vorgaenger bzw. Nachfolger eines Moduls heraus.
// analog zu prerequisite-graph-layout.ts.

export function getPredecessorEdges(allEdges: PrerequisiteEdge[], moduleId: number): PrerequisiteEdge[] {
  const prerequisiteEdges: PrerequisiteEdge[] = [];
  const modulesToCheck: number[] = [moduleId];

  while (modulesToCheck.length > 0) {
    const currentModuleId = modulesToCheck.shift()!;

    for (const edge of allEdges) {
      if (edge.successorModuleId === currentModuleId && !prerequisiteEdges.some((e) => e.id === edge.id)) {
        prerequisiteEdges.push(edge);
        modulesToCheck.push(edge.predecessorModuleId);
      }
    }
  }

  return prerequisiteEdges;
}

export function getSuccessorEdges(allEdges: PrerequisiteEdge[], moduleId: number): PrerequisiteEdge[] {
  const prerequisiteEdges: PrerequisiteEdge[] = [];
  const modulesToCheck: number[] = [moduleId];

  while (modulesToCheck.length > 0) {
    const currentModuleId = modulesToCheck.shift()!;

    for (const edge of allEdges) {
      if (edge.predecessorModuleId === currentModuleId && !prerequisiteEdges.some((e) => e.id === edge.id)) {
        prerequisiteEdges.push(edge);
        modulesToCheck.push(edge.successorModuleId);
      }
    }
  }

  return prerequisiteEdges;
}
