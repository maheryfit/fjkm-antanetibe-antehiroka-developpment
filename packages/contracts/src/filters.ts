import { z } from 'zod';

/** Filtres des listes du back office : une colonne texte « contient », sans casse ni accents. */
export const textFilter = z.string().trim().max(100).optional();
/** Jour `AAAA-MM-JJ`, compté dans le fuseau d'affichage ; les deux bornes sont incluses. */
const dayFilter = z.iso.date().optional();
export const yearFilter = z.coerce.number().int().min(1500).max(2100).optional();
export const dayRange = { from: dayFilter, to: dayFilter };
export const yearRange = { 'filter[yearFrom]': yearFilter, 'filter[yearTo]': yearFilter };
