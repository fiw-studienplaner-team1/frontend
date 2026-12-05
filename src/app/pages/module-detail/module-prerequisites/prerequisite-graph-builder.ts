import { PrerequisiteEdge } from '../../../models/prerequisite';

// Sucht aus allen Kanten die direkten und indirekten Vorgaenger bzw. Nachfolger eines Moduls heraus.
// analog zu prerequisite-graph-layout.ts.

export function getPredecessorEdges(allEdges: PrerequisiteEdge[], moduleId: number): PrerequisiteEdge[] {
  const prerequisiteEdges: PrerequisiteEdge[] = [];
  const moduleIdsToCheck: number[] = [moduleId];

  while (moduleIdsToCheck.length > 0) {
    const currentModuleId = moduleIdsToCheck.shift()!;

    for (const edge of allEdges) {
      if (edge.successorModuleId === currentModuleId && !prerequisiteEdges.some((e) => e.id === edge.id)) {
        prerequisiteEdges.push(edge);
        moduleIdsToCheck.push(edge.predecessorModuleId);
      }
    }
  }

  return prerequisiteEdges;
}

export function getSuccessorEdges(allEdges: PrerequisiteEdge[], moduleId: number): PrerequisiteEdge[] {
  const prerequisiteEdges: PrerequisiteEdge[] = [];
  const moduleIdsToCheck: number[] = [moduleId];

  while (moduleIdsToCheck.length > 0) {
    const currentModuleId = moduleIdsToCheck.shift()!;

    for (const edge of allEdges) {
      if (edge.predecessorModuleId === currentModuleId && !prerequisiteEdges.some((e) => e.id === edge.id)) {
        prerequisiteEdges.push(edge);
        moduleIdsToCheck.push(edge.successorModuleId);
      }
    }
  }

  return prerequisiteEdges;
}
