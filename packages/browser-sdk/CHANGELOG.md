# @whereby.com/browser-sdk

## 3.45.1

### Patch Changes

- ec8abf6: Lay out `VideoGrid` for its new size before the browser paints when its container resizes. Before, cells kept their old
  layout for 60 ms or more and could sit outside the container. During a continuous resize, such as dragging the window
  edge, the grid updates on the first change and again once the size settles.

## 3.45.0

### Minor Changes

- caf57ba: `useLocalMedia` state has `cameraPermission` and `microphonePermission`. Export the `DevicePermissionState` type.

### Patch Changes

- Updated dependencies [5e064db]
- Updated dependencies [c1fec19]
  - @whereby.com/core@1.37.0

## 3.44.2

### Patch Changes

- Updated dependencies [d0fa1b8]
- Updated dependencies [7cb4e30]
  - @whereby.com/core@1.36.0
  - @whereby.com/media@11.8.2

## 3.44.1

### Patch Changes

- Updated dependencies [f9c893c]
- Updated dependencies [5c68447]
- Updated dependencies [b131997]
  - @whereby.com/core@1.35.1

## 3.44.0

### Minor Changes

- 528f301: `useRoomConnection` state has `kickReason`: why you were removed from the room, `"end-meeting"` when the host ended
  the meeting for everyone or `"kick"` when the host removed you. It's null until you're kicked. The `KickReason` type
  lists every reason the server sends.

### Patch Changes

- 6bd58eb: Let participants who can't spotlight remove the spotlight from their own camera or screenshare, as in the Whereby app. `removeSpotlight(id)` no longer needs host privileges when `id` is one of the local participant's own client views. `VideoGrid`'s default participant menu shows Spotlight only to participants who can spotlight, and Remove spotlight on a participant's own spotlighted tiles.
- d91df98: Fix spotlighting a screenshare. `spotlightParticipant(id)` and `removeSpotlight(id)` (on `GridClient`, `RoomConnectionClient` and `useRoomConnection`) take a client view id: the participant's id for their camera, as before, or the screenshare's view id (`pres-<participantId>`) for their screenshare. Spotlight in `VideoGrid`'s participant menu now works on screenshare tiles, and spotlighting a camera no longer depends on the order of the client views.
- Updated dependencies [6868541]
- Updated dependencies [6bd58eb]
- Updated dependencies [176e6d4]
- Updated dependencies [d91df98]
  - @whereby.com/core@1.35.0
  - @whereby.com/media@11.8.1

## 3.43.6

### Patch Changes

- 03394c0: Play remote audio once in VideoView, from the video element its ref points to
- f10a2b2: Only set the audio output when a speaker is picked
- Updated dependencies [dd3038c]
- Updated dependencies [f10a2b2]
  - @whereby.com/core@1.34.6

## 3.43.5

### Patch Changes

- Updated dependencies [11a8d5e]
- Updated dependencies [e2e490a]
- Updated dependencies [82c61c7]
- Updated dependencies [22950fd]
  - @whereby.com/core@1.34.5

## 3.43.4

### Patch Changes

- Updated dependencies [ab9c9ac]
  - @whereby.com/core@1.34.4

## 3.43.3

### Patch Changes

- Updated dependencies [85e3cbd]
- Updated dependencies [7c9fc9d]
  - @whereby.com/core@1.34.3

## 3.43.2

### Patch Changes

- Updated dependencies [6813d42]
- Updated dependencies [6813d42]
- Updated dependencies [c3a1371]
  - @whereby.com/core@1.34.2

## 3.43.1

### Patch Changes

- Updated dependencies [0b023d1]
  - @whereby.com/core@1.34.1

## 3.43.0

### Minor Changes

- 87d19f4: `useRoomConnection` state has `knockResponses`: every message the host sent while you knock, oldest first. It clears
  when the knock ends.
- 04a4e3d: `sendChatMessage` from `useRoomConnection` takes an optional list of mentions, and chat messages have `mentions` and `mentionsLocalParticipant`. Exports the `ChatMessageMention` type.

### Patch Changes

- Updated dependencies [697c1e0]
- Updated dependencies [62df102]
- Updated dependencies [473335b]
  - @whereby.com/core@1.34.0
  - @whereby.com/media@11.8.0

## 3.42.23

### Patch Changes

- Updated dependencies [8ad2b90]
  - @whereby.com/core@1.33.23

## 3.42.22

### Patch Changes

- Updated dependencies [cab3549]
- Updated dependencies [cab3549]
- Updated dependencies [b5db8bd]
- Updated dependencies [61826e9]
- Updated dependencies [2099919]
  - @whereby.com/media@11.7.0
  - @whereby.com/core@1.33.22

## 3.42.21

### Patch Changes

- Updated dependencies [3390bea]
  - @whereby.com/core@1.33.21

## 3.42.20

### Patch Changes

- Updated dependencies [eb6fdf5]
  - @whereby.com/media@11.6.2
  - @whereby.com/core@1.33.20

## 3.42.19

### Patch Changes

- Updated dependencies [f0a7e4b]
  - @whereby.com/core@1.33.19

## 3.42.18

### Patch Changes

- Updated dependencies [a47cd6b]
  - @whereby.com/core@1.33.18

## 3.42.17

### Patch Changes

- Updated dependencies [ef0fec7]
  - @whereby.com/core@1.33.17

## 3.42.16

### Patch Changes

- Updated dependencies [6e05844]
  - @whereby.com/core@1.33.16

## 3.42.15

### Patch Changes

- Updated dependencies [4b7efaa]
- Updated dependencies [5bb366e]
  - @whereby.com/core@1.33.15
  - @whereby.com/media@11.6.1

## 3.42.14

### Patch Changes

- Updated dependencies [aa0a64e]
  - @whereby.com/core@1.33.14

## 3.42.13

### Patch Changes

- Updated dependencies [a1f85a9]
- Updated dependencies [a1f85a9]
  - @whereby.com/media@11.6.0
  - @whereby.com/core@1.33.13

## 3.42.12

### Patch Changes

- Updated dependencies [977a748]
  - @whereby.com/media@11.5.8
  - @whereby.com/core@1.33.12

## 3.42.11

### Patch Changes

- Updated dependencies [e951d37]
- Updated dependencies [537a889]
  - @whereby.com/core@1.33.11
  - @whereby.com/media@11.5.7

## 3.42.10

### Patch Changes

- Updated dependencies [269dd15]
- Updated dependencies [f0a9b26]
  - @whereby.com/core@1.33.10

## 3.42.9

### Patch Changes

- Updated dependencies [46386c4]
  - @whereby.com/core@1.33.9

## 3.42.8

### Patch Changes

- Updated dependencies [699c1f0]
- Updated dependencies [a854607]
- Updated dependencies [a854607]
- Updated dependencies [7e94ab3]
  - @whereby.com/core@1.33.8

## 3.42.7

### Patch Changes

- Updated dependencies [855e36b]
  - @whereby.com/media@11.5.6
  - @whereby.com/core@1.33.7

## 3.42.6

### Patch Changes

- Updated dependencies [f213029]
  - @whereby.com/media@11.5.5
  - @whereby.com/core@1.33.6

## 3.42.5

### Patch Changes

- Updated dependencies [4cebeb6]
  - @whereby.com/media@11.5.4
  - @whereby.com/core@1.33.5

## 3.42.4

### Patch Changes

- Updated dependencies [2e1e325]
  - @whereby.com/media@11.5.3
  - @whereby.com/core@1.33.4

