import { revokeAllSessions } from './commands.js';
import { runCommand } from './run.js';

await runCommand(async (deps) => `Sessions coupées : ${await revokeAllSessions(deps)}`);
