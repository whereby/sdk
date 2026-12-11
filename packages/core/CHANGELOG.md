# @whereby.com/core

## 1.37.0

### Minor Changes

- 5e064db: Add `cameraPermission` and `microphonePermission` to the local media state, known before media starts: `"granted"`,
  `"denied"` or `"prompt"` (not known to be allowed or refused), and `null` until the browser has answered. They follow
  the browser's permission changes and what each getUserMedia request learns, also during a call. The device list is
  read again when a device is allowed, also before media starts, so a browser that lists devices before getUserMedia
  (Chrome) has them when the site was allowed on an earlier visit. Add `subscribeCameraPermission`, `subscribeMicrophonePermission` and the
  `local-media:camera-permission-changed` and `local-media:microphone-permission-changed` events to `LocalMediaClient`.

### Patch Changes

- c1fec19: Notify each state change once, in order, when a subscriber changes the state. A subscriber that called the client,
  for example `stopMedia()` from a connection status subscriber, was notified again of the same change until the page
  crashed with "Maximum call stack size exceeded".

## 1.36.0

### Minor Changes

- d0fa1b8: Allow host actions for every role the server allows them for, not only hosts. Owners, members and assistants can now
  lock the room, remove participants, end the meeting, ask others to turn their camera, microphone or screenshare on or
  off, spotlight and manage breakout groups, and owners and assistants can manage room integrations. In a room that
  doesn't belong to an organization, visitors and guests let in after knocking can lock it and manage breakout groups,
  as the server allows. Before, core refused these to everyone but hosts, so a logged-in owner couldn't use them.
  
  The server still refuses what the room's plan or organization doesn't support.
  
  `RoomState` has a new `isClaimed` field, from `room_joined`, so code that builds it by hand needs it added.

### Patch Changes

- Updated dependencies [7cb4e30]
  - @whereby.com/media@11.8.2
  - @whereby.com/audio-denoiser@1.0.53

## 1.35.1

### Patch Changes

- f9c893c: Update the device list when local media is started with a stream
- 5c68447: Turn off the SFU CPU overuse watch in Node.js, where sender stats aren't available
- b131997: Keep local media started before joining a room running, so joining no longer hangs when the app starts the camera and microphone before it joins. Local media is now stopped only when leaving a room.

## 1.35.0

### Minor Changes

- 6868541: The room connection state says why you were removed from the room. `kickReason` is a `KickReason`: `"end-meeting"`
  when the host ended the meeting for everyone and `"kick"` when the host removed you, taken from the server's
  `client_kicked`. It's null until you're kicked, and cleared when you join again. `selectRoomConnectionKickReason`
  reads it from the store.

### Patch Changes

- 6bd58eb: Let participants who can't spotlight remove the spotlight from their own camera or screenshare, as in the Whereby app. `removeSpotlight(id)` no longer needs host privileges when `id` is one of the local participant's own client views. `VideoGrid`'s default participant menu shows Spotlight only to participants who can spotlight, and Remove spotlight on a participant's own spotlighted tiles.
- d91df98: Fix spotlighting a screenshare. `spotlightParticipant(id)` and `removeSpotlight(id)` (on `GridClient`, `RoomConnectionClient` and `useRoomConnection`) take a client view id: the participant's id for their camera, as before, or the screenshare's view id (`pres-<participantId>`) for their screenshare. Spotlight in `VideoGrid`'s participant menu now works on screenshare tiles, and spotlighting a camera no longer depends on the order of the client views.
- Updated dependencies [176e6d4]
  - @whereby.com/media@11.8.1
  - @whereby.com/audio-denoiser@1.0.52

## 1.34.6

### Patch Changes

- dd3038c: Stop the app only once when leaving a room more than once
- f10a2b2: Forget the picked speaker when it's no longer in the device list

## 1.34.5

### Patch Changes

- 11a8d5e: Stop the camera and microphone from a start that is still running when local media is stopped
- e2e490a: Get a camera or microphone when turned on after starting local media without any
- 82c61c7: Send whether the audio denoiser is on to rtcstats as `audioDenoiser`
- 22950fd: Send the camera effect state to rtcstats as `cameraEffects`

## 1.34.4

### Patch Changes

- ab9c9ac: Send the local media's tracks to rtcstats as `localStream` `tracks` instead of `stream`

## 1.34.3

### Patch Changes

- 85e3cbd: Apply the camera effect again when the camera switch ends, not after the device is set
- 7c9fc9d: Keep the audio denoiser on during camera switches

## 1.34.2

### Patch Changes

- 6813d42: Stop the camera when it's turned off while it's being turned on
- 6813d42: Update the device list after the first camera or microphone permission
- c3a1371: Retry the camera and microphone separately when starting local media fails

## 1.34.1

### Patch Changes

- 0b023d1: Stop sending an all-zero insightsStats sample to rtcstats when the RtcManager is initialized

## 1.34.0

### Minor Changes

- 697c1e0: Mention participants in chat: `sendChatMessage` takes an optional list of mentions (`{ clientId, displayName }`), chat messages keep the `mentions` they arrive with, and `mentionsLocalParticipant` says whether a message mentions you. Mentions work both ways with Whereby's own room app.
- 473335b: Keep every message the host sends while you knock. The new `knockResponses` field on the room connection state
  lists them oldest first, and two identical messages show up as two. `subscribeToKnockResponses` is called when it
  changes. The list clears when the knock ends: let in, turned away or cancelled. `cancelKnock()` now also works while
  you're on hold.

### Patch Changes

- Updated dependencies [62df102]
  - @whereby.com/media@11.8.0
  - @whereby.com/audio-denoiser@1.0.51

## 1.33.23

### Patch Changes

- 8ad2b90: Send the room's SFU server to rtcstats, or null in a normal (peer-to-peer) room

## 1.33.22

### Patch Changes

- cab3549: Never set the current camera or microphone id to null
- b5db8bd: Keep `broadcast` and `breakoutGroup` on received chat messages
- 61826e9: Keep the running breakout session in the breakout state when the server replies to an update with an error
- 2099919: Keep a breakout grace period of 0 seconds in the breakout state, instead of replacing it with 10 or 30 seconds
- Updated dependencies [cab3549]
  - @whereby.com/media@11.7.0
  - @whereby.com/audio-denoiser@1.0.50

## 1.33.21

### Patch Changes

- 3390bea: Notify local media subscribers when turning the camera on or off adds or removes a track

## 1.33.20

### Patch Changes

- Updated dependencies [eb6fdf5]
  - @whereby.com/media@11.6.2
  - @whereby.com/audio-denoiser@1.0.49

## 1.33.19

### Patch Changes

- f0a7e4b: Don't send a screenshare stop to rtcstats when joining a room without a screenshare

## 1.33.18

### Patch Changes

- a47cd6b: Wait until unmute to get a microphone picked while muted

## 1.33.17

### Patch Changes

- ef0fec7: Send the user role to rtcstats as `role`, the key rtcstats reads it from

## 1.33.16

### Patch Changes

- 6e05844: Send the room mode to rtcstats

## 1.33.15

### Patch Changes