## 3.42.3

### Patch Changes

- Updated dependencies [c95afe1]
  - @whereby.com/core@1.33.3

## 3.42.2

### Patch Changes

- Updated dependencies [30905d4]
  - @whereby.com/media@11.5.2
  - @whereby.com/core@1.33.2

## 3.42.1

### Patch Changes

- Updated dependencies [a71a4f1]
  - @whereby.com/media@11.5.1
  - @whereby.com/core@1.33.1

## 3.42.0

### Minor Changes

- 485a562: Add `moveCell(id, targetId)` to `useGrid` and `useGridCell`, for building drag-to-reorder on `VideoGrid`. It does what
  dropping one tile on another does in the Whereby room: two tiles in the grid swap places for you, two spotlighted tiles
  on the stage swap for everyone (hosts only), swapping with the maximized tile moves the maximize, and dropping a tile on
  the room integration on the stage (or the integration on a tile) maximizes that tile. Drops on or from the subgrid or
  the floating tile do nothing. `GridCell` now always has a `data-cell-id` attribute, defaulting to the participant's id,
  for finding the tile under the pointer.

### Patch Changes

- Updated dependencies [7a954c6]
- Updated dependencies [9c755ea]
  - @whereby.com/core@1.33.0
  - @whereby.com/media@11.5.0

## 3.41.1

### Patch Changes

- Updated dependencies [f87becb]
  - @whereby.com/core@1.32.1

## 3.41.0

### Minor Changes

- 2c68fcf: `useRoomConnection` has a new `state.isLocked`, whether the room is locked, so an app can show Knock or Join before
  `joinRoom()`. It's `null` until known. The hook initializes the client when it mounts, and again when the room URL
  changes, so the room is fetched before joining. This means mounting the hook now makes requests to the Whereby API
  (registering the device, and fetching the organization and the room) before the user joins.

### Patch Changes

- Updated dependencies [329d182]
- Updated dependencies [d0085f2]
- Updated dependencies [90793df]
- Updated dependencies [876a803]
  - @whereby.com/core@1.32.0
  - @whereby.com/media@11.4.3

## 3.40.7

### Patch Changes

- 60c43f3: Keep JSDoc comments in the published types
- Updated dependencies [45f872c]
- Updated dependencies [60c43f3]
- Updated dependencies [67be846]
  - @whereby.com/media@11.4.2
  - @whereby.com/core@1.31.7

## 3.40.6

### Patch Changes

- Updated dependencies [7a5bee1]
- Updated dependencies [774fa9d]
  - @whereby.com/media@11.4.1
  - @whereby.com/core@1.31.6

## 3.40.5

### Patch Changes

- Updated dependencies [75ed1a8]
- Updated dependencies [3e5f566]
  - @whereby.com/core@1.31.5

## 3.40.4

### Patch Changes

- Updated dependencies [b4aa96a]
- Updated dependencies [b4aa96a]
- Updated dependencies [2df89b2]
- Updated dependencies [7d32d60]
- Updated dependencies [295015f]
  - @whereby.com/core@1.31.4
  - @whereby.com/media@11.4.0

## 3.40.3

### Patch Changes

- Updated dependencies [df99011]
- Updated dependencies [df99011]
  - @whereby.com/core@1.31.3
  - @whereby.com/media@11.3.5

## 3.40.2

### Patch Changes

- Updated dependencies [55ed41d]
- Updated dependencies [3a1f4a4]
  - @whereby.com/core@1.31.2

## 3.40.1

### Patch Changes

- Updated dependencies [973932c]
  - @whereby.com/core@1.31.1

## 3.40.0

### Minor Changes

- c14b46c: Add `joinStage` to the `useRoomConnection` state: the step `joinRoom()` is waiting on, or `null` when no join is in
  progress. Export the `JoinRoomErrorNames` and `JoinRoomStage` types.

### Patch Changes

- e56f85e: Join with the latest options passed to `useRoomConnection`. `joinRoom()` used the options from the first render, so
  an option that changed afterwards, such as a display name loaded later, was ignored.
- Updated dependencies [1ce00a3]
- Updated dependencies [e0bad10]
- Updated dependencies [0e120fe]
- Updated dependencies [ad482a2]
- Updated dependencies [4b84e6f]
  - @whereby.com/core@1.31.0

## 3.39.2

### Patch Changes

- 91e636f: Set the `repository` field in package.json so npm can link each release to its source and build provenance
- Updated dependencies [548766c]
- Updated dependencies [91e636f]
  - @whereby.com/core@1.30.0
  - @whereby.com/media@11.3.4

## 3.39.1

### Patch Changes

- Updated dependencies [c2d819e]
    - @whereby.com/core@1.29.0

## 3.39.0

### Minor Changes

- c5d5528: core: Add `WherebyClient.getDeviceCredentials()`, for apps that call the Whereby API as the same device as the SDK. It
  returns the device's `{ deviceId, hmac }` as a plain object, or `null`, and registers the device on its first call, as
  joining a room does. The app builds the `Authorization: Basic base64(deviceId:hmac)` header itself. The
  `DeviceCredentials` type is exported from `@whereby.com/core` and `@whereby.com/browser-sdk/react`.

### Patch Changes

- Updated dependencies [c5d5528]
    - @whereby.com/core@1.28.0

## 3.38.0

### Minor Changes

- f525701: browser-sdk: Let `WherebyProvider` accept an external `WherebyClient` through an optional `client` prop. The provider
  uses that client and doesn't destroy it on unmount, since the caller owns it. Without the prop, the provider creates
  and destroys its own client as before. `WherebyClient` is now exported from `@whereby.com/browser-sdk/react`.

### Patch Changes

- Updated dependencies [4178701]
    - @whereby.com/media@11.3.3
    - @whereby.com/core@1.27.1

## 3.37.0

### Minor Changes

- 7f22c96: Add localParticipantQualityReport to useRoomConnection state
- 6d4337f: Add roomSessionId to roomConnection

### Patch Changes

- Updated dependencies [4262db6]
- Updated dependencies [6d4337f]
    - @whereby.com/core@1.27.0

## 3.36.2

### Patch Changes

- 2ed448e: `VideoGrid` tiles now follow a participant's video aspect ratio when it changes, for example when they rotate their phone, and pick up the right ratio as soon as the first frame arrives
- Updated dependencies [eb6224f]
    - @whereby.com/core@1.26.2

## 3.36.1

### Patch Changes

- Updated dependencies [93c88ad]
- Updated dependencies [bee395d]
    - @whereby.com/core@1.26.1
    - @whereby.com/media@11.3.2

## 3.36.0

### Minor Changes

- acdbb69: Add remoteParticipantQualityReport to useRoomConnection state

### Patch Changes

- Updated dependencies [dbe6908]
- Updated dependencies [60400ba]
- Updated dependencies [37a0a96]
    - @whereby.com/core@1.26.0
    - @whereby.com/media@11.3.1

## 3.35.0

### Minor Changes

- d36acdc: `connectionStatus` in `useRoomConnection` state is now `reconnecting` while the SDK retries a dropped connection, and
  `disconnected` only once it has stopped retrying.

### Patch Changes

- 63c2a22: Call `play()` on remote audio elements on Safari so remote audio starts on Safari 27
- Updated dependencies [9a5729a]
    - @whereby.com/core@1.25.0

## 3.34.2

### Patch Changes

- Updated dependencies [4d4690e]
    - @whereby.com/media@11.3.0
    - @whereby.com/core@1.24.0

