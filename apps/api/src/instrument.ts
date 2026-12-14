// Chargé avant l'application (`--import`) : le SDK s'accroche aux modules au moment où ils sont importés.
import * as Sentry from '@sentry/node';
import { config } from './config/index.js';
import { sentryOptions } from './lib/sentry.js';

const options = sentryOptions(config);
if (options) Sentry.init(options);
