import { app } from 'electron';
import { startDesktop } from './window.mjs';

void startDesktop().catch(error => {
  console.error(error);
  app.exit(1);
});