## 3.34.1

### Patch Changes

- 776a9ad: On a constrained (phone-sized) VideoGrid, move every participant who isn't on the stage into the subgrid while a presentation, integration or maximized participant holds it, as the Whereby app does. A maximized participant now also counts as a stage for the muted and camera-off subgrid rules.

## 3.34.0

### Minor Changes

- c5d327b: Export `useGridCell`, so a custom cell in `VideoGrid` (from `renderParticipant`, `renderSubgridParticipant` or `renderFloatingParticipant`) can read and change the grid's maximize and float state. For example, a custom participant menu can label its item "Minimize" when `maximizedCellId === participant.id`. `useGridCell` now throws when it's called outside a `GridCell`, as its error message always said.

### Patch Changes

- c5d327b: Stop a new screenshare from starting maximized or floating. The grid now forgets a maximized or floating cell once its view leaves the room, so when a participant shares again (and gets the same view id), the new share starts unmaximized and the first "Maximize" click maximizes it.
- 471c0ed: VideoGrid: draw subgrid tiles as squares of the avatar size, inside the cell padding. Subgrid tiles no longer touch
  their neighbours or change size with the participant's camera shape, with the default renderer or
  `renderSubgridParticipant`. Camera video in the subgrid is cropped to fill the square.

## 3.33.4

### Patch Changes

- Updated dependencies [1d2f438]
    - @whereby.com/media@11.2.5
    - @whereby.com/core@1.23.4

## 3.33.3

### Patch Changes

- Updated dependencies [f22a8f0]
    - @whereby.com/media@11.2.4
    - @whereby.com/core@1.23.3

## 3.33.2

### Patch Changes

- Updated dependencies [85853fd]
    - @whereby.com/media@11.2.3
    - @whereby.com/core@1.23.2

## 3.33.1

### Patch Changes

- Updated dependencies [f1c8481]
    - @whereby.com/media@11.2.2
    - @whereby.com/core@1.23.1

## 3.33.0

### Minor Changes

- af3e6ea: Add `toggleAudioOnlyMode()` command on embed element
- da2d8e4: Add toggleAudioOnlyMode to useRoomConnection

### Patch Changes

- f1ceb19: Add audio_only_mode_status_change embed event
- Updated dependencies [6c3e121]
- Updated dependencies [dd9b5bd]
- Updated dependencies [bb0b42f]
- Updated dependencies [b8901d6]
- Updated dependencies [82112a4]
- Updated dependencies [77ead1a]
- Updated dependencies [409e5e5]
    - @whereby.com/media@11.2.1
    - @whereby.com/core@1.23.0

## 3.32.0

### Minor Changes

- e1eba70: Add room integrations, for sharing a YouTube video or a Miro board with everyone in the room.
    - `@whereby.com/core`: `roomIntegrations` state (enabled and running integrations, `error`) and the `startRoomIntegration`, `stopRoomIntegration` and `updateRoomIntegrationProps` actions. Errors carry a `code` as well as a `message`. `roomIntegrationContent.youtube()` and `roomIntegrationContent.miro()` build the content to start without a picker, for example from the Node SDK.
    - `@whereby.com/browser-sdk`: `useRoomIntegrationView` and `useRoomIntegrationPicker`, headless hooks that return `iframeProps` for an iframe you render, and `subscribeToRoomIntegrationPicker` for use outside React. `VideoGrid` shows a running integration on the stage, in a frame it renders for you. Pass `renderIntegration` to render it yourself, or `enableIntegrations={false}` to keep integrations out of the grid. `useGrid` is now exported, and returns integration cells when called with `includeIntegrations: true`.
    - `@whereby.com/media`: room integration signal event and request types.

### Patch Changes

- Updated dependencies [e1eba70]
    - @whereby.com/media@11.2.0
    - @whereby.com/core@1.22.0

## 3.31.2

### Patch Changes

- Updated dependencies [ce03fc0]
    - @whereby.com/media@11.1.3
    - @whereby.com/core@1.21.2

## 3.31.1

### Patch Changes

- Updated dependencies [d341894]
    - @whereby.com/media@11.1.2
    - @whereby.com/core@1.21.1

## 3.31.0

### Minor Changes

- d859106: Add ability to ask participant to screen share and/or turn off participant screenshares (host-only controls)

### Patch Changes

- Updated dependencies [d859106]
- Updated dependencies [d859106]
- Updated dependencies [ac6abfc]
    - @whereby.com/media@11.1.1
    - @whereby.com/core@1.21.0

## 3.30.3

### Patch Changes

- Updated dependencies [fee01ea]
    - @whereby.com/media@11.1.0
    - @whereby.com/core@1.20.3

## 3.30.2

### Patch Changes

- Updated dependencies [c06798e]
    - @whereby.com/media@11.0.0
    - @whereby.com/core@1.20.2

## 3.30.1

### Patch Changes

- Updated dependencies [aa84f44]
    - @whereby.com/media@10.0.1
    - @whereby.com/core@1.20.1

## 3.30.0

### Minor Changes

- b132cab: Fix the local participant's camera and microphone state when joining muted.

    `toggleCamera(false)` / `toggleMicrophone(false)` are now idempotent - an explicit
    `false` while already off no longer turns the device back on - and the local
    participant adopts the mute state it joined with, so the in-call controls and the
    local grid tile match the tracks.

    Adds `initialMuteStates` to `RoomConnectionOptions`, `WherebyClientOptions` and
    `AppConfig`, for joining with the camera and/or microphone muted while still acquiring
    the devices.

    Adds `isCameraEnabled` and `isMicrophoneEnabled` to the local media state, so a pre-call
    UI can render what `toggleCameraEnabled` / `toggleMicrophoneEnabled` have set.

### Patch Changes

- 643b839: Fix an empty grid when it mounts after the client views have settled. useGridParticipants now
  seeds its state from the current grid snapshot instead of waiting for the next change event.
- Updated dependencies [b132cab]
- Updated dependencies [589c2ae]
    - @whereby.com/core@1.20.0

## 3.29.8

### Patch Changes

- Updated dependencies [670bf27]
- Updated dependencies [084798b]
    - @whereby.com/core@1.19.0
    - @whereby.com/media@10.0.0

## 3.29.7

### Patch Changes

- 1ba3ce6: Allow sharing files as a chat message reply. `sendFiles` now takes an options argument with `parentId` and `isBroadcast`, so files can be attached to a reply and broadcast to all breakout groups
- Updated dependencies [1ba3ce6]
    - @whereby.com/core@1.18.7

## 3.29.6

### Patch Changes

- Updated dependencies [a3768da]
    - @whereby.com/media@9.7.4
    - @whereby.com/core@1.18.6

## 3.29.5

### Patch Changes

- Updated dependencies [6800831]
    - @whereby.com/media@9.7.3
    - @whereby.com/core@1.18.5

## 3.29.4

### Patch Changes

- Updated dependencies [0cb6e55]
    - @whereby.com/media@9.7.2
    - @whereby.com/core@1.18.4

## 3.29.3

### Patch Changes

- Updated dependencies [01072bf]
    - @whereby.com/media@9.7.1
    - @whereby.com/core@1.18.3

## 3.29.2

### Patch Changes

- Updated dependencies [ac8571e]
    - @whereby.com/media@9.7.0
    - @whereby.com/core@1.18.2

## 3.29.1

### Patch Changes

- Updated dependencies [34f86b3]
    - @whereby.com/media@9.6.1
    - @whereby.com/core@1.18.1

