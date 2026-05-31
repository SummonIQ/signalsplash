# @summoniq/signalsplash-server-sdk

Server SDK for SignalSplash Pro API access.

## Installation

```bash
npm install @summoniq/signalsplash-server-sdk
```

## Usage

```ts
import { SignalSplashServerSdk } from '@summoniq/signalsplash-server-sdk';

const sdk = new SignalSplashServerSdk({
  apiKey: process.env.SIGNALSPLASH_API_KEY!,
});

const summary = await sdk.summary({
  appId: 'signalsplash',
});

const overview = await sdk.overview({
  appId: 'signalsplash',
  from: Date.now() - 7 * 86400000,
  to: Date.now(),
  timezone: 'America/Los_Angeles',
});
```

## Available methods

- `summary({ appId, from?, to? })`
- `daily({ appId, from?, to? })`
- `sessions({ appId, from?, to?, limit?, offset? })`
- `events({ appId, from?, to?, type?, limit?, offset? })`
- `users({ appId, from?, to?, search?, limit?, offset? })`
- `overview({ appId, from?, to?, timezone? })`
- `activityHeatmap({ appId, from?, to?, timezone? })`
- `funnel({ appId, from?, to?, limit? })`
- `trafficSources({ appId, from?, to? })`
- `webVitals({ appId, from?, to? })`
- `clickstream({ sessionId })`

All requests use `Authorization: Bearer <SIGNALSPLASH_API_KEY>` against
`https://signalsplash.com/api/public/v1/*` by default. API keys can be created
from SignalSplash dashboard settings on Pro accounts.