- 4b7efaa: Clear local media errors when a later getUserMedia for the same kind succeeds
- Updated dependencies [5bb366e]
  - @whereby.com/media@11.6.1
  - @whereby.com/audio-denoiser@1.0.48

## 1.33.14

### Patch Changes

- aa0a64e: Send recording and transcribing to rtcstats when they start and stop, instead of only when a participant joins

## 1.33.13

### Patch Changes

- Updated dependencies [a1f85a9]
- Updated dependencies [a1f85a9]
  - @whereby.com/media@11.6.0
  - @whereby.com/audio-denoiser@1.0.47

## 1.33.12

### Patch Changes

- Updated dependencies [977a748]
  - @whereby.com/media@11.5.8
  - @whereby.com/audio-denoiser@1.0.46

## 1.33.11

### Patch Changes

- e951d37: Get a new microphone on unmute when the muted one ended while an audio effect is on
- Updated dependencies [537a889]
  - @whereby.com/media@11.5.7
  - @whereby.com/audio-denoiser@1.0.45

## 1.33.10

### Patch Changes

- 269dd15: Fix camera switches with a camera effect on, and apply the effect again on the camera we end up with
- f0a9b26: Report the actual error when starting local media or picking a device fails, and report camera errors when switching or turning on the camera fails

## 1.33.9

### Patch Changes

- 46386c4: Send changes of the signal and RTC connection status to rtcstats, not only their values when the RtcManager is initialized

## 1.33.8

### Patch Changes

- 699c1f0: Get a new microphone on unmute when the muted one was unplugged
- a854607: Keep busy devices in the camera and microphone device lists, and deprecate busy device state
- a854607: Stop marking devices as busy when a stream switch fails
- 7e94ab3: Update the device list after local media has started, so devices show up when permission was given at start

## 1.33.7

### Patch Changes

- Updated dependencies [855e36b]
  - @whereby.com/media@11.5.6
  - @whereby.com/audio-denoiser@1.0.44

## 1.33.6

### Patch Changes

- Updated dependencies [f213029]
  - @whereby.com/media@11.5.5
  - @whereby.com/audio-denoiser@1.0.43

## 1.33.5

### Patch Changes

- Updated dependencies [4cebeb6]
  - @whereby.com/media@11.5.4
  - @whereby.com/audio-denoiser@1.0.42

## 1.33.4

### Patch Changes

- Updated dependencies [2e1e325]
  - @whereby.com/media@11.5.3
  - @whereby.com/audio-denoiser@1.0.41

## 1.33.3

### Patch Changes

- c95afe1: Check every rtcstats value that an action triggers, not only the first one, so roomSessionId is sent when a participant joins, and don't send unchanged object values, such as recording and transcribing, to rtcstats again

## 1.33.2

### Patch Changes

- Updated dependencies [30905d4]
  - @whereby.com/media@11.5.2
  - @whereby.com/audio-denoiser@1.0.40

## 1.33.1

### Patch Changes

- Updated dependencies [a71a4f1]
  - @whereby.com/media@11.5.1
  - @whereby.com/audio-denoiser@1.0.39

## 1.33.0

### Minor Changes

- 7a954c6: Add tile ordering to `GridClient`. `reorderClientViews({ id, targetId })` swaps two client views and
  `setClientViewOrder(ids)` puts the listed client views first, for this participant only. `allClientViews` follows the
  order: unlisted client views keep their current order, and new ones go at the end. The views keep their ids, so video
  elements don't remount. Hosts can also swap two
  spotlighted client views for the whole room with `swapSpotlightOrder({ id, targetId })`, and the grid state has a new
  `canSpotlight` field.

### Patch Changes

- Updated dependencies [9c755ea]
  - @whereby.com/media@11.5.0
  - @whereby.com/audio-denoiser@1.0.38

## 1.32.1

### Patch Changes

- f87becb: Keep the microphone muted and the camera off when they are turned off while a device switch is running

## 1.32.0

### Minor Changes

- d0085f2: Add `isLocked` to the room connection state, with `subscribeToRoomLock` and the `room-lock:changed` event, so an app
  knows before `joinRoom()` whether it will have to knock. It's `null` until known, and for a room that doesn't exist,
  is banned or couldn't be fetched.
  
  `RoomConnectionClient.initialize()` now fetches the room from the Whereby API when given a new room URL, or the same
  URL after a failed fetch. While in a room it waits until leaving, and assistants and Node.js participants skip it.
  In a room, the signal server keeps `isLocked` current, and it keeps its last value after leaving.
  `createServices()` returns the new `fetchRoomFromRoomUrl` it uses, and `@whereby.com/core/redux` exports
  `selectRoomLockState`.
  
  `RoomConnectionState.isLocked` and the new `RoomState` fields are required, so code that builds these objects by hand,
  such as test mocks or a preloaded store state, needs them added. `selectRoomIsLocked` can now be `true` before joining,
  from the fetched room.

### Patch Changes

- 329d182: Pause and resume audio in the RtcManager when the microphone is toggled, so unmuting after joining muted works in SFU
- 90793df: `createServices().fetchOrganizationFromRoomUrl` reuses an organization it has already fetched for the subdomain.
  A failed lookup isn't kept, so the next call tries again.
- Updated dependencies [876a803]
  - @whereby.com/media@11.4.3
  - @whereby.com/audio-denoiser@1.0.37

## 1.31.7

### Patch Changes

- 60c43f3: Keep JSDoc comments in the published types
- 67be846: Pause and resume video in the RtcManager when the camera is toggled, and hand over the new camera track with `replaceTrack`
- Updated dependencies [45f872c]
- Updated dependencies [60c43f3]
  - @whereby.com/media@11.4.2
  - @whereby.com/audio-denoiser@1.0.36

## 1.31.6

### Patch Changes

- 774fa9d: Hand over a new camera or microphone track to the RtcManager also when there was no track of that kind before
- Updated dependencies [7a5bee1]
  - @whereby.com/media@11.4.1
  - @whereby.com/audio-denoiser@1.0.35

## 1.31.5

### Patch Changes

- 75ed1a8: Only switch to a newly added camera or microphone before joining the room
- 3e5f566: Only mark a device as busy when switching to it fails

## 1.31.4

### Patch Changes

- b4aa96a: Deprecate doTriggerLocalStreamRefresh
- b4aa96a: Don't ask for media when changing a video mode while the camera is off, and don't ask for the microphone when changing a video mode
- 2df89b2: Connect to rtcstats with the room's path and origin instead of the page's
- Updated dependencies [7d32d60]
- Updated dependencies [295015f]
  - @whereby.com/media@11.4.0
  - @whereby.com/audio-denoiser@1.0.34

## 1.31.3

### Patch Changes

- df99011: Update axios to 1.21 for security fixes
- Updated dependencies [df99011]
  - @whereby.com/media@11.3.5
  - @whereby.com/audio-denoiser@1.0.33

## 1.31.2

### Patch Changes

- 55ed41d: Allow toggling the camera again after turning it on fails
- 3a1f4a4: Keep the picked camera while the camera is off

## 1.31.1

### Patch Changes

- 973932c: Don't ask for a microphone when started without audio, and show the device in use after picking a camera or microphone