## 3.29.0

### Minor Changes

- 6aa45eb: Add advanced breakout controls
- 489953e: Add support for breakout configuration

### Patch Changes

- Updated dependencies [6aa45eb]
- Updated dependencies [489953e]
    - @whereby.com/core@1.18.0
    - @whereby.com/media@9.6.0

## 3.28.0

### Minor Changes

- c1191e0: Add waiting room message support for on-hold and reject knocks. Hosts can now
  put a waiting participant on hold or reject them with an optional message via
  `holdWaitingParticipant(participantId, message?)` and
  `rejectWaitingParticipant(participantId, message?)`. Knockers receive the
  message and, when put on hold, a new `knock_on_hold` connection status, both
  exposed through the `knockResponse` field on the room connection state.

### Patch Changes

- Updated dependencies [c1191e0]
    - @whereby.com/media@9.5.0
    - @whereby.com/core@1.17.0

## 3.27.0

### Minor Changes

- f4bf017: browser-sdk: add optional renderSubgridParticipant prop to the VideoGrid component, allowing developers to override the participant UI in the video subgrid

## 3.26.7

### Patch Changes

- Updated dependencies [e54cab7]
    - @whereby.com/core@1.16.3

## 3.26.6

### Patch Changes

- Updated dependencies [d0c633b]
    - @whereby.com/media@9.4.0
    - @whereby.com/core@1.16.2

## 3.26.5

### Patch Changes

- Updated dependencies [89cfd0c]
    - @whereby.com/media@9.3.1
    - @whereby.com/core@1.16.1

## 3.26.4

### Patch Changes

- Updated dependencies [6be9bc2]
    - @whereby.com/core@1.16.0

## 3.26.3

### Patch Changes

- Updated dependencies [aab898a]
    - @whereby.com/media@9.3.0
    - @whereby.com/core@1.15.3

## 3.26.2

### Patch Changes

- Updated dependencies [c7a6770]
    - @whereby.com/core@1.15.2

## 3.26.1

### Patch Changes

- Updated dependencies [32e6693]
    - @whereby.com/media@9.2.7
    - @whereby.com/core@1.15.1

## 3.26.0

### Minor Changes

- aca47aa: Add live captions start/stop to Browser SDK

### Patch Changes

- Updated dependencies [41b7d6e]
- Updated dependencies [41b7d6e]
    - @whereby.com/media@9.2.6
    - @whereby.com/core@1.15.0

## 3.25.2

### Patch Changes

- @whereby.com/core@1.14.2

## 3.25.1

### Patch Changes

- @whereby.com/core@1.14.1

## 3.25.0

### Minor Changes

- 2da8deb: Add file sharing support

### Patch Changes

- Updated dependencies [2da8deb]
- Updated dependencies [2da8deb]
    - @whereby.com/core@1.14.0
    - @whereby.com/media@9.2.5

## 3.24.0

### Minor Changes

- b71d08d: Re-export `getUsableCameraEffectPresets()` and `isAudioDenoiserSupported()` from the `@whereby.com/browser-sdk/react` entry, so consumers can query camera effect and audio denoiser capabilities without depending on `@whereby.com/core` directly. Like in core, these load the underlying package on demand via dynamic import.

### Patch Changes

- Updated dependencies [6afb2ae]
- Updated dependencies [add4500]
    - @whereby.com/core@1.13.0

## 3.23.0

### Minor Changes

- d044200: Pass this.roomUrl.href to iframe

## 3.22.1

### Patch Changes

- Updated dependencies [f453a6b]
    - @whereby.com/media@9.2.4
    - @whereby.com/core@1.12.1

## 3.22.0

### Minor Changes

- 206faac: Add video hd and widescreen toggle API to Browser SDK

### Patch Changes

- Updated dependencies [e38a74f]
    - @whereby.com/core@1.12.0

## 3.21.3

### Patch Changes

- Updated dependencies [35d6da0]
    - @whereby.com/media@9.2.3
    - @whereby.com/core@1.11.3

## 3.21.2

### Patch Changes

- Updated dependencies [b0007d0]
    - @whereby.com/media@9.2.2
    - @whereby.com/core@1.11.2

## 3.21.1

### Patch Changes

- Updated dependencies [2a6f2e5]
    - @whereby.com/media@9.2.1
    - @whereby.com/core@1.11.1

## 3.21.0

### Minor Changes

- b86c66d: Add replies capability when sending in-room chat messages

### Patch Changes

- 563b5c5: Expose parentId (if available) with chat messages to render reply interfaces
- c6ca91d: Expose removeChatMessage API in Browser SDK
- Updated dependencies [563b5c5]
- Updated dependencies [b86c66d]
- Updated dependencies [c6ca91d]
- Updated dependencies [b86c66d]
- Updated dependencies [c6ca91d]
    - @whereby.com/core@1.11.0
    - @whereby.com/media@9.2.0

## 3.20.19

### Patch Changes

- Updated dependencies [1893566]
    - @whereby.com/media@9.1.1
    - @whereby.com/core@1.10.19

## 3.20.18

### Patch Changes

- Updated dependencies [9672c3d]
    - @whereby.com/media@9.1.0
    - @whereby.com/core@1.10.18

## 3.20.17

### Patch Changes

- Updated dependencies [f5029ed]
    - @whereby.com/media@9.0.0
    - @whereby.com/core@1.10.17

## 3.20.16

### Patch Changes

- Updated dependencies [e0a0059]
    - @whereby.com/media@8.3.5
    - @whereby.com/core@1.10.16

## 3.20.15

### Patch Changes

- Updated dependencies [de1fef4]
    - @whereby.com/media@8.3.4
    - @whereby.com/core@1.10.15

## 3.20.14

### Patch Changes

- Updated dependencies [8b85220]
    - @whereby.com/media@8.3.3
    - @whereby.com/core@1.10.14

## 3.20.13

### Patch Changes

- Updated dependencies [4f97295]
    - @whereby.com/media@8.3.2
    - @whereby.com/core@1.10.13

## 3.20.12

### Patch Changes

- Updated dependencies [a1dc8b5]
    - @whereby.com/media@8.3.1
    - @whereby.com/core@1.10.12

## 3.20.11

### Patch Changes

- Updated dependencies [065d97c]
    - @whereby.com/media@8.3.0
    - @whereby.com/core@1.10.11

## 3.20.10

### Patch Changes

- Updated dependencies [4c78d73]
    - @whereby.com/media@8.2.8
    - @whereby.com/core@1.10.10

## 3.20.9

### Patch Changes

- Updated dependencies [44135ea]
    - @whereby.com/media@8.2.7
    - @whereby.com/core@1.10.9

## 3.20.8

### Patch Changes

- Updated dependencies [06c721c]
    - @whereby.com/media@8.2.6
    - @whereby.com/core@1.10.8

## 3.20.7

### Patch Changes

- Updated dependencies [b5be48d]
    - @whereby.com/media@8.2.5
    - @whereby.com/core@1.10.7

## 3.20.6

### Patch Changes

- Updated dependencies [7ba83ae]
    - @whereby.com/media@8.2.4
    - @whereby.com/core@1.10.6

## 3.20.5

### Patch Changes

- Updated dependencies [c1d8afa]
    - @whereby.com/media@8.2.3
    - @whereby.com/core@1.10.5

## 3.20.4

### Patch Changes

- Updated dependencies [629c999]
    - @whereby.com/media@8.2.2
    - @whereby.com/core@1.10.4

