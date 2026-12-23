/** Index de la dernière étape construite à cette année ; -1 avant la première (la maquette est alors vide). */
export const stageAt = (stages: readonly { year: string }[], year: number | null): number =>
  year === null ? -1 : stages.reduce((found, stage, index) => (Number.parseInt(stage.year, 10) <= year ? index : found), -1);