## 1.31.0

### Minor Changes

- ad482a2: Reject `joinRoom()` with `"join_cancelled"` when the room is left, or joined again, before the join has finished.
  Before, the promise never settled. The rejection isn't reported as unhandled, so apps that leave without awaiting the
  join (on unmount, for example) see no change. The new `JoinRoomErrorNames` type lists the errors the SDK rejects with.
- 4b84e6f: Add `joinStage` to the room connection state: the step `joinRoom()` is waiting on (`"credentials"`, `"organization"`,
  `"local_media"`, `"signal_connect"`, `"identify_device"` or `"join_room"`), or `null` when no join is in progress.
  Apps can use it to tell users what a slow join is waiting for, or to give up on a join after a time they choose. Read it
  with `getState()`, `subscribeToJoinStage()` or the `connection:join-stage-changed` event. The `JoinRoomStage` type
  lists the values.

### Patch Changes

- 1ce00a3: Don't start a second camera or microphone request on a device change while a switch is running
- e0bad10: Close the signal socket when a join fails, or when `leaveRoom()` is called before the socket has connected. The socket
  kept reconnecting in the background, so a failed join could later change `connectionStatus` from `"disconnected"` to
  `"reconnecting"` and stay there.
- 0e120fe: Use new device credentials even when they can't be saved to storage. Before, a blocked `localStorage` made the SDK
  request new credentials every 2 seconds and the join never completed.

## 1.30.0

### Minor Changes

- 548766c: Switch to another camera or microphone when the one in use is removed, and don't switch a camera or microphone that is turned off

### Patch Changes

- 91e636f: Set the `repository` field in package.json so npm can link each release to its source and build provenance
- Updated dependencies [91e636f]
  - @whereby.com/audio-denoiser@1.0.32
  - @whereby.com/camera-effects@1.1.4
  - @whereby.com/media@11.3.4

## 1.29.0

### Minor Changes

- c2d819e: core: `WherebyClient` takes optional `apiBaseUrl` and `signalBaseUrl` options. A client created with them sends its API
  requests and signal connection to those URLs. Without them nothing changes. The options are internal and may change
  without notice.

## 1.28.0

### Minor Changes

- c5d5528: core: Add `WherebyClient.getDeviceCredentials()`, for apps that call the Whereby API as the same device as the SDK. It
  returns the device's `{ deviceId, hmac }` as a plain object, or `null`, and registers the device on its first call, as
  joining a room does. The app builds the `Authorization: Basic base64(deviceId:hmac)` header itself. The
  `DeviceCredentials` type is exported from `@whereby.com/core` and `@whereby.com/browser-sdk/react`.

## 1.27.1

### Patch Changes

- Updated dependencies [4178701]
    - @whereby.com/media@11.3.3
    - @whereby.com/audio-denoiser@1.0.31

## 1.27.0

### Minor Changes

- 4262db6: Add localParticipantQualityReport state (call quality and CPU level) and subscribeToLocalParticipantQualityReport API to RoomConnectionClient

    Rename CALL_QUALITY_LEVELS to IN_CALL_QUALITY_LEVELS (CALL_QUALITY_LEVELS is kept as a deprecated alias)

- 6d4337f: Add roomSessionId to roomConnection

## 1.26.2

### Patch Changes

- eb6224f: Report a failed organization fetch instead of leaving the join hanging. The connection status becomes `disconnected`
  with the error `organization_fetch_failed`, and `joinRoom()` rejects with the same error.

## 1.26.1

### Patch Changes

- 93c88ad: Report the device's real screen sharing support as `canScreenshare` when joining or knocking on a room, instead of always `true`
- Updated dependencies [bee395d]
    - @whereby.com/media@11.3.2
    - @whereby.com/audio-denoiser@1.0.30

## 1.26.0

### Minor Changes

- dbe6908: Add remoteParticipantQualityReport state and subscribeToRemoteParticipantQualityReport API to RoomConnectionClient
- 37a0a96: Add Call Quality API processing and state handling

### Patch Changes

- Updated dependencies [60400ba]
    - @whereby.com/media@11.3.1
    - @whereby.com/audio-denoiser@1.0.29

## 1.25.0

### Minor Changes

- 9a5729a: Report the local reconnect lifecycle. `connectionStatus` is now `reconnecting` as soon as the signal connection drops
  and while it retries, and `disconnected` only when the SDK has stopped retrying. A new `reconnecting` notification is
  sent when the connection drops while in the room. A new `room:rejoined` client event (with `selfId`, `previousSelfId`
  and `selfIdChanged`) fires once the room has been joined again, and a new `reconnected` notification is sent at the
  same time. `signalOk` still fires when the socket reconnects.

## 1.24.0

### Minor Changes

- 4d4690e: media: Changes framerate to 30fps

### Patch Changes

- Updated dependencies [4d4690e]
    - @whereby.com/media@11.3.0
    - @whereby.com/audio-denoiser@1.0.28

## 1.23.4

### Patch Changes

- Updated dependencies [1d2f438]
    - @whereby.com/media@11.2.5
    - @whereby.com/audio-denoiser@1.0.27

## 1.23.3

### Patch Changes

- Updated dependencies [f22a8f0]
    - @whereby.com/media@11.2.4
    - @whereby.com/audio-denoiser@1.0.26

## 1.23.2

### Patch Changes

- Updated dependencies [85853fd]
    - @whereby.com/media@11.2.3
    - @whereby.com/audio-denoiser@1.0.25

## 1.23.1

### Patch Changes

- Updated dependencies [f1c8481]
    - @whereby.com/media@11.2.2
    - @whereby.com/audio-denoiser@1.0.24

## 1.23.0

### Minor Changes

- 82112a4: Add audio-only mode (pause incoming video) to Core SDK
- 409e5e5: Add subscribeToAudioOnlyMode and audio-only-mode:changed event to RoomConnectionClient

### Patch Changes

- dd9b5bd: Re-add the local camera stream when the RtcManager is recreated (e.g. after rejoining with a new selfId)
- bb0b42f: Re-add an active local screenshare when the RtcManager is recreated (e.g. after rejoining with a new selfId)
- b8901d6: Keep remote screenshares visible in P2P rooms when audio-only mode is enabled
- Updated dependencies [6c3e121]
- Updated dependencies [77ead1a]
    - @whereby.com/media@11.2.1
    - @whereby.com/audio-denoiser@1.0.23

## 1.22.0

### Minor Changes

- e1eba70: Add room integrations, for sharing a YouTube video or a Miro board with everyone in the room.
    - `@whereby.com/core`: `roomIntegrations` state (enabled and running integrations, `error`) and the `startRoomIntegration`, `stopRoomIntegration` and `updateRoomIntegrationProps` actions. Errors carry a `code` as well as a `message`. `roomIntegrationContent.youtube()` and `roomIntegrationContent.miro()` build the content to start without a picker, for example from the Node SDK.
    - `@whereby.com/browser-sdk`: `useRoomIntegrationView` and `useRoomIntegrationPicker`, headless hooks that return `iframeProps` for an iframe you render, and `subscribeToRoomIntegrationPicker` for use outside React. `VideoGrid` shows a running integration on the stage, in a frame it renders for you. Pass `renderIntegration` to render it yourself, or `enableIntegrations={false}` to keep integrations out of the grid. `useGrid` is now exported, and returns integration cells when called with `includeIntegrations: true`.
    - `@whereby.com/media`: room integration signal event and request types.

