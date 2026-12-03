/** Horloge injectée dans les services : les tests avancent le temps sans attendre. */
export type Clock = () => Date;
export const systemClock: Clock = () => new Date();
