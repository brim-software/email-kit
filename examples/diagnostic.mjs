// Load .env in the consuming app, then delegate to the shared diagnostic commands.
import { runEmailCommand } from '@brim-software/email-kit/development';

await runEmailCommand(process.argv.slice(2), process.env);