### Patch Changes

- Updated dependencies [e1eba70]
    - @whereby.com/media@11.2.0
    - @whereby.com/audio-denoiser@1.0.22

## 1.21.2

### Patch Changes

- Updated dependencies [ce03fc0]
    - @whereby.com/media@11.1.3
    - @whereby.com/audio-denoiser@1.0.21

## 1.21.1

### Patch Changes

- Updated dependencies [d341894]
    - @whereby.com/media@11.1.2
    - @whereby.com/audio-denoiser@1.0.20

## 1.21.0

### Minor Changes

- d859106: Add ability to ask participant to screen share and/or turn off participant screenshares (host-only controls)
- ac6abfc: Add 'subscribeToLocalScreenshare' and deprecate 'subscribeToLocalScreenshareStatus' in Core API RoomConnection client API

### Patch Changes

- Updated dependencies [d859106]
    - @whereby.com/media@11.1.1
    - @whereby.com/audio-denoiser@1.0.19

## 1.20.3

### Patch Changes

- Updated dependencies [fee01ea]
    - @whereby.com/media@11.1.0
    - @whereby.com/audio-denoiser@1.0.18

## 1.20.2

### Patch Changes

- Updated dependencies [c06798e]
    - @whereby.com/media@11.0.0
    - @whereby.com/audio-denoiser@1.0.17

## 1.20.1

### Patch Changes

- Updated dependencies [aa84f44]
    - @whereby.com/media@10.0.1
    - @whereby.com/audio-denoiser@1.0.16

## 1.20.0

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

- 589c2ae: Fix local screenshare status

## 1.19.0

### Minor Changes

- 670bf27: Send rtcManager.disconnect with clientClaim on clientLeft event

### Patch Changes

- Updated dependencies [670bf27]
- Updated dependencies [084798b]
    - @whereby.com/media@10.0.0
    - @whereby.com/audio-denoiser@1.0.15

## 1.18.7

### Patch Changes

- 1ba3ce6: Allow sharing files as a chat message reply. `sendFiles` now takes an options argument with `parentId` and `isBroadcast`, so files can be attached to a reply and broadcast to all breakout groups

## 1.18.6

### Patch Changes

- Updated dependencies [a3768da]
    - @whereby.com/media@9.7.4
    - @whereby.com/audio-denoiser@1.0.14

## 1.18.5

### Patch Changes

- Updated dependencies [6800831]
    - @whereby.com/media@9.7.3
    - @whereby.com/audio-denoiser@1.0.13

## 1.18.4

### Patch Changes

- Updated dependencies [0cb6e55]
    - @whereby.com/media@9.7.2
    - @whereby.com/audio-denoiser@1.0.12

## 1.18.3

### Patch Changes

- Updated dependencies [01072bf]
    - @whereby.com/media@9.7.1
    - @whereby.com/audio-denoiser@1.0.11

## 1.18.2

### Patch Changes

- Updated dependencies [ac8571e]
    - @whereby.com/media@9.7.0
    - @whereby.com/audio-denoiser@1.0.10

## 1.18.1

### Patch Changes

- Updated dependencies [34f86b3]
    - @whereby.com/media@9.6.1
    - @whereby.com/audio-denoiser@1.0.9

## 1.18.0

### Minor Changes

- 6aa45eb: Add advanced breakout controls
- 489953e: Add support for breakout configuration

### Patch Changes

- Updated dependencies [489953e]
    - @whereby.com/media@9.6.0
    - @whereby.com/audio-denoiser@1.0.8

## 1.17.0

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
    - @whereby.com/audio-denoiser@1.0.7

## 1.16.3

### Patch Changes

- e54cab7: core: release camera and microphone when the local client is kicked, eg when the meeting is ended by the host

## 1.16.2

### Patch Changes

- Updated dependencies [d0c633b]
    - @whereby.com/media@9.4.0
    - @whereby.com/audio-denoiser@1.0.6

## 1.16.1

### Patch Changes

- 89cfd0c: Fix crash in non-browser environments
- Updated dependencies [89cfd0c]
    - @whereby.com/media@9.3.1
    - @whereby.com/audio-denoiser@1.0.5

## 1.16.0

### Minor Changes

- 6be9bc2: Decode roomUrl on doAppStart

## 1.15.3

### Patch Changes

- Updated dependencies [aab898a]
    - @whereby.com/media@9.3.0
    - @whereby.com/audio-denoiser@1.0.4

## 1.15.2

### Patch Changes

- c7a6770: Fix camera effects being lost when the camera is toggled off and on.

    The active effect is now remembered while the camera is off and automatically re-applied to the new camera track when the camera is turned back on, so effects keep working (and can still be changed) after a toggle.

## 1.15.1

### Patch Changes

- Updated dependencies [32e6693]
    - @whereby.com/media@9.2.7
    - @whereby.com/audio-denoiser@1.0.3

## 1.15.0

### Minor Changes

- 41b7d6e: Add live captions support to Core SDK

### Patch Changes

- Updated dependencies [41b7d6e]
    - @whereby.com/media@9.2.6
    - @whereby.com/audio-denoiser@1.0.2

## 1.14.2

### Patch Changes

- Updated dependencies [ddaa203]
    - @whereby.com/camera-effects@1.1.3

## 1.14.1

### Patch Changes

- Updated dependencies [36bf846]
    - @whereby.com/camera-effects@1.1.2

## 1.14.0

### Minor Changes

- 2da8deb: Add file sharing support

### Patch Changes

- Updated dependencies [2da8deb]
    - @whereby.com/media@9.2.5
    - @whereby.com/audio-denoiser@1.0.1

## 1.13.0

### Minor Changes

- add4500: Add audio denoiser support

### Patch Changes

- 6afb2ae: Bundle `@whereby.com/audio-denoiser` and `@whereby.com/camera-effects` as direct dependencies instead of optional peer dependencies. Consumers no longer need to install these packages separately to use noise reduction or camera effects. The effect code is still loaded on demand via dynamic import, so there is no impact on initial bundle size for consumers who don't use these features.
- Updated dependencies [add4500]
    - @whereby.com/audio-denoiser@1.0.0

## 1.12.1

### Patch Changes

- Updated dependencies [f453a6b]
    - @whereby.com/media@9.2.4

## 1.12.0

### Minor Changes

- e38a74f: Add video HD mode and Widescreen mode toggles to Core SDK

## 1.11.3

### Patch Changes

- Updated dependencies [35d6da0]
    - @whereby.com/media@9.2.3

## 1.11.2

### Patch Changes

- Updated dependencies [b0007d0]
    - @whereby.com/media@9.2.2

## 1.11.1

### Patch Changes

- Updated dependencies [2a6f2e5]
    - @whereby.com/media@9.2.1

## 1.11.0

### Minor Changes

