# `@whereby.com/camera-effects`

Adds effects on top of camera stream.

Provides a set of presets that can be used to add effects to a camera stream.
`@whereby.com/core` and `@whereby.com/browser-sdk` use it; see Usage below.
Static assets (images and webassembly files) are hosted on a CDN (`https://cdn.srv.whereby.com`)
and loaded at runtime.

## Usage

Don't install or import this package in your app. `@whereby.com/core` depends
on it and loads it on demand, the first time an effect is turned on, so apps
that don't use effects don't load it.

Use it through the local media client instead:

- `@whereby.com/browser-sdk/react`: `switchCameraEffect`, `switchCameraEffectCustom`
  and `clearCameraEffect` in the actions of `useLocalMedia`, and `cameraEffectId`,
  `isSwitchingCameraEffect` and `cameraEffectError` in its state. See the
  [browser-sdk README](../browser-sdk/README.md#blur-background-and-noise-reduction).
- `@whereby.com/core`: the same methods on `client.getLocalMedia()`.

```typescript
import { WherebyClient, getUsableCameraEffectPresets } from "@whereby.com/core";

const client = new WherebyClient();
const localMedia = client.getLocalMedia();

await localMedia.startMedia({ audio: true, video: true });

if ((await getUsableCameraEffectPresets()).includes("blur")) {
    try {
        await localMedia.switchCameraEffect("blur");
    } catch (error) {
        // The effect failed to start. The error is also in localMedia.getState().cameraEffectError
    }
}
```

`getUsableCameraEffectPresets` lists the presets this browser can run. It's empty
where camera effects can't run. Safari runs them when it has WebGL2.

## Development

Can be tested in storybook. Since the static assets are hosted on a CDN,
we have two ways of testing locally:

1. Add the environment variable `REACT_APP_IS_DEV=true` to your local `.env` file.
This will make the library load assets from the local assets folder.

2. If you don't use the env variable, or it's set to `false`, the static assets
will be loaded from the CDN as in production.