## 3.20.3

### Patch Changes

- Updated dependencies [8d70188]
    - @whereby.com/core@1.10.3

## 3.20.2

### Patch Changes

- Updated dependencies [2bfa3f0]
    - @whereby.com/media@8.2.1
    - @whereby.com/core@1.10.2

## 3.20.1

### Patch Changes

- Updated dependencies [fe31b39]
    - @whereby.com/media@8.2.0
    - @whereby.com/core@1.10.1

## 3.20.0

### Minor Changes

- 33d60b7: Add camera, mic, and connection error subscribers to RoomConnectionClient

### Patch Changes

- Updated dependencies [8a9e318]
- Updated dependencies [33d60b7]
    - @whereby.com/media@8.1.0
    - @whereby.com/core@1.10.0

## 3.19.17

### Patch Changes

- Updated dependencies [8c7a3c9]
    - @whereby.com/media@8.0.11
    - @whereby.com/core@1.9.17

## 3.19.16

### Patch Changes

- Updated dependencies [f7dacba]
    - @whereby.com/media@8.0.10
    - @whereby.com/core@1.9.16

## 3.19.15

### Patch Changes

- Updated dependencies [84c0766]
    - @whereby.com/core@1.9.15

## 3.19.14

### Patch Changes

- Updated dependencies [b7d9de3]
    - @whereby.com/media@8.0.9
    - @whereby.com/core@1.9.14

## 3.19.13

### Patch Changes

- Updated dependencies [db7e0df]
    - @whereby.com/media@8.0.8
    - @whereby.com/core@1.9.13

## 3.19.12

### Patch Changes

- Updated dependencies [0dbcd5f]
    - @whereby.com/media@8.0.7
    - @whereby.com/core@1.9.12

## 3.19.11

### Patch Changes

- Updated dependencies [9628440]
- Updated dependencies [ffa3d5e]
- Updated dependencies [30c9f23]
    - @whereby.com/media@8.0.6
    - @whereby.com/core@1.9.11

## 3.19.10

### Patch Changes

- Updated dependencies [ea491fa]
    - @whereby.com/media@8.0.5
    - @whereby.com/core@1.9.10

## 3.19.9

### Patch Changes

- Updated dependencies [c3a4011]
    - @whereby.com/media@8.0.4
    - @whereby.com/core@1.9.9

## 3.19.8

### Patch Changes

- Updated dependencies [4c3daf0]
    - @whereby.com/media@8.0.3
    - @whereby.com/core@1.9.8

## 3.19.7

### Patch Changes

- Updated dependencies [7fbae0b]
- Updated dependencies [770f08e]
    - @whereby.com/media@8.0.2
    - @whereby.com/core@1.9.7

## 3.19.6

### Patch Changes

- Updated dependencies [41dd1dd]
    - @whereby.com/media@8.0.1
    - @whereby.com/core@1.9.6

## 3.19.5

### Patch Changes

- Updated dependencies [4b56a6a]
- Updated dependencies [4b56a6a]
    - @whereby.com/media@8.0.0
    - @whereby.com/core@1.9.5

## 3.19.4

### Patch Changes

- Updated dependencies [b453ab7]
- Updated dependencies [b79a47a]
    - @whereby.com/media@7.0.1
    - @whereby.com/core@1.9.4

## 3.19.3

### Patch Changes

- Updated dependencies [8407371]
- Updated dependencies [8407371]
    - @whereby.com/media@7.0.0
    - @whereby.com/core@1.9.3

## 3.19.2

### Patch Changes

- a014585: Catch setSinkId error
- Updated dependencies [92033fc]
- Updated dependencies [92033fc]
    - @whereby.com/core@1.9.2
    - @whereby.com/media@6.0.0

## 3.19.1

### Patch Changes

- Updated dependencies [c2365e3]
    - @whereby.com/media@5.0.2
    - @whereby.com/core@1.9.1

## 3.19.0

### Minor Changes

- d87f352: Expose core live transcription start/stop API

### Patch Changes

- Updated dependencies [d87f352]
- Updated dependencies [d87f352]
    - @whereby.com/media@5.0.1
    - @whereby.com/core@1.9.0

## 3.18.34

### Patch Changes

- Updated dependencies [b54ca9a]
    - @whereby.com/media@5.0.0
    - @whereby.com/core@1.8.2

## 3.18.33

### Patch Changes

- Updated dependencies [afd5f27]
- Updated dependencies [afd5f27]
    - @whereby.com/media@4.0.0
    - @whereby.com/core@1.8.1

## 3.18.32

### Patch Changes

- Updated dependencies [2331191]
- Updated dependencies [2c10eb8]
    - @whereby.com/core@1.8.0
    - @whereby.com/media@3.1.1

## 3.18.31

### Patch Changes

- Updated dependencies [5b73eb9]
    - @whereby.com/core@1.7.0

## 3.18.30

### Patch Changes

- Updated dependencies [7f06c4f]
    - @whereby.com/core@1.6.15

## 3.18.29

### Patch Changes

- Updated dependencies [1596cbe]
    - @whereby.com/media@3.1.0
    - @whereby.com/core@1.6.14

## 3.18.28

### Patch Changes

- Updated dependencies [4e41698]
    - @whereby.com/media@3.0.0
    - @whereby.com/core@1.6.13

## 3.18.27

### Patch Changes

- Updated dependencies [d1793e1]
- Updated dependencies [f0b9026]
- Updated dependencies [e09ac63]
    - @whereby.com/media@2.9.2
    - @whereby.com/core@1.6.12

## 3.18.26

### Patch Changes

- Updated dependencies [a549b28]
- Updated dependencies [8f85f09]
    - @whereby.com/media@2.9.1
    - @whereby.com/core@1.6.11

## 3.18.25

### Patch Changes

- Updated dependencies [bfa4873]
    - @whereby.com/media@2.9.0
    - @whereby.com/core@1.6.10

## 3.18.24

### Patch Changes

- Updated dependencies [cdf52c8]
    - @whereby.com/media@2.8.9
    - @whereby.com/core@1.6.9

## 3.18.23

### Patch Changes

- Updated dependencies [27cea25]
    - @whereby.com/media@2.8.8
    - @whereby.com/core@1.6.8

## 3.18.22

### Patch Changes

- Updated dependencies [046a040]
    - @whereby.com/media@2.8.7
    - @whereby.com/core@1.6.7

## 3.18.21

### Patch Changes

- Updated dependencies [16e9618]
    - @whereby.com/media@2.8.6
    - @whereby.com/core@1.6.6

## 3.18.20

### Patch Changes

- Updated dependencies [008c27f]
    - @whereby.com/media@2.8.5
    - @whereby.com/core@1.6.5

## 3.18.19

### Patch Changes

- Updated dependencies [8475b93]
- Updated dependencies [8475b93]
    - @whereby.com/core@1.6.4
    - @whereby.com/media@2.8.4

## 3.18.18

### Patch Changes

- Updated dependencies [0e44dbb]
- Updated dependencies [0e44dbb]
    - @whereby.com/core@1.6.3
    - @whereby.com/media@2.8.3

## 3.18.17

### Patch Changes

- Updated dependencies [6688afd]
    - @whereby.com/media@2.8.2
    - @whereby.com/core@1.6.2

## 3.18.16

### Patch Changes

- Updated dependencies [e79e430]
    - @whereby.com/media@2.8.1
    - @whereby.com/core@1.6.1

## 3.18.15