- c6ca91d: Add chat message removal API and chat message removal response handling to Core SDK

### Patch Changes

- 563b5c5: Expose parentId (if available) with chat messages to render reply interfaces
- Updated dependencies [b86c66d]
- Updated dependencies [c6ca91d]
- Updated dependencies [b86c66d]
    - @whereby.com/media@9.2.0

## 1.10.19

### Patch Changes

- Updated dependencies [1893566]
    - @whereby.com/media@9.1.1

## 1.10.18

### Patch Changes

- Updated dependencies [9672c3d]
    - @whereby.com/media@9.1.0

## 1.10.17

### Patch Changes

- Updated dependencies [f5029ed]
    - @whereby.com/media@9.0.0

## 1.10.16

### Patch Changes

- Updated dependencies [e0a0059]
    - @whereby.com/media@8.3.5

## 1.10.15

### Patch Changes

- Updated dependencies [de1fef4]
    - @whereby.com/media@8.3.4

## 1.10.14

### Patch Changes

- Updated dependencies [8b85220]
    - @whereby.com/media@8.3.3

## 1.10.13

### Patch Changes

- Updated dependencies [4f97295]
    - @whereby.com/media@8.3.2

## 1.10.12

### Patch Changes

- Updated dependencies [a1dc8b5]
    - @whereby.com/media@8.3.1

## 1.10.11

### Patch Changes

- Updated dependencies [065d97c]
    - @whereby.com/media@8.3.0

## 1.10.10

### Patch Changes

- Updated dependencies [4c78d73]
    - @whereby.com/media@8.2.8

## 1.10.9

### Patch Changes

- Updated dependencies [44135ea]
    - @whereby.com/media@8.2.7

## 1.10.8

### Patch Changes

- Updated dependencies [06c721c]
    - @whereby.com/media@8.2.6

## 1.10.7

### Patch Changes

- Updated dependencies [b5be48d]
    - @whereby.com/media@8.2.5

## 1.10.6

### Patch Changes

- Updated dependencies [7ba83ae]
    - @whereby.com/media@8.2.4

## 1.10.5

### Patch Changes

- Updated dependencies [c1d8afa]
    - @whereby.com/media@8.2.3

## 1.10.4

### Patch Changes

- Updated dependencies [629c999]
    - @whereby.com/media@8.2.2

## 1.10.3

### Patch Changes

- 8d70188: Stop camera effect stream on leave room

## 1.10.2

### Patch Changes

- Updated dependencies [2bfa3f0]
    - @whereby.com/media@8.2.1

## 1.10.1

### Patch Changes

- Updated dependencies [fe31b39]
    - @whereby.com/media@8.2.0

## 1.10.0

### Minor Changes

- 33d60b7: Add camera, mic, and connection error subscribers to RoomConnectionClient

### Patch Changes

- Updated dependencies [8a9e318]
    - @whereby.com/media@8.1.0

## 1.9.17

### Patch Changes

- Updated dependencies [8c7a3c9]
    - @whereby.com/media@8.0.11

## 1.9.16

### Patch Changes

- Updated dependencies [f7dacba]
    - @whereby.com/media@8.0.10

## 1.9.15

### Patch Changes

- 84c0766: Clarify stream unaccept in SFU breakout groups

## 1.9.14

### Patch Changes

- Updated dependencies [b7d9de3]
    - @whereby.com/media@8.0.9

## 1.9.13

### Patch Changes

- Updated dependencies [db7e0df]
    - @whereby.com/media@8.0.8

## 1.9.12

### Patch Changes

- Updated dependencies [0dbcd5f]
    - @whereby.com/media@8.0.7

## 1.9.11

### Patch Changes

- Updated dependencies [9628440]
- Updated dependencies [ffa3d5e]
- Updated dependencies [30c9f23]
    - @whereby.com/media@8.0.6

## 1.9.10

### Patch Changes

- Updated dependencies [ea491fa]
    - @whereby.com/media@8.0.5

## 1.9.9

### Patch Changes

- Updated dependencies [c3a4011]
    - @whereby.com/media@8.0.4

## 1.9.8

### Patch Changes

- Updated dependencies [4c3daf0]
    - @whereby.com/media@8.0.3

## 1.9.7

### Patch Changes

- Updated dependencies [7fbae0b]
- Updated dependencies [770f08e]
    - @whereby.com/media@8.0.2

## 1.9.6

### Patch Changes

- Updated dependencies [41dd1dd]
    - @whereby.com/media@8.0.1

## 1.9.5

### Patch Changes

- 4b56a6a: Pass all constraints in webrtcProvider
- Updated dependencies [4b56a6a]
    - @whereby.com/media@8.0.0

## 1.9.4

### Patch Changes

- Updated dependencies [b453ab7]
- Updated dependencies [b79a47a]
    - @whereby.com/media@7.0.1

## 1.9.3

### Patch Changes

- 8407371: Revert: Update device and constraints handling
- Updated dependencies [8407371]
    - @whereby.com/media@7.0.0

## 1.9.2

### Patch Changes

- 92033fc: Update device and constraints handling
- Updated dependencies [92033fc]
    - @whereby.com/media@6.0.0

## 1.9.1

### Patch Changes

- Updated dependencies [c2365e3]
    - @whereby.com/media@5.0.2

## 1.9.0

### Minor Changes

- d87f352: Add live transcription start/stop APIs

### Patch Changes

- Updated dependencies [d87f352]
    - @whereby.com/media@5.0.1

## 1.8.2

### Patch Changes

- Updated dependencies [b54ca9a]
    - @whereby.com/media@5.0.0

## 1.8.1

### Patch Changes

- afd5f27: Use new RTC manager APIs for streams
- Updated dependencies [afd5f27]
    - @whereby.com/media@4.0.0

## 1.8.0

### Minor Changes

- 2331191: Add support for screenshare with audio

### Patch Changes

- Updated dependencies [2c10eb8]
    - @whereby.com/media@3.1.1

## 1.7.0

### Minor Changes

- 5b73eb9: Pass clientClaim when knocking on a room to assume existing client identity

## 1.6.15

### Patch Changes

- 7f06c4f: Clean up camera effect stream when leaving room

## 1.6.14

### Patch Changes

- Updated dependencies [1596cbe]
    - @whereby.com/media@3.1.0

## 1.6.13

### Patch Changes

- Updated dependencies [4e41698]
    - @whereby.com/media@3.0.0

## 1.6.12

### Patch Changes

- Updated dependencies [d1793e1]
- Updated dependencies [f0b9026]
- Updated dependencies [e09ac63]
    - @whereby.com/media@2.9.2

## 1.6.11

### Patch Changes

- Updated dependencies [a549b28]
- Updated dependencies [8f85f09]
    - @whereby.com/media@2.9.1

## 1.6.10

### Patch Changes

- Updated dependencies [bfa4873]
    - @whereby.com/media@2.9.0

## 1.6.9

### Patch Changes

- Updated dependencies [cdf52c8]
    - @whereby.com/media@2.8.9

## 1.6.8

### Patch Changes

- Updated dependencies [27cea25]
    - @whereby.com/media@2.8.8

## 1.6.7

### Patch Changes

