# `@whereby.com/browser-sdk`

The Whereby browser SDK is a library for seamless integration of [Whereby](https://whereby.com/) video calls into your web application. You can use it to build a [completely custom integration](https://docs.whereby.com/whereby-101/create-your-video/in-a-web-page/using-whereby-react-hooks-build-a-telehealth-app) of Whereby-powered video calls using [React Hooks](https://docs.whereby.com/reference/react-hooks-reference), or you can also embed pre-built Whereby rooms in a web application [using a Web Component](https://docs.whereby.com/whereby-101/create-your-video/in-a-web-page/using-the-whereby-embed-element).

## Installation

```shell
npm install @whereby.com/browser-sdk
```

or

```shell
yarn add @whereby.com/browser-sdk
```
or

```shell
pnpm add @whereby.com/browser-sdk
```

## Usage

> [!IMPORTANT]
> In order to make use of this functionality, you must have a Whereby account
> from which you can create room URLs, either [manually or through the Whereby
> API](https://docs.whereby.com/whereby-101/creating-and-deleting-rooms).

### React hooks

#### WherebyProvider

Render `WherebyProvider` above every component that uses the hooks. By default it
creates its own `WherebyClient` and destroys it when the provider unmounts.

```js
import { WherebyProvider } from "@whereby.com/browser-sdk/react";

function App() {
    return (
        <WherebyProvider>
            <MyCallUX />
        </WherebyProvider>
    );
}
```

If your app keeps logic outside React, for example in a Redux store, create the
client yourself and pass it in with the `client` prop. Code outside React can
then call the client and subscribe to its events, while the hooks inside the
provider use the same client.

```js
import { WherebyClient, WherebyProvider } from "@whereby.com/browser-sdk/react";

const client = new WherebyClient();
const store = createAppStore({ client }); // your own state layer

function App() {
    return (
        <WherebyProvider client={client}>
            <MyCallUX />
        </WherebyProvider>
    );
}
```

You own a client you pass in: the provider never calls `destroy()` on it, so it
survives the provider unmounting and remounting. Call `client.destroy()`
yourself when you no longer need it.

#### useLocalMedia

The `useLocalMedia` hook enables preview and selection of local devices (camera
& microphone) prior to establishing a connection within a Whereby room. Use
this hook to build rich pre-call experiences, allowing end users to confirm
their device selection up-front. This hook works seamlessly with the
`useRoomConnection` hook described below.

```js
import { useLocalMedia, VideoView } from "@whereby.com/browser-sdk/react";

function MyPreCallUX() {
    const localMedia = useLocalMedia({ audio: false, video: true });

    const { currentCameraDeviceId, cameraDevices, localStream } = localMedia.state;
    const { setCameraDevice, toggleCameraEnabled } = localMedia.actions;

    return (
        <div className="preCallView">
            {/* Render any UI, making use of state */}
            {cameraDevices.map((d) => (
                <p
                    key={d.deviceId}
                    onClick={() => {
                        if (d.deviceId !== currentCameraDeviceId) {
                            setCameraDevice(d.deviceId);
                        }
                    }}
                >
                    {d.label}
                </p>
            ))}
            <VideoView muted stream={localStream} />
        </div>
    );
}
```

##### Blur background and noise reduction

`useLocalMedia` turns a camera effect, such as background blur, and noise
reduction for the microphone on and off. Both work before joining a room and
carry over when you join.

```js
import {
    getUsableCameraEffectPresets,
    isAudioDenoiserSupported,
    useLocalMedia,
} from "@whereby.com/browser-sdk/react";

function EffectSwitches() {
    const { state, actions } = useLocalMedia({ audio: true, video: true });
    const [canBlur, setCanBlur] = React.useState(false);
    const [canReduceNoise, setCanReduceNoise] = React.useState(false);

    React.useEffect(() => {
        getUsableCameraEffectPresets().then((presets) => setCanBlur(presets.includes("blur")));
        isAudioDenoiserSupported().then(setCanReduceNoise);
    }, []);

    return (
        <>
            <input
                type="checkbox"
                checked={state.cameraEffectId === "blur"}
                disabled={!canBlur || state.isSwitchingCameraEffect}
                onChange={(e) => (e.target.checked ? actions.switchCameraEffect("blur") : actions.clearCameraEffect())}
            />
            <input
                type="checkbox"
                checked={state.isAudioDenoiserEnabled}
                disabled={!canReduceNoise || state.isSwitchingAudioDenoiser}
                onChange={(e) => (e.target.checked ? actions.enableAudioDenoiser() : actions.disableAudioDenoiser())}
            />
        </>
    );
}
```

- `getUsableCameraEffectPresets()` lists the effects this browser can run:
  `"slight-blur"`, `"blur"`, `"heavy-blur"` and image backgrounds. It's empty
  where camera effects can't run. Safari runs them when it has WebGL2.
  `switchCameraEffectCustom(imageUrl)` sets your own background image.
- `isAudioDenoiserSupported()` says whether noise reduction can run.
- The actions reject when the effect or noise reduction fails, or the browser
  can't run it. The error is also in `cameraEffectError` and
  `audioDenoiserError` until the next switch.
- `cameraEffectId` is the effect that's on, or `null`. Picked with the camera
  off, it starts when the camera is turned on. `isAudioDenoiserEnabled` stays
  on when the microphone is switched.
- The effects load their code, models and images on demand from
  `https://cdn.srv.whereby.com`. With a Content Security Policy, allow that
  origin in `script-src`, `connect-src`, `img-src` and `media-src`, and allow
  `'wasm-unsafe-eval'` in `script-src`.

The same actions on `useRoomConnection` still work, but are deprecated.

#### useRoomConnection

The `useRoomConnection` hook provides a way to connect participants in a given
room, subscribe to state updates, and perform actions on the connection, like
toggling camera or microphone.

Note: from V3 this requires the `WherebyProvder` as a parent of this component. See [the docs](https://docs.whereby.com/reference/react-hooks-reference/guides-and-concepts/migrate-from-version-2.x-to-3) for details 

```js
import { useEffect } from "react"
import { useRoomConnection } from "@whereby.com/browser-sdk/react";

function MyCallUX( { roomUrl, localStream }) {
    const { state, actions, components } = useRoomConnection(
        "<room_url>"
        {
            localMedia: null, // Supply localMedia from `useLocalMedia` hook, or constraints
            localMediaConstraints: {
                audio: true,
                video: true,
            }
        }
    );

    const { connectionState, remoteParticipants } = state;
    const { toggleCamera, toggleMicrophone, joinRoom, leaveRoom } = actions;
    const { VideoView } = components;
    
    useEffect(() => {
        /* join the room when this component renders */
        joinRoom()
        return () => leaveRoom()
    }, [])

    return <div className="videoGrid">
        { /* Render any UI, making use of state */ }
        { remoteParticipants.map((p) => (
            <VideoView key={p.id} stream={p.stream} />
        )) }
    </div>;
}

```

#### Usage with Next.js

If you are integrating these React hooks with Next.js, you need to ensure your
custom video experience components are rendered client side, as the underlying
APIs we use are only available in the browser context. Simply add `"use
client";` to the top of component, like in the following example:

```js
"use client";

import { VideoView, useLocalMedia } from "@whereby.com/browser-sdk/react";

export default function MyNextVideoExperience() {
    const { state, actions } = useLocalMedia({ audio: false, video: true });

    return <p>{state.localStream && <VideoView muted stream={state.localStream} />}</p>;
}
```

### Web component for embedding

Use the `<whereby-embed />` web component to make use of Whereby's pre-built responsive UI. Refer to our [guide](https://docs.whereby.com/whereby-101/create-your-video/in-a-web-page/using-the-whereby-embed-element) and
[Web Component Reference](https://docs.whereby.com/reference/using-the-whereby-embed-element)
to learn which attributes are supported, how to listen to events, and send commands.

#### React

```js
import "@whereby.com/browser-sdk/embed";

const MyComponent = ({ roomUrl }) => {
    return <whereby-embed chat="off" room={roomUrl} />;
};

export default MyComponent;
```

#### In plain HTML

You can import it in your project as follows:

```
import "@whereby.com/browser-sdk/embed"
```

And embed rooms using the Web Component.

```
<html>
    <body>
        <div class="container">
            <whereby-embed room="some-room" />
        </div>
    </body>
</html>
```

> [!NOTE]
> Although we have just higlighted two combinations of how to load and use the
> web component, it should be possible to use this library with all the major
> frontend frameworks and bundlers.
>
> If you don't want to use a bundler, you can use a script tag, like so:
>
> ```
> <script src="https://cdn.srv.whereby.com/embed/v2-embed.js"></script>
> ```

## Migrating from v1 to v2

Migration from v1 to v2 is only relevant for users of the `<whereby-embed />`
web component. The following changes are necessary when upgrading to v2:

-   If you import the web component in your app, you need to add `/embed` to the
    import path, like so `import "whereby.com/browser-sdk/embed"`
-   If you load the web component using a `<script>` tag, the src needs to be
    changed to `https://cdn.srv.whereby.com/embed/v2-embed.js`. In addition, the
    `type="module"` attribute is no longer required and can be removed.

The functionality of the web component should be exactly as the latest version
on the v1 branch, but a TypeScript definition is now available for projects
using this language.

## Migrating from version v2.x to v3

Version 3 of the browser-sdk contains three breaking changes:
- WherebyProvider is now required to be rendered, and all usage of browser-sdk needs to be in children of the provider.
- useRoomConnection does not automatically join the room any longer. It's required to manually call joinRoom() from useRoomConnection.actions
- useRoomConnection.components is deprecated.

See [here](https://docs.whereby.com/reference/react-hooks-reference/guides-and-concepts/migrate-from-version-2.x-to-3) for more details