### Patch Changes

- Updated dependencies [f2b6c9f]
    - @whereby.com/media@2.8.0
    - @whereby.com/core@1.6.0

## 3.18.14

### Patch Changes

- Updated dependencies [6218c82]
    - @whereby.com/media@2.7.4
    - @whereby.com/core@1.5.14

## 3.18.13

### Patch Changes

- Updated dependencies [45b940c]
    - @whereby.com/media@2.7.3
    - @whereby.com/core@1.5.13

## 3.18.12

### Patch Changes

- Updated dependencies [8311ad3]
    - @whereby.com/media@2.7.2
    - @whereby.com/core@1.5.12

## 3.18.11

### Patch Changes

- Updated dependencies [67fca41]
    - @whereby.com/media@2.7.1
    - @whereby.com/core@1.5.11

## 3.18.10

### Patch Changes

- Updated dependencies [6b25d18]
    - @whereby.com/media@2.7.0
    - @whereby.com/core@1.5.10

## 3.18.9

### Patch Changes

- Updated dependencies [aa8925c]
- Updated dependencies [aa8925c]
    - @whereby.com/core@1.5.9
    - @whereby.com/media@2.6.10

## 3.18.8

### Patch Changes

- Updated dependencies [9cc0be3]
- Updated dependencies [eb00d2b]
    - @whereby.com/media@2.6.9
    - @whereby.com/core@1.5.8

## 3.18.7

### Patch Changes

- Updated dependencies [345168f]
    - @whereby.com/media@2.6.8
    - @whereby.com/core@1.5.7

## 3.18.6

### Patch Changes

- Updated dependencies [ec4d584]
    - @whereby.com/media@2.6.7
    - @whereby.com/core@1.5.6

## 3.18.5

### Patch Changes

- Updated dependencies [74333fd]
    - @whereby.com/media@2.6.6
    - @whereby.com/core@1.5.5

## 3.18.4

### Patch Changes

- Updated dependencies [5059e3b]
- Updated dependencies [d18d170]
    - @whereby.com/media@2.6.5
    - @whereby.com/core@1.5.4

## 3.18.3

### Patch Changes

- Updated dependencies [ae27326]
    - @whereby.com/media@2.6.4
    - @whereby.com/core@1.5.3

## 3.18.2

### Patch Changes

- Updated dependencies [b804fd2]
- Updated dependencies [7c27cdb]
    - @whereby.com/media@2.6.3
    - @whereby.com/core@1.5.2

## 3.18.1

### Patch Changes

- Updated dependencies [8da9afa]
    - @whereby.com/media@2.6.2
    - @whereby.com/core@1.5.1

## 3.18.0

### Minor Changes

- 4b95fd0: Add cancel knock action

### Patch Changes

- Updated dependencies [4b95fd0]
- Updated dependencies [4b95fd0]
    - @whereby.com/media@2.6.1
    - @whereby.com/core@1.5.0

## 3.17.0

### Minor Changes

- bebe42c: Add embed element iframe permissions

## 3.16.1

### Patch Changes

- Updated dependencies [9bacea2]
    - @whereby.com/media@2.6.0
    - @whereby.com/core@1.4.1

## 3.16.0

### Minor Changes

- 9fe1ad1: Enable custom image camera effects

### Patch Changes

- Updated dependencies [9fe1ad1]
    - @whereby.com/core@1.4.0

## 3.15.1

### Patch Changes

- Updated dependencies [a5f001d]
    - @whereby.com/media@2.5.5
    - @whereby.com/core@1.3.1

## 3.15.0

### Minor Changes

- c5c67f6: Add camera-effects support

### Patch Changes

- Updated dependencies [c5c67f6]
    - @whereby.com/core@1.3.0

## 3.14.11

### Patch Changes

- Updated dependencies [cd89873]
    - @whereby.com/media@2.5.4
    - @whereby.com/core@1.2.9

## 3.14.10

### Patch Changes

- Updated dependencies [f95668e]
    - @whereby.com/media@2.5.3
    - @whereby.com/core@1.2.8

## 3.14.9

### Patch Changes

- Updated dependencies [96ff5f3]
    - @whereby.com/media@2.5.2
    - @whereby.com/core@1.2.7

## 3.14.8

### Patch Changes

- Updated dependencies [71ea8ae]
    - @whereby.com/media@2.5.1
    - @whereby.com/core@1.2.6

## 3.14.7

### Patch Changes

- cac1485: Add missing \*\_status_change embed events

## 3.14.6

### Patch Changes

- Updated dependencies [8418cbc]
    - @whereby.com/media@2.5.0
    - @whereby.com/core@1.2.5

## 3.14.5

### Patch Changes

- Updated dependencies [b7288f6]
    - @whereby.com/core@1.2.4

## 3.14.4

### Patch Changes

- Updated dependencies [1903612]
    - @whereby.com/media@2.4.0
    - @whereby.com/core@1.2.3

## 3.14.3

### Patch Changes

- Updated dependencies [94e6296]
    - @whereby.com/media@2.3.0
    - @whereby.com/core@1.2.2

## 3.14.2

### Patch Changes

- 4ba420e: Make sure we initialize useAudioElement with current speaker id.

## 3.14.1

### Patch Changes

- Updated dependencies [6a7006e]
    - @whereby.com/core@1.2.1

## 3.14.0

### Minor Changes

- ff1f230: Return Promise<RoomJoinedSuccess> from joinRoom() API

### Patch Changes

- Updated dependencies [e200b78]
- Updated dependencies [e3a06ca]
    - @whereby.com/media@2.2.0
    - @whereby.com/core@1.2.0

## 3.13.11

### Patch Changes

- bf4351e: update react to 19.1.0
- Updated dependencies [143a26f]
    - @whereby.com/core@1.1.8

## 3.13.10

### Patch Changes

- Updated dependencies [d52b52f]
    - @whereby.com/media@2.1.5
    - @whereby.com/core@1.1.7

## 3.13.9

### Patch Changes

- Updated dependencies [2e3c066]
    - @whereby.com/core@1.1.6

## 3.13.8

### Patch Changes

- Updated dependencies [fd06800]
    - @whereby.com/core@1.1.5

## 3.13.7

### Patch Changes

- Updated dependencies [ce401f7]
    - @whereby.com/media@2.1.4
    - @whereby.com/core@1.1.4

## 3.13.6

### Patch Changes

- Updated dependencies [b347996]
    - @whereby.com/media@2.1.3
    - @whereby.com/core@1.1.3

## 3.13.5

### Patch Changes

- Updated dependencies [f549671]
    - @whereby.com/media@2.1.2
    - @whereby.com/core@1.1.2

## 3.13.4

### Patch Changes

- Updated dependencies [612f65b]
- Updated dependencies [00b4ff2]
- Updated dependencies [63ac735]
    - @whereby.com/media@2.1.1
    - @whereby.com/core@1.1.1

## 3.13.3

### Patch Changes

- Updated dependencies [8a46a62]
- Updated dependencies [007d61b]
    - @whereby.com/core@1.1.0
    - @whereby.com/media@2.1.0

## 3.13.2

### Patch Changes

- Updated dependencies [4242c01]
    - @whereby.com/media@2.0.0
    - @whereby.com/core@1.0.2

## 3.13.1

### Patch Changes

- Updated dependencies [6636f3f]
    - @whereby.com/media@1.33.0
    - @whereby.com/core@1.0.1

## 3.13.0

### Minor Changes

- bb1e720: Bump core