- Updated dependencies [046a040]
    - @whereby.com/media@2.8.7

## 1.6.6

### Patch Changes

- Updated dependencies [16e9618]
    - @whereby.com/media@2.8.6

## 1.6.5

### Patch Changes

- Updated dependencies [008c27f]
    - @whereby.com/media@2.8.5

## 1.6.4

### Patch Changes

- 8475b93: Update unit-tests
- Updated dependencies [8475b93]
    - @whereby.com/media@2.8.4

## 1.6.3

### Patch Changes

- 0e44dbb: Remove deprecated media stream handling
- Updated dependencies [0e44dbb]
    - @whereby.com/media@2.8.3

## 1.6.2

### Patch Changes

- Updated dependencies [6688afd]
    - @whereby.com/media@2.8.2

## 1.6.1

### Patch Changes

- Updated dependencies [e79e430]
    - @whereby.com/media@2.8.1

## 1.6.0

### Minor Changes

- f2b6c9f: Add `isAudioRecorder` client property

### Patch Changes

- Updated dependencies [f2b6c9f]
    - @whereby.com/media@2.8.0

## 1.5.14

### Patch Changes

- Updated dependencies [6218c82]
    - @whereby.com/media@2.7.4

## 1.5.13

### Patch Changes

- Updated dependencies [45b940c]
    - @whereby.com/media@2.7.3

## 1.5.12

### Patch Changes

- Updated dependencies [8311ad3]
    - @whereby.com/media@2.7.2

## 1.5.11

### Patch Changes

- Updated dependencies [67fca41]
    - @whereby.com/media@2.7.1

## 1.5.10

### Patch Changes

- Updated dependencies [6b25d18]
    - @whereby.com/media@2.7.0

## 1.5.9

### Patch Changes

- aa8925c: Use getDisplayMedia utility function
- Updated dependencies [aa8925c]
    - @whereby.com/media@2.6.10

## 1.5.8

### Patch Changes

- Updated dependencies [9cc0be3]
- Updated dependencies [eb00d2b]
    - @whereby.com/media@2.6.9

## 1.5.7

### Patch Changes

- Updated dependencies [345168f]
    - @whereby.com/media@2.6.8

## 1.5.6

### Patch Changes

- Updated dependencies [ec4d584]
    - @whereby.com/media@2.6.7

## 1.5.5

### Patch Changes

- Updated dependencies [74333fd]
    - @whereby.com/media@2.6.6

## 1.5.4

### Patch Changes

- Updated dependencies [5059e3b]
- Updated dependencies [d18d170]
    - @whereby.com/media@2.6.5

## 1.5.3

### Patch Changes

- Updated dependencies [ae27326]
    - @whereby.com/media@2.6.4

## 1.5.2

### Patch Changes

- Updated dependencies [b804fd2]
- Updated dependencies [7c27cdb]
    - @whereby.com/media@2.6.3

## 1.5.1

### Patch Changes

- Updated dependencies [8da9afa]
    - @whereby.com/media@2.6.2

## 1.5.0

### Minor Changes

- 4b95fd0: Add cancel knock action

### Patch Changes

- Updated dependencies [4b95fd0]
    - @whereby.com/media@2.6.1

## 1.4.1

### Patch Changes

- Updated dependencies [9bacea2]
    - @whereby.com/media@2.6.0

## 1.4.0

### Minor Changes

- 9fe1ad1: Enable custom image camera effects

## 1.3.1

### Patch Changes

- Updated dependencies [a5f001d]
    - @whereby.com/media@2.5.5

## 1.3.0

### Minor Changes

- c5c67f6: Add camera-effects support

## 1.2.9

### Patch Changes

- Updated dependencies [cd89873]
    - @whereby.com/media@2.5.4

## 1.2.8

### Patch Changes

- Updated dependencies [f95668e]
    - @whereby.com/media@2.5.3

## 1.2.7

### Patch Changes

- Updated dependencies [96ff5f3]
    - @whereby.com/media@2.5.2

## 1.2.6

### Patch Changes

- Updated dependencies [71ea8ae]
    - @whereby.com/media@2.5.1

## 1.2.5

### Patch Changes

- Updated dependencies [8418cbc]
    - @whereby.com/media@2.5.0

## 1.2.4

### Patch Changes

- b7288f6: Add captions enabled/disabled signal events

## 1.2.3

### Patch Changes

- Updated dependencies [1903612]
    - @whereby.com/media@2.4.0

## 1.2.2

### Patch Changes

- Updated dependencies [94e6296]
    - @whereby.com/media@2.3.0

## 1.2.1

### Patch Changes

- 6a7006e: Update readme

## 1.2.0

### Minor Changes

- e3a06ca: Release assistant SDK

### Patch Changes

- Updated dependencies [e200b78]
- Updated dependencies [e3a06ca]
    - @whereby.com/media@2.2.0

## 1.1.8

### Patch Changes

- 143a26f: core readme updates

## 1.1.7

### Patch Changes

- Updated dependencies [d52b52f]
    - @whereby.com/media@2.1.5

## 1.1.6

### Patch Changes

- 2e3c066: Fix createStore/createServices type mismatch

## 1.1.5

### Patch Changes

- fd06800: Fix duplicate RemoteParticipantState export

## 1.1.4

### Patch Changes

- Updated dependencies [ce401f7]
    - @whereby.com/media@2.1.4

## 1.1.3

### Patch Changes

- Updated dependencies [b347996]
    - @whereby.com/media@2.1.3

## 1.1.2

### Patch Changes

- Updated dependencies [f549671]
    - @whereby.com/media@2.1.2

## 1.1.1

### Patch Changes

- 00b4ff2: Bump axios
- Updated dependencies [612f65b]
- Updated dependencies [63ac735]
    - @whereby.com/media@2.1.1

## 1.1.0

### Minor Changes

- 8a46a62: Send cloud recording rtcAnalytics event

### Patch Changes

- Updated dependencies [8a46a62]
- Updated dependencies [007d61b]
    - @whereby.com/media@2.1.0

## 1.0.2

### Patch Changes

- Updated dependencies [4242c01]
    - @whereby.com/media@2.0.0

## 1.0.1

### Patch Changes

- Updated dependencies [6636f3f]
    - @whereby.com/media@1.33.0

## 1.0.0

### Major Changes

- bb1e720: Public Core API

## 0.36.1

### Patch Changes

- Updated dependencies [329090d]
    - @whereby.com/media@1.32.1

## 0.36.0

### Minor Changes

- d47b159: Remove p2pVp9On flag

### Patch Changes

- Updated dependencies [d47b159]
- Updated dependencies [3606518]
    - @whereby.com/media@1.32.0

## 0.35.0

### Minor Changes

- 746902b: Enable VP9 for P2P calls

## 0.34.1

### Patch Changes

- Updated dependencies [dd6216c]
    - @whereby.com/media@1.31.0

## 0.34.0

### Minor Changes

- c1bb662: Respect hideInsightsDisplayNames when sending rtc-stats

### Patch Changes

- Updated dependencies [9f3d2e6]
    - @whereby.com/media@1.30.0

## 0.33.10

### Patch Changes

