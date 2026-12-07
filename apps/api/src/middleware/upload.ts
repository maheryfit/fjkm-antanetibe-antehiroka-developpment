import type { RequestHandler } from 'express';
import { AppError } from '../lib/errors.js';

/** Marge pour les champs texte et les séparateurs du formulaire. */
const FORM_ALLOWANCE = 65_536;

/** Lit un formulaire `multipart/form-data` avec l'analyseur de Node, sans dépasser la taille permise. */
export const multipartBody =
  (maxFileBytes: number): RequestHandler =>
  async (req, _res, next) => {
    if (!req.is('multipart/form-data')) throw new AppError('UNSUPPORTED_MEDIA_TYPE');
    const limit = maxFileBytes + FORM_ALLOWANCE;
    const chunks: Buffer[] = [];
    let size = 0;
    // Le surplus est lu puis jeté : couper la connexion priverait le client de la réponse 413.
    for await (const chunk of req as AsyncIterable<Buffer>) {
      size += chunk.length;
      if (size <= limit) chunks.push(chunk);
    }
    if (size > limit) throw new AppError('PAYLOAD_TOO_LARGE');

    const form = await new Response(new Uint8Array(Buffer.concat(chunks)), {
      headers: { 'content-type': req.get('content-type') ?? '' },
    })
      .formData()
      .catch((error: unknown) => {
        throw new AppError('BAD_REQUEST', { cause: error });
      });
    const entries = [...form];
    const names = entries.map(([name]) => name);
    const repeated = names.find((name, index) => names.indexOf(name) !== index);
    if (repeated !== undefined) {
      throw new AppError('VALIDATION_ERROR', { errors: [{ field: repeated, code: 'invalid', message: 'Field sent more than once.' }] });
    }
    if (entries.some(([, value]) => typeof value !== 'string' && value.size > maxFileBytes)) throw new AppError('PAYLOAD_TOO_LARGE');
    req.body = Object.fromEntries(entries);
    next();
  };