### Patch Changes

- Updated dependencies [bb1e720]
    - @whereby.com/core@1.0.0

## 3.12.24

### Patch Changes

- Updated dependencies [329090d]
    - @whereby.com/media@1.32.1
    - @whereby.com/core@0.36.1

## 3.12.23

### Patch Changes

- 381b269: adding toolbarText as an attribute
- Updated dependencies [d47b159]
- Updated dependencies [3606518]
    - @whereby.com/media@1.32.0
    - @whereby.com/core@0.36.0

## 3.12.22

### Patch Changes

- 5a4132b: adding hideLegend as an attribute

## 3.12.21

### Patch Changes

- 10605f6: Upgrade JSX typing
- Updated dependencies [746902b]
    - @whereby.com/core@0.35.0

## 3.12.20

### Patch Changes

- Updated dependencies [dd6216c]
    - @whereby.com/media@1.31.0
    - @whereby.com/core@0.34.1

## 3.12.19

### Patch Changes

- Updated dependencies [9f3d2e6]
- Updated dependencies [c1bb662]
    - @whereby.com/media@1.30.0
    - @whereby.com/core@0.34.0

## 3.12.18

### Patch Changes

- @whereby.com/core@0.33.10

## 3.12.17

### Patch Changes

- e1a912f: Allow react19 to be used

## 3.12.16

### Patch Changes

- @whereby.com/core@0.33.9

## 3.12.15

### Patch Changes

- @whereby.com/core@0.33.8

## 3.12.14

### Patch Changes

- @whereby.com/core@0.33.7

## 3.12.13

### Patch Changes

- @whereby.com/core@0.33.6

## 3.12.12

### Patch Changes

- @whereby.com/core@0.33.5

## 3.12.11

### Patch Changes

- f6cc0f9: Export additional room connection types

## 3.12.10

### Patch Changes

- @whereby.com/core@0.33.4

## 3.12.9

### Patch Changes

- b917183: Fix VideoGrid missing audio when remote participant video is disabled

## 3.12.8

### Patch Changes

- @whereby.com/core@0.33.3

## 3.12.7

### Patch Changes

- @whereby.com/core@0.33.2

## 3.12.6

### Patch Changes

- @whereby.com/core@0.33.1

## 3.12.5

### Patch Changes

- Updated dependencies [e9ae7dc]
    - @whereby.com/core@0.33.0

## 3.12.4

### Patch Changes

- @whereby.com/core@0.32.11

## 3.12.3

### Patch Changes

- @whereby.com/core@0.32.10

## 3.12.2

### Patch Changes

- @whereby.com/core@0.32.9

## 3.12.1

### Patch Changes

- @whereby.com/core@0.32.8

## 3.12.0

### Minor Changes

- 5fc0360: Add cancel knock event - embed element

## 3.11.7

### Patch Changes

- Updated dependencies [5ba10b7]
    - @whereby.com/core@0.32.7

## 3.11.6

### Patch Changes

- @whereby.com/core@0.32.6

## 3.11.5

### Patch Changes

- @whereby.com/core@0.32.5

## 3.11.4

### Patch Changes

- Updated dependencies [47f1b36]
    - @whereby.com/core@0.32.4

## 3.11.3

### Patch Changes

- @whereby.com/core@0.32.3

## 3.11.2

### Patch Changes

- @whereby.com/core@0.32.2

## 3.11.1

### Patch Changes

- @whereby.com/core@0.32.1

## 3.11.0

### Minor Changes

- 5476530: Add basic breakout groups support

### Patch Changes

- Updated dependencies [5476530]
    - @whereby.com/core@0.32.0

## 3.10.12

### Patch Changes

- @whereby.com/core@0.31.4

## 3.10.11

### Patch Changes

- @whereby.com/core@0.31.3

## 3.10.10

### Patch Changes

- @whereby.com/core@0.31.2

## 3.10.9

### Patch Changes

- @whereby.com/core@0.31.1

## 3.10.8

### Patch Changes

- Updated dependencies [0f0fa89]
    - @whereby.com/core@0.31.0

## 3.10.7

### Patch Changes

- @whereby.com/core@0.30.4

## 3.10.6

### Patch Changes

- @whereby.com/core@0.30.3

## 3.10.5

### Patch Changes

- @whereby.com/core@0.30.2

## 3.10.4

### Patch Changes

- @whereby.com/core@0.30.1

## 3.10.3

### Patch Changes

- afe0308: embed: Remove use of core library
- Updated dependencies [afe0308]
    - @whereby.com/core@0.30.0

## 3.10.2

### Patch Changes

- @whereby.com/core@0.29.3

## 3.10.1

### Patch Changes

- @whereby.com/core@0.29.2

## 3.10.0

### Minor Changes

- 2fc5bdc: Add custom redux context

## 3.9.12

### Patch Changes

- ad21973: Auto mute video cell of local participant in video grid
- eaacf54: Show placeholder cell when there's no stream
- Updated dependencies [3a9396f]
    - @whereby.com/core@0.29.1

## 3.9.11

### Patch Changes

- Updated dependencies [392e210]
- Updated dependencies [34c8ba4]
    - @whereby.com/core@0.29.0

## 3.9.10

### Patch Changes

- @whereby.com/core@0.28.7

## 3.9.9

### Patch Changes

- @whereby.com/core@0.28.6

## 3.9.8

### Patch Changes

- @whereby.com/core@0.28.5

## 3.9.7

### Patch Changes

- @whereby.com/core@0.28.4

## 3.9.6

### Patch Changes

- @whereby.com/core@0.28.3

## 3.9.5

### Patch Changes

- Updated dependencies [30f1c57]
    - @whereby.com/core@0.28.2

## 3.9.4

### Patch Changes

- @whereby.com/core@0.28.1

## 3.9.3

### Patch Changes

- Updated dependencies [fedea8c]
    - @whereby.com/core@0.28.0

## 3.9.2

### Patch Changes

- 6050243: add .cjs to files

## 3.9.1

### Patch Changes

- @whereby.com/core@0.27.1

## 3.9.0

### Minor Changes

- c149827: Add action to turn camera off for remote participants

### Patch Changes

- Updated dependencies [c149827]
    - @whereby.com/core@0.27.0

## 3.8.2

### Patch Changes

- Updated dependencies [73c96f5]
- Updated dependencies [03c8fdf]
    - @whereby.com/core@0.26.0

## 3.8.1

### Patch Changes

- @whereby.com/core@0.25.1

## 3.8.0

### Minor Changes

- d85d37b: Fix typings and leave room function dependencies

## 3.7.5

### Patch Changes

- Updated dependencies [58b9d4a]
    - @whereby.com/core@0.25.0

## 3.7.4

### Patch Changes

- Updated dependencies [0d4385b]
    - @whereby.com/core@0.24.3

## 3.7.3

### Patch Changes

- @whereby.com/core@0.24.2

## 3.7.2

### Patch Changes

- @whereby.com/core@0.24.1

## 3.7.1

### Patch Changes

- Updated dependencies [ada15ac]
- Updated dependencies [6b0db5a]
    - @whereby.com/core@0.24.0

## 3.7.0

### Minor Changes

- 7b8c1c3: Add start and stop transcription commands

## 3.6.0

### Minor Changes

- a5e705b: Add support for knock command

### Patch Changes

- 2609995: Added command to open the settings pane

## 3.5.1

### Patch Changes

- @whereby.com/core@0.23.1

## 3.5.0

### Minor Changes