- Updated dependencies [68f8d85]
    - @whereby.com/media@1.29.0

## 0.33.9

### Patch Changes

- Updated dependencies [2a9feee]
    - @whereby.com/media@1.28.0

## 0.33.8

### Patch Changes

- Updated dependencies [ee76ef5]
    - @whereby.com/media@1.27.0

## 0.33.7

### Patch Changes

- Updated dependencies [c5e0177]
    - @whereby.com/media@1.26.0

## 0.33.6

### Patch Changes

- Updated dependencies [2f4e231]
    - @whereby.com/media@1.25.1

## 0.33.5

### Patch Changes

- Updated dependencies [05c7086]
    - @whereby.com/media@1.25.0

## 0.33.4

### Patch Changes

- Updated dependencies [794fea1]
    - @whereby.com/media@1.24.0

## 0.33.3

### Patch Changes

- Updated dependencies [bd95d49]
    - @whereby.com/media@1.23.3

## 0.33.2

### Patch Changes

- Updated dependencies [e19d99a]
    - @whereby.com/media@1.23.2

## 0.33.1

### Patch Changes

- Updated dependencies [c0d4b36]
    - @whereby.com/media@1.23.1

## 0.33.0

### Minor Changes

- e9ae7dc: Handle all cases where signalEvents.roomJoined returns error

### Patch Changes

- Updated dependencies [e9ae7dc]
    - @whereby.com/media@1.23.0

## 0.32.11

### Patch Changes

- Updated dependencies [3e1acc3]
    - @whereby.com/media@1.22.0

## 0.32.10

### Patch Changes

- Updated dependencies [775c2f1]
    - @whereby.com/media@1.21.1

## 0.32.9

### Patch Changes

- Updated dependencies [8d9a19d]
    - @whereby.com/media@1.21.0

## 0.32.8

### Patch Changes

- Updated dependencies [79350ae]
    - @whereby.com/media@1.20.1

## 0.32.7

### Patch Changes

- 5ba10b7: Export rtcEvents from core package

## 0.32.6

### Patch Changes

- Updated dependencies [595a889]
    - @whereby.com/media@1.20.0

## 0.32.5

### Patch Changes

- Updated dependencies [9bd1e91]
    - @whereby.com/media@1.19.0

## 0.32.4

### Patch Changes

- 47f1b36: Exclude captioner in breakout groups
- Updated dependencies [144c274]
- Updated dependencies [47f1b36]
    - @whereby.com/media@1.18.1

## 0.32.3

### Patch Changes

- Updated dependencies [36ffa21]
    - @whereby.com/media@1.18.0

## 0.32.2

### Patch Changes

- Updated dependencies [692ed26]
    - @whereby.com/media@1.17.16

## 0.32.1

### Patch Changes

- Updated dependencies [cdd379c]
    - @whereby.com/media@1.17.15

## 0.32.0

### Minor Changes

- 5476530: Add basic breakout groups support

### Patch Changes

- Updated dependencies [5476530]
    - @whereby.com/media@1.17.14

## 0.31.4

### Patch Changes

- Updated dependencies [cc22bea]
    - @whereby.com/media@1.17.13

## 0.31.3

### Patch Changes

- Updated dependencies [c4b4a83]
    - @whereby.com/media@1.17.12

## 0.31.2

### Patch Changes

- Updated dependencies [d46c94f]
    - @whereby.com/media@1.17.11

## 0.31.1

### Patch Changes

- Updated dependencies [9304948]
    - @whereby.com/media@1.17.10

## 0.31.0

### Minor Changes

- 0f0fa89: Do not send client metadata before connecting to room

## 0.30.4

### Patch Changes

- Updated dependencies [1b6e43c]
    - @whereby.com/media@1.17.9

## 0.30.3

### Patch Changes

- Updated dependencies [2d5bf4e]
    - @whereby.com/media@1.17.8

## 0.30.2

### Patch Changes

- Updated dependencies [2d9abec]
    - @whereby.com/media@1.17.7

## 0.30.1

### Patch Changes

- Updated dependencies [482c96d]
    - @whereby.com/media@1.17.6

## 0.30.0

### Minor Changes

- afe0308: Remove parseRoomUrlAndSubdomain fn

## 0.29.3

### Patch Changes

- Updated dependencies [d144d34]
- Updated dependencies [65c020b]
    - @whereby.com/media@1.17.5

## 0.29.2

### Patch Changes

- Updated dependencies [dc6bd5c]
- Updated dependencies [6ca79b8]
    - @whereby.com/media@1.17.4

## 0.29.1

### Patch Changes

- 3a9396f: Add .js files to the files array in package.json
- Updated dependencies [89c008e]
    - @whereby.com/media@1.17.3

## 0.29.0

### Minor Changes

- 392e210: Add missing `breakoutGroup` property to all in-room participants
- 34c8ba4: Add missing `breakoutGroup` property to all in-room screenshares

### Patch Changes

- Updated dependencies [392e210]
    - @whereby.com/media@1.17.2

## 0.28.7

### Patch Changes

- Updated dependencies [f393639]
    - @whereby.com/media@1.17.1

## 0.28.6

### Patch Changes

- Updated dependencies [76616f0]
    - @whereby.com/media@1.17.0

## 0.28.5

### Patch Changes

- Updated dependencies [eaf5096]
    - @whereby.com/media@1.16.3

## 0.28.4

### Patch Changes

- Updated dependencies [b5ec7b9]
    - @whereby.com/media@1.16.2

## 0.28.3

### Patch Changes

- Updated dependencies [b9aff12]
    - @whereby.com/media@1.16.1

## 0.28.2

### Patch Changes

- 30f1c57: Do not allow knocking if room is not locked

## 0.28.1

### Patch Changes

- Updated dependencies [0fa77c4]
    - @whereby.com/media@1.16.0

## 0.28.0

### Minor Changes

- fedea8c: Remove TURN enforcement, change node mediasoup device handler

### Patch Changes

- Updated dependencies [fedea8c]
    - @whereby.com/media@1.15.0

## 0.27.1

### Patch Changes

- Updated dependencies [ad22d11]
    - @whereby.com/media@1.14.2

## 0.27.0

### Minor Changes

- c149827: Add action to turn camera off for remote participants

### Patch Changes

- Updated dependencies [c149827]
    - @whereby.com/media@1.14.1

## 0.26.0

### Minor Changes

- 73c96f5: Add connection monitor rtc events handling

### Patch Changes

- 03c8fdf: Refactor RTCStats WebSocket connect timing
- Updated dependencies [73c96f5]
- Updated dependencies [03c8fdf]
    - @whereby.com/media@1.14.0

## 0.25.1

### Patch Changes

- Updated dependencies [a200436]
    - @whereby.com/media@1.13.0

## 0.25.0

### Minor Changes

- 58b9d4a: Close RtcStats connection when App is stopped

### Patch Changes

- Updated dependencies [58b9d4a]
    - @whereby.com/media@1.12.2

## 0.24.3

### Patch Changes

- 0d4385b: Enforce turn tls for dial-in peerconnections
- Updated dependencies [0d4385b]
    - @whereby.com/media@1.12.1

