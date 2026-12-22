import 'dotenv/config';
import { createApp } from './app.ts';
import { environment } from './config/environment.ts';

const app = createApp({ env: environment });

app.listen(environment.port, '0.0.0.0', () => {
  const configured = Boolean(environment.playbackProviderUrl);
  console.log(
    `[sonora-playback-resolver] listening on http://localhost:${environment.port} ` +
      `(env=${environment.nodeEnv}, provider=${environment.playbackProvider}, configured=${configured})`,
  );
});