- 7281815: Add pop out local video cell to grid
- c8e3c0f: Add constrained (mobile) grid to video grid

### Patch Changes

- Updated dependencies [d7bad4d]
    - @whereby.com/core@0.23.0

## 3.4.4

### Patch Changes

- @whereby.com/core@0.22.2

## 3.4.3

### Patch Changes

- @whereby.com/core@0.22.1

## 3.4.2

### Patch Changes

- Updated dependencies [fb0db35]
    - @whereby.com/core@0.22.0

## 3.4.1

### Patch Changes

- Updated dependencies [2eb29a9]
    - @whereby.com/core@0.21.0

## 3.4.0

### Minor Changes

- 1d7d9ed: adding attributes for changing emoji skin tones and disabling reactions

### Patch Changes

- 26e849b: Add a grant_device_permission event to embed element
- Updated dependencies [396251e]
    - @whereby.com/core@0.20.0

## 3.3.4

### Patch Changes

- @whereby.com/core@0.19.5

## 3.3.3

### Patch Changes

- @whereby.com/core@0.19.4

## 3.3.2

### Patch Changes

- @whereby.com/core@0.19.3

## 3.3.1

### Patch Changes

- @whereby.com/core@0.19.2

## 3.3.0

### Minor Changes

- fad538d: Add commonjs build

## 3.2.4

### Patch Changes

- 3ac7fd8: adding callQualityMonitoring as an attribute
    - @whereby.com/core@0.19.1

## 3.2.3

### Patch Changes

- Updated dependencies [e06697c]
    - @whereby.com/core@0.19.0

## 3.2.2

### Patch Changes

- 56fd200: Ensure that in-room actions can not be invoked when not in a room connected state

## 3.2.1

### Patch Changes

- Updated dependencies [4b02a01]
    - @whereby.com/core@0.18.0

## 3.2.0

### Minor Changes

- cb8e16e: Add participant menu for grid component

### Patch Changes

- Updated dependencies [1fcfa6b]
    - @whereby.com/core@0.17.0

## 3.1.0

### Minor Changes

- 4d38962: Add support for new commands: openBreakout, closeBreakout, and togglePeople. Syntax fix in toggleChat command definition

## 3.0.4

### Patch Changes

- 470c96a: Including externalId in participant_join and participant_leave events
    - @whereby.com/core@0.16.3

## 3.0.3

### Patch Changes

- @whereby.com/core@0.16.2

## 3.0.2

### Patch Changes

- @whereby.com/core@0.16.1

## 3.0.1

### Patch Changes

- 465cf49: Fix small grid UI bugs

## 3.0.0

### Major Changes

- 869695f: - Introduce Provider to the Whereby browser-sdk
    - This is added so that we can have a shared state between all components and hooks
    - All usage of the library needs to be wrapped in a Provider.
- 6d30526: Breaking change: require call to joinRoom() before joining a room session

### Minor Changes

- a442c75: Add spotlight functionality
- 9e19728: Rebase beta version on latest main
- 4e48abd: Add video grid component
- 9171216: Improve grid component
- af71f4e: Add a notifications system to core and expose notifications in the useRoomConnection hook

### Patch Changes

- Updated dependencies [a442c75]
- Updated dependencies [4e48abd]
- Updated dependencies [9171216]
- Updated dependencies [869695f]
- Updated dependencies [af71f4e]
    - @whereby.com/core@0.16.0

## 2.13.0

### Minor Changes

- 12a5471: Add support for leave meeting command

## 2.12.3

### Patch Changes

- Updated dependencies [50ce696]
    - @whereby.com/core@0.15.2

## 2.12.2

### Patch Changes

- 5cf454d: Delay resetting the store state until the next joinRoom() API request is called
- Updated dependencies [5cf454d]
    - @whereby.com/core@0.15.1

## 2.12.1

### Patch Changes

- Updated dependencies [ef26bd0]
    - @whereby.com/core@0.15.0

## 2.12.0

### Minor Changes

- 7256e58: organize bool attributes. Add support for topToolbar, toolbarDarkText, cameraEffect, and localization as attributes
- 4a7bd59: Add `endMeeting()` command on embed element

## 2.11.0

### Minor Changes

- 324b52b: Add actions to join and leave Whereby rooms on-demand
- b857c2b: Add stayBehind parameter to endMeeting host room action

### Patch Changes

- Updated dependencies [324b52b]
- Updated dependencies [b857c2b]
    - @whereby.com/core@0.14.0

## 2.10.1

### Patch Changes

- @whereby.com/core@0.13.1

## 2.10.0

### Minor Changes

- 0092158: Add support for meeting_end event on embed element

## 2.9.0

### Minor Changes

- 35dbed6: enable toggling low data mode
- 7fcc0d9: Allow room hosts to kick clients and end the meeting

### Patch Changes

- Updated dependencies [35dbed6]
- Updated dependencies [b31e2f2]
- Updated dependencies [7fcc0d9]
    - @whereby.com/core@0.13.0

## 2.8.1

### Patch Changes

- 6b5dcc9: Add precall check events to whereby embed element events map

## 2.8.0

### Minor Changes

- 8a75b16: Add action to mute participants

### Patch Changes

- Updated dependencies [8a75b16]
    - @whereby.com/core@0.11.0

## 2.7.0-beta.0

### Minor Changes

- 9e19728: Rebase beta version on latest main

## 2.7.0

### Minor Changes

- d75644f: Add roomKey-based authorization and allow room hosts to lock/unlock rooms

### Patch Changes

- Updated dependencies [d75644f]
    - @whereby.com/core@0.10.0

## 2.6.1

### Patch Changes

- dd39593: Provide correct value for `userAgent` when connecting using `browser-sdk`.
- Updated dependencies [6fc07f5]
- Updated dependencies [300f6ac]
    - @whereby.com/core@0.9.0

## 2.6.0

### Minor Changes

- 10df15f: Added attributes for aec, agc, audioDenoiser, and autoHideSelfView

## 2.5.0

### Minor Changes

- fcab2c7: added attributes for roomIntegrations, precallCeremonyCanSkip, and precallPermissionsHelpLink

## 2.4.0

### Minor Changes

- 37e17fd: Add attributes for timer, skipMediaPermissionPrompt, precallCeremony, bottomToolbar, and autoSpotlight

## 2.3.0

### Minor Changes

- 41a9cc2: core: Return client claim when joining a room

### Patch Changes

- Updated dependencies [41a9cc2]
    - @whereby.com/core@0.6.0

## 2.2.2

### Patch Changes

- 1084a44: Listen for client_kicked events and update room ConnectionStatus accordingly
- Updated dependencies [1084a44]
    - @whereby.com/core@0.3.0

## 2.2.1

### Patch Changes

- 4eb75f8: Adds people_toggle to example docs

## 2.2.0

### Minor Changes

- a604e63: Fix RTC stats bug
- 9e8bb39: Update repo field in package.json to point to this repository.

### Patch Changes

- a6972da: Update jslib-media to get rid of private devDependencies. Fixes issue preventing
  customers installing our packages when devDependencies are included.
- fd6c24f: Fix issue which kept camera light on after disabling video
- Updated dependencies [d983b09]
- Updated dependencies [a6972da]
    - @whereby.com/core@0.2.0

## 2.1.0

### Minor Changes

- 9b210c6: Add more types to `<whereby-embed>` web component
- 9b210c6: Add CDN build of react functionality

### Patch Changes

- 9b210c6: Add media-capture to allow permissions on embed element