## 0.24.2

### Patch Changes

- Updated dependencies [9ce30c8]
    - @whereby.com/media@1.12.0

## 0.24.1

### Patch Changes

- Updated dependencies [d01aa03]
    - @whereby.com/media@1.11.1

## 0.24.0

### Minor Changes

- ada15ac: Add notification for client unable to join full room

### Patch Changes

- 6b0db5a: Avoid filtering out non-human-role clients in remoteclients state
- Updated dependencies [b5adf9d]
- Updated dependencies [ada15ac]
    - @whereby.com/media@1.11.0

## 0.23.1

### Patch Changes

- Updated dependencies [c936c88]
- Updated dependencies [3662377]
    - @whereby.com/media@1.10.1

## 0.23.0

### Minor Changes

- d7bad4d: Do not try to connect the room if there's a room connection error.

## 0.22.2

### Patch Changes

- Updated dependencies [0b11d0d]
- Updated dependencies [1656f43]
    - @whereby.com/media@1.10.0

## 0.22.1

### Patch Changes

- Updated dependencies [7a765e3]
    - @whereby.com/media@1.9.0

## 0.22.0

### Minor Changes

- fb0db35: Add isDialIn property to room participants

### Patch Changes

- Updated dependencies [e299f5d]
- Updated dependencies [fb0db35]
    - @whereby.com/media@1.8.0

## 0.21.0

### Minor Changes

- 2eb29a9: Add live transcription events

### Patch Changes

- Updated dependencies [2eb29a9]
    - @whereby.com/media@1.7.0

## 0.20.0

### Minor Changes

- 396251e: Add isDialIn property to the app config

## 0.19.5

### Patch Changes

- Updated dependencies [c2459a8]
    - @whereby.com/media@1.6.5

## 0.19.4

### Patch Changes

- Updated dependencies [cc38ede]
    - @whereby.com/media@1.6.4

## 0.19.3

### Patch Changes

- Updated dependencies [a211453]
    - @whereby.com/media@1.6.3

## 0.19.2

### Patch Changes

- Updated dependencies [582dc14]
- Updated dependencies [319881b]
    - @whereby.com/media@1.6.2

## 0.19.1

### Patch Changes

- Updated dependencies [18ec086]
- Updated dependencies [7320e54]
    - @whereby.com/media@1.6.1

## 0.19.0

### Minor Changes

- e06697c: Remove local media bypass logic for nodejs clients

## 0.18.0

### Minor Changes

- 4b02a01: Exclude non person roles in participant selection

## 0.17.0

### Minor Changes

- 1fcfa6b: Auto spotlight local screenshare

## 0.16.3

### Patch Changes

- Updated dependencies [80836f3]
    - @whereby.com/media@1.6.0

## 0.16.2

### Patch Changes

- Updated dependencies [74f0c4c]
- Updated dependencies [b9013ce]
    - @whereby.com/media@1.5.1

## 0.16.1

### Patch Changes

- Updated dependencies [8f146fb]
    - @whereby.com/media@1.5.0

## 0.16.0

### Minor Changes

- a442c75: Add spotlight functionality
- 4e48abd: Add video grid component
- 9171216: Improve grid component
- 869695f: Add ability to change speaker device
- af71f4e: Add a notifications system to core and expose notifications in the useRoomConnection hook

### Patch Changes

- Updated dependencies [a442c75]
    - @whereby.com/media@1.4.2

## 0.15.2

### Patch Changes

- 50ce696: Handle case when invalid characters are provided in display name
- Updated dependencies [50ce696]
    - @whereby.com/media@1.4.1

## 0.15.1

### Patch Changes

- 5cf454d: Delay resetting the store state until the next joinRoom() API request is called

## 0.15.0

### Minor Changes

- ef26bd0: Export Signal events from core package

## 0.14.0

### Minor Changes

- 324b52b: Add actions to join and leave Whereby rooms on-demand
- b857c2b: Add stayBehind parameter to endMeeting host room action

## 0.13.1

### Patch Changes

- Updated dependencies [998eebb]
    - @whereby.com/media@1.4.0

## 0.13.0

### Minor Changes

- 35dbed6: enable toggling low data mode
- 7fcc0d9: Allow room hosts to kick clients and end the meeting

### Patch Changes

- b31e2f2: refactor doUpdateDeviceList

## 0.12.1

### Patch Changes

- 7eb3cac: Drop sending of selfId in join_room signal request
- Updated dependencies [7eb3cac]
    - @whereby.com/media@1.3.9

## 0.12.0

### Minor Changes

- 0eba48d: Fix signal reconnect flow

## 0.11.1

### Patch Changes

- e0f67e8: Use MediaStream.getTracks() to tell if a screenshare has audio enabled or not. `.getAudioTracks()` is not implemented in some WebRTC implementations.
- 8f6987d: Use `pres-` prefixed clientId as screenshare id for remote participants and "local-screenshare" for local screenshares as a fallback, if the MediaStream has no `id`.

## 0.11.0

### Minor Changes

- 8a75b16: Add action to mute participants

### Patch Changes

- Updated dependencies [8a75b16]
    - @whereby.com/media@1.3.5

## 0.10.0

### Minor Changes

- d75644f: Add roomKey-based authorization and allow room hosts to lock/unlock rooms

### Patch Changes

- Updated dependencies [d75644f]
    - @whereby.com/media@1.3.3

## 0.9.2

### Patch Changes

- b91990a: Reorder export fields, default should be last
- Updated dependencies [b91990a]
    - @whereby.com/media@1.3.2

## 0.9.1

### Patch Changes

- 5412e6f: Bump media
- Updated dependencies [5412e6f]
    - @whereby.com/media@1.3.1

## 0.9.0

### Minor Changes

- 6fc07f5: Expose `RemoteParticipant.externalId`
- 300f6ac: Rename `sdkVersion` param in `doAppConfigure` to `userAgent`, make it optional with a fallback to core module version and stop exporting the `sdkVersion`

### Patch Changes

- Updated dependencies [c6ff015]
    - @whereby.com/media@1.3.0

## 0.8.0

### Minor Changes

- f22e7a1: Replace jslib-media library with the new @whereby.com/media

### Patch Changes

- Updated dependencies [3c84618]
    - @whereby.com/media@1.2.0

## 0.7.0

### Minor Changes

- 689b05a: Update roomConnection and signalConnection status on signal disconnect
  events

## 0.6.0

### Minor Changes

- 41a9cc2: core: Return client claim when joining a room

## 0.5.0

### Minor Changes

- 0de5018: Handle errors while joining a room

## 0.4.0

### Minor Changes

- 3638f73: Use module type for the core package and update jslib-media
- 7eae1d9: Add flag for Node SDK usage

    disables local media and explicitly sets the mediasoup device handler to one
    that supports node

## 0.3.0

### Minor Changes

- 1084a44: Listen for client_kicked events and update room ConnectionStatus accordingly

## 0.2.0

### Minor Changes

- d983b09: Publish core package

### Patch Changes

- a6972da: Update jslib-media to get rid of private devDependencies. Fixes issue preventing
  customers installing our packages when devDependencies are included.
