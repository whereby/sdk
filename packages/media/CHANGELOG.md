# @whereby.com/media

## 11.8.2

### Patch Changes

- 7cb4e30: Add `"owner"` and `"member"` to `RoleName`. The signal server already sends them for logged-in owners and members of
  a room.

## 11.8.1

### Patch Changes

- 176e6d4: `ClientKickedEvent` has the optional `reasonId` the server sends with `client_kicked`, typed as the new `KickReason`.

## 11.8.0

### Minor Changes

- 62df102: Add `mentions` to the `ChatMessage` signal type, a list of mentioned participants (`ChatMessageMention`, with `clientId` and `displayName`)

## 11.7.0

### Minor Changes

- cab3549: Add getTrackDeviceIds to read the device ids of the local tracks

## 11.6.2

### Patch Changes

- eb6fdf5: Don't count producer and consumer failures caused by a closed transport in SFU

## 11.6.1

### Patch Changes

- 5bb366e: Don't create screen share producers from an ended track in SFU

## 11.6.0

### Minor Changes

- a1f85a9: Let the SFU rtc manager take its connection manager as an option
- a1f85a9: Emit sfu_join_finished when a join to the SFU finishes

## 11.5.8

### Patch Changes

- 977a748: Create the webcam producer the same way as the mic in SFU

## 11.5.7

### Patch Changes

- 537a889: Report error name and message in rtcstats when SFU join, producers or consumers fail

## 11.5.6

### Patch Changes

- 855e36b: media: Resends audioEnabled, videoEnabled on rtcstats reconnect

## 11.5.5

### Patch Changes

- f213029: Don't create the mic producer from an ended track in SFU

## 11.5.4

### Patch Changes

- 4cebeb6: Create the webcam producer also for a camera track handed over while the camera is off in SFU

## 11.5.3

### Patch Changes

- 2e1e325: Stop watching local camera and microphone tracks for ended in P2P and SFU

## 11.5.2

### Patch Changes

- 30905d4: Send a newly picked mic in SFU when no mic is being sent

## 11.5.1

### Patch Changes

- a71a4f1: Report offer glare and failed negotiation steps in P2P

## 11.5.0

### Minor Changes

- 9c755ea: Add the `swap_spotlight_order` signal request and the `spotlight_order_swapped` signal event to the signal types

## 11.4.3

### Patch Changes

- 876a803: Add `stopOrResumeAudio` to the `RtcManager` interface

## 11.4.2

### Patch Changes

- 45f872c: Remove the `stopresumevideo` event on the camera stream, camera toggles go through `stopOrResumeVideo` and `replaceTrack`
- 60c43f3: Keep JSDoc comments in the published types

## 11.4.1

### Patch Changes

- 7a5bee1: Allow replaceTrack without an old track in the RtcManager type

## 11.4.0

### Minor Changes

- 7d32d60: Add `rtcStats.setRoomUrl()` to connect to rtcstats with the room's path and origin instead of the page's

### Patch Changes

- 295015f: Stop reconnecting to rtcstats when the server rejects the connection with 1008, and warn with its reason. Keep at most one pending rtcstats reconnect, instead of one for every event traced while disconnected.

## 11.3.5

### Patch Changes

- df99011: Update socket.io-client to 4.8.4 and ip-address to 10.7.6 for security fixes

## 11.3.4

### Patch Changes

- 91e636f: Set the `repository` field in package.json so npm can link each release to its source and build provenance

## 11.3.3

### Patch Changes

- 4178701: media: Fixes rtcstats events initial ordering/duplicates

## 11.3.2

### Patch Changes

- bee395d: Make `hasGetDisplayMedia` safe to call where `navigator` or `navigator.mediaDevices` is missing, such as Node.js

## 11.3.1

### Patch Changes

- 60400ba: Expose media quality change in RTC connection payload events

## 11.3.0

### Minor Changes

- 4d4690e: media: Changes framerate to 30fps

## 11.2.5

### Patch Changes

- 1d2f438: media: Report the webcam's highest preferred layer transitions as flat counts, and measure the layer switch latency for
  webcams only.
  The transitions are reported as a number per transition (e.g. numCamHighestPreferredSpatialLayerChanges1To2) instead of
  the highestPreferredLayerChangeCounts object, and numHighestPreferredLayerChanges is renamed to
  numCamHighestPreferredSpatialLayerChanges. numPreferredSpatialLayerChanges and preferredSpatialLayerChangeCounts are
  removed. The switch latency is only measured for webcams, as avgCamPreferredSpatialLayerSwitchLatencyMs.
  Add numCamPreferredSpatialLayerSwitchTimeouts, the webcam preferred layer switches that didn't land within 10 s.

## 11.2.4

### Patch Changes

- f22a8f0: Hold back signaling messages in P2P until the room is joined

## 11.2.3

### Patch Changes

- 85853fd: Stop the bandwidth test from reporting results after it has closed

## 11.2.2

### Patch Changes

- f1c8481: Handle a failed ICE server update on SFU transports

## 11.2.1

### Patch Changes

- 6c3e121: Keep audio-only mode enabled across SFU reconnects
- 77ead1a: Expose setAudioOnly on the RtcManager interface

## 11.2.0

### Minor Changes

- e1eba70: Add room integrations, for sharing a YouTube video or a Miro board with everyone in the room.
    - `@whereby.com/core`: `roomIntegrations` state (enabled and running integrations, `error`) and the `startRoomIntegration`, `stopRoomIntegration` and `updateRoomIntegrationProps` actions. Errors carry a `code` as well as a `message`. `roomIntegrationContent.youtube()` and `roomIntegrationContent.miro()` build the content to start without a picker, for example from the Node SDK.
    - `@whereby.com/browser-sdk`: `useRoomIntegrationView` and `useRoomIntegrationPicker`, headless hooks that return `iframeProps` for an iframe you render, and `subscribeToRoomIntegrationPicker` for use outside React. `VideoGrid` shows a running integration on the stage, in a frame it renders for you. Pass `renderIntegration` to render it yourself, or `enableIntegrations={false}` to keep integrations out of the grid. `useGrid` is now exported, and returns integration cells when called with `includeIntegrations: true`.
    - `@whereby.com/media`: room integration signal event and request types.

## 11.1.3

### Patch Changes

- ce03fc0: media: Handle changedHighestPreferredLayer message.
  Add analytics on layer switches and the webcam upload's congestion (camOutboundRttInflationMs,
  camOutboundCongestedFraction), and stop the stats monitor leaving polling loops behind when it's stopped.
  With sfuHighestPreferredLayerTrackingOn, the webcam starts capped at spatial layer 1 until the SFU reports.
  The cam analytics are collected whether or not the flag is on, and the stats monitor keeps polling after an
  unexpected collection failure.
  Keep the requested stream resolutions across SFU reconnects and a remote camera being turned off and on, so the
  received videos get their preferred layers again without a layout change

## 11.1.2

### Patch Changes

- d341894: Feature detect window.addEventListener before usage to continue supporting non-browser environments

## 11.1.1

### Patch Changes

- d859106: Add screenshare enable requested typescript definitions

## 11.1.0

### Minor Changes

- fee01ea: Add bandwidth test token retrieval and send as bandwidth test claim to media servers when starting bandwidth tests

## 11.0.0

### Major Changes

- c06798e: Remove sendAudioMutedStats and sendVideoMutedStats, which sent the audio_muted and video_muted rtcstats events

## 10.0.1

### Patch Changes

- aa84f44: Remove the unused camera and microphone not-working detection in P2P

## 10.0.0

### Major Changes

- 084798b: Leave stopping and re-acquiring the camera track on video toggle to the consuming app.
  Update the stopOrResumeVideo and stopOrResumeAudio parameters, and drop the stopped video
  track from getDeviceData

### Patch Changes

- 670bf27: Send rtcManager.disconnect with clientClaim on clientLeft event

## 9.7.4

### Patch Changes

- a3768da: Stop retrying with looser constraints after a denied permission during initial acquisition

## 9.7.3

### Patch Changes

- 6800831: Skip the getStream fallback attempt that would leave no kinds to request

## 9.7.2

### Patch Changes

- 0cb6e55: Keep an already acquired stream instead of running a final retry in getStream

## 9.7.1

### Patch Changes

- 01072bf: Stop attaching details to errors from getStream

## 9.7.0

### Minor Changes

- ac8571e: Add getInitialStream for initial media acquisition

## 9.6.1

### Patch Changes

- 34f86b3: Add internal telemetry for SFU media recovery after network changes

## 9.6.0

### Minor Changes

- 489953e: Add support for breakout configuration

## 9.5.0

### Minor Changes

- c1191e0: Add waiting room message support for on-hold and reject knocks. Hosts can now
  put a waiting participant on hold or reject them with an optional message via
  `holdWaitingParticipant(participantId, message?)` and
  `rejectWaitingParticipant(participantId, message?)`. Knockers receive the
  message and, when put on hold, a new `knock_on_hold` connection status, both
  exposed through the `knockResponse` field on the room connection state.

## 9.4.0

### Minor Changes

- d0c633b: media: tweaked quality metric

## 9.3.1

### Patch Changes

- 89cfd0c: Fix crash in non-browser environments

## 9.3.0

### Minor Changes

- aab898a: media: Adds media quality tracking

## 9.2.7

### Patch Changes

- 32e6693: Remove P2P addTrack investigation metrics

## 9.2.6

### Patch Changes

- 41b7d6e: Fix live_captions\* event type definitions

## 9.2.5

### Patch Changes

- 2da8deb: Add file sharing types

## 9.2.4

### Patch Changes

- f453a6b: media: Tracks webrtc api health

## 9.2.3

### Patch Changes

- 35d6da0: Restore filtering of preferred deviceIds against the devices list in getConstraints

## 9.2.2

### Patch Changes

- b0007d0: Emit rtcstats events for SFU connection lifecycle

## 9.2.1

### Patch Changes

- 2a6f2e5: Forward preferred deviceId to gUM even when the device list is sparse

## 9.2.0

### Minor Changes

- b86c66d: Add replies capability when sending in-room chat messages

### Patch Changes

- b86c66d: Add parentId to ChatMessage type definition
- c6ca91d: Add remove_chat_message and chat_message_removed signal event types

## 9.1.1

### Patch Changes

- 1893566: Fix stopOrResumeVideo race

## 9.1.0

### Minor Changes

- 9672c3d: Expose getUserMedia attempts on getStream result and error

## 9.0.0

### Major Changes

- f5029ed: Drop support for Node < 24. The minimum supported Node.js version is now 24.

## 8.3.5

### Patch Changes

- e0a0059: Buffer remote ICE candidates during a new local offer in P2P

## 8.3.4

### Patch Changes

- de1fef4: Ignore stale SDP answer after PC recreation

## 8.3.3

### Patch Changes

- 8b85220: Catch errors for early ice candidates in P2P

## 8.3.2

### Patch Changes

- 4f97295: Fix ip-address CVE-2026-42338

## 8.3.1

### Patch Changes

- a1dc8b5: Return map-like object when getStats fails during stats collection

## 8.3.0

### Minor Changes

- 065d97c: media: Fixes stats collection issues on firefox

## 8.2.8

### Patch Changes

- 4c78d73: Add SFU typing related to send/recv transports

## 8.2.7

### Patch Changes

- 44135ea: Replace rtcstats with published version

## 8.2.6

### Patch Changes

- 06c721c: Use mediasoup-client 3.19.0

## 8.2.5

### Patch Changes

- b5be48d: Add SFU analytics for closing micProducer

## 8.2.4

### Patch Changes

- 7ba83ae: Fix setLocalDescription error during P2P reconnect

## 8.2.3

### Patch Changes

- c1d8afa: Update P2P addTrack analytics

## 8.2.2

### Patch Changes

- 629c999: Only add stopped video track if there are no video tracks in camera stream

## 8.2.1

### Patch Changes

- 2bfa3f0: Use mediasoup-client fork 3.18.7

## 8.2.0

### Minor Changes

- fe31b39: Allow for setting remote client media prefs on RtcManager to avoid sending video to clients that don't need to receive it

## 8.1.0

### Minor Changes

- 8a9e318: Extend ICE connection metrics

## 8.0.11

### Patch Changes

- 8c7a3c9: Add Vega analytics for produce and consume failures

## 8.0.10

### Patch Changes

- f7dacba: Use mediasoup-client fork to handle Firefox m-section recycle

## 8.0.9

### Patch Changes

- b7d9de3: Fix this binding in CPU pressure detector logger

## 8.0.8

### Patch Changes

- db7e0df: Fix errors when observing CPU pressure

## 8.0.7

### Patch Changes

- 0dbcd5f: Add VegaConnection analytics

## 8.0.6

### Patch Changes

- 9628440: Remove periodic packetloss issue detector
- ffa3d5e: Remove P2P investigation analytics
- 30c9f23: Remove change bandwidth guard for empty SDP type

## 8.0.5

### Patch Changes

- ea491fa: Avoid replacing SFU track with a track that has ended

## 8.0.4

### Patch Changes

- c3a4011: Add analytics for replacing webcam track without producer and enabled track in SFU meetings

## 8.0.3

### Patch Changes

- 4c3daf0: Handle SFU websocket response arriving after timeout

## 8.0.2

### Patch Changes

- 7fbae0b: Add typing to MediaDevices code
- 770f08e: Report an error if VegaConnection ws broke during bandwidthtest

## 8.0.1

### Patch Changes

- 41dd1dd: Refactor create P2P session

## 8.0.0

### Major Changes

- 4b56a6a: Use getConstraints internally in stopOrResumeVideo

## 7.0.1

### Patch Changes

- b453ab7: Handle firefox not supporting webrtc as MediaDecodingType
- b79a47a: Align SFU and P2P stop camera timeout behaviour

## 7.0.0

### Major Changes

- 8407371: Revert: Update device and constraints handling

## 6.0.0

### Major Changes

- 92033fc: Update device and constraints handling

## 5.0.2

### Patch Changes

- c2365e3: Add additional signal join room event error types

## 5.0.1

### Patch Changes

- d87f352: Add live transcription typescript definitions

## 5.0.0

### Major Changes

- b54ca9a: Stop using add/remove stream functions in P2P

## 4.0.0

### Major Changes

- afd5f27: Use new APIs for adding and removing streams

## 3.1.1

### Patch Changes

- 2c10eb8: Fix type of getDisplayMedia constraints

## 3.1.0

### Minor Changes

- 1596cbe: Ignore invalid initial offer in P2P if signal protocol supports it

## 3.0.0

### Major Changes

- 4e41698: Remove screenshare audio function from RTC managers

## 2.9.2

### Patch Changes

- d1793e1: Remove Firefox getDisplayMedia shim
- f0b9026: Remove unused SDP-modifying functions
- e09ac63: Stop filtering out mid extension for Safari when being answerer in P2P

## 2.9.1

### Patch Changes

- a549b28: Only use MSID semantics fix for Firefox version < 68
- 8f85f09: Re-enable local network issue detection in P2P

## 2.9.0

### Minor Changes

- bfa4873: Pin webrtc-adapter to 9.0.4

## 2.8.9

### Patch Changes

- cdf52c8: Add typing for webrtc provider

## 2.8.8

### Patch Changes

- 27cea25: Fix errors in track handling

## 2.8.7

### Patch Changes

- 046a040: Remove unused P2P PeerConnection constraints

## 2.8.6

### Patch Changes

- 16e9618: Readd sdpU property in P2P offer/answer exchange

## 2.8.5

### Patch Changes

- 008c27f: Deprecate Unified plan - Plan B transformation

## 2.8.4

### Patch Changes

- 8475b93: Remove unused code and add typing for RTC managers

## 2.8.3

### Patch Changes

- 0e44dbb: Clean up stream handling

## 2.8.2

### Patch Changes

- 6688afd: Handle ontrack firing without stream

## 2.8.1

### Patch Changes

- e79e430: Add 'serverSideDisconnectDurationLimitOn' experiment to move ServerSocket keep-alive mechanism to rely on pings being received from the server-side

## 2.8.0

### Minor Changes

- f2b6c9f: Add `isAudioRecorder` client property

## 2.7.4

### Patch Changes

- 6218c82: Use sdp if available for incoming offer/answer

## 2.7.3

### Patch Changes

- 45b940c: Prepare for deprecation of unified plan - plan b transformation

## 2.7.2

### Patch Changes

- 8311ad3: Assume replaceTrack support

## 2.7.1

### Patch Changes

- 67fca41: Disregard disconnectDurationLimitOn timestamps when they exceed the duration limit

## 2.7.0

### Minor Changes

- 6b25d18: Ensure all handles are closed when leaving a room

## 2.6.10

### Patch Changes

- aa8925c: Fix P2P replaceTrack function

## 2.6.9

### Patch Changes

- 9cc0be3: Restore onnegotiationneeded handler after forced renegotiation
- eb00d2b: media: Handles websocket close while running Bandwidth tester

## 2.6.8

### Patch Changes

- 345168f: Encapsulate more analytics in rtcmanagers

## 2.6.7

### Patch Changes

- ec4d584: Encapsulate ice candidate analytics in rtcmanager

## 2.6.6

### Patch Changes

- 74333fd: Add error information to non-error getUserMedia promise rejections

## 2.6.5

### Patch Changes

- 5059e3b: Align investigation analytics for roommodes
- d18d170: Remove deprecated functions

## 2.6.4

### Patch Changes

- ae27326: Add analytics for P2P replace track failure

## 2.6.3

### Patch Changes

- b804fd2: Handle SFU ICE restarts during ws reconnect
- 7c27cdb: Add missing import

## 2.6.2

### Patch Changes

- 8da9afa: Don't update ICE servers for Firefox in SFU calls

## 2.6.1

### Patch Changes

- 4b95fd0: Add cancel knock protocol request

## 2.6.0

### Minor Changes

- 9bacea2: media: Producer CPU overuse watch default

## 2.5.5

### Patch Changes

- a5f001d: Add disconnectDurationLimitOn feature

## 2.5.4

### Patch Changes

- cd89873: media: Fixes rtcstats disconnecting and never reconnecting

## 2.5.3

### Patch Changes

- f95668e: Add feature to await valid room connection

## 2.5.2

### Patch Changes

- 96ff5f3: Handle null error on GUM calls

## 2.5.1

### Patch Changes

- 71ea8ae: media: Defaults to chrome handler when browser unknown

## 2.5.0

### Minor Changes

- 8418cbc: media: Increase to 3 simultaneous screenshares not using simulcast

## 2.4.0

### Minor Changes

- 1903612: media: Adds feature for detecting and acting on simulcast resolution change

## 2.3.0

### Minor Changes

- 94e6296: media: Adds metric for outgoing layer 0 height

## 2.2.0

### Minor Changes

- e3a06ca: Release assistant SDK

### Patch Changes

- e200b78: Add assistant-related errors to RoomJoinedErrors type definition

## 2.1.5

### Patch Changes

- d52b52f: Fix browser adapter access in nodejs

## 2.1.4

### Patch Changes

- ce401f7: Upgrade mediasoup-client to 3.15.7

## 2.1.3

### Patch Changes

- b347996: Re-add check to prevent issues and metrics being collected for disabled tracks

## 2.1.2

### Patch Changes

- f549671: Fix BandwidthTester when using VP9

## 2.1.1

### Patch Changes

- 612f65b: Remove unused dependency
- 63ac735: update mediasoup-client to 3.15.6

## 2.1.0

### Minor Changes

- 007d61b: - Allow disabled tracks to being checked for issues, as active issues wont be cleared out if checks for disabled tracks are ignored
    - Add more typings to files in the webrtc/stats directory
    - Add unit tests for the PeerConnection module in the webrtc/stats directory

### Patch Changes

- 8a46a62: Send cloud recording rtcAnalytics event

## 2.0.0

### Major Changes

- 4242c01: Updates mediasoup client and switches to async device detection

## 1.33.0

### Minor Changes

- 6636f3f: Commits sfuReconnectV2On experiment

## 1.32.1

### Patch Changes

- 329090d: Fix multi-screenshare bug in SFU rooms with VP9 enabled

## 1.32.0

### Minor Changes

- d47b159: Remove p2pVp9On flag
- 3606518: Remove SVC \_KEY encoding flag

## 1.31.0

### Minor Changes

- dd6216c: Remove flag unlimitedBandwidthWhenUsingRelayP2POn

## 1.30.0

### Minor Changes

- 9f3d2e6: Add audio denoiser suspended context issue detector

## 1.29.0

### Minor Changes

- 68f8d85: clean up bandwidth limiting flags

## 1.28.0

### Minor Changes

- 2a9feee: Update preferred codec logic in Group mode rooms

## 1.27.0

### Minor Changes

- ee76ef5: Limit bandwidth for large rooms sending VP9

## 1.26.0

### Minor Changes

- c5e0177: media: Uses new sfu connection logic as default, removes old

## 1.25.1

### Patch Changes

- 2f4e231: media: aborts further host connection attempts when network is seemingly down'

## 1.25.0

### Minor Changes

- 05c7086: media: Introduces other media settings for additional screenshares

## 1.24.0

### Minor Changes

- 794fea1: Prioritise power efficiency when sorting codecs

## 1.23.3

### Patch Changes

- bd95d49: Rename preferHardwareDecodingOn flag to preferP2pHardwareDecodingOn

## 1.23.2

### Patch Changes

- e19d99a: Fix vp9On flag in modifyMediaCapabilities

## 1.23.1

### Patch Changes

- c0d4b36: Fix getMediaSettings call for vega screenshares

## 1.23.0

### Minor Changes

- e9ae7dc: Handle all cases where signalEvents.roomJoined returns error

## 1.22.0

### Minor Changes

- 3e1acc3: Add option to sort codecs by power efficiency

## 1.21.1

### Patch Changes

- 775c2f1: Split vp9On and av1On flags to separate P2P and SFU flags

## 1.21.0

### Minor Changes

- 8d9a19d: media: optionally use fallback turn servers

## 1.20.1

### Patch Changes

- 79350ae: Add endedAt parameter to LiveTranscriptionStoppedEvent typescript definition

## 1.20.0

### Minor Changes

- 595a889: Refactor getStream to allow single device

## 1.19.0

### Minor Changes

- 9bd1e91: Fix setCodecPreferences in Chrome on Mac

## 1.18.1

### Patch Changes

- 144c274: Fix cleanSdp bug that would remove payloads with subtypes where the type matched another payload
- 47f1b36: Exclude captioner in breakout groups

## 1.18.0

### Minor Changes

- 36ffa21: media: Adds vega connection manager

## 1.17.16

### Patch Changes

- 692ed26: Fix mediasoup client imports in Safari17Handler

## 1.17.15

### Patch Changes

- cdd379c: Fix Safari17 mediasoup handler

## 1.17.14

### Patch Changes

- 5476530: Add basic breakout groups support

## 1.17.13

### Patch Changes

- cc22bea: Fix Safari17 Mediasoup handler selection logic

## 1.17.12

### Patch Changes

- c4b4a83: Fix property access of undefined bug in BandwidthTester

## 1.17.11

### Patch Changes

- d46c94f: Add custom Safari17 mediasoup device hanlder

## 1.17.10

### Patch Changes

- 9304948: Handle failed SFU connection in bwtester

## 1.17.9

### Patch Changes

- 1b6e43c: Fix bandwidth tester sfu url

## 1.17.8

### Patch Changes

- 2d5bf4e: Fix quality-limitation-bw issue P2P audio-only mode

## 1.17.7

### Patch Changes

- 2d9abec: Expose removed devices in getUpdatedDevices

## 1.17.6

### Patch Changes

- 482c96d: Update dependencies

## 1.17.5

### Patch Changes

- d144d34: Improve stats collection and add tracking
- 65c020b: Only emit NO_PUBLIC_IP_GATHERED if ICE Agent not connected.

## 1.17.4

### Patch Changes

- dc6bd5c: Add typing to stats collection
- 6ca79b8: Add tracking for stats report parsing

## 1.17.3

### Patch Changes

- 89c008e: Remove getstream2 experiment

## 1.17.2

### Patch Changes

- 392e210: Add missing `breakoutGroup` property to all in-room participants

## 1.17.1

### Patch Changes

- f393639: Add low bandwidth mode

## 1.17.0

### Minor Changes

- 76616f0: media: Option for adding google and cloudflare stun servers

## 1.16.3

### Patch Changes

- eaf5096: Improve periodic packet loss detection

## 1.16.2

### Patch Changes

- b5ec7b9: Extend PacketLossAnalyser to support additional scenario

## 1.16.1

### Patch Changes

- b9aff12: Add periodic packet loss detection

## 1.16.0

### Minor Changes

- 0fa77c4: media: Workround for some sdp errors

## 1.15.0

### Minor Changes

- fedea8c: Remove TURN enforcement, change node mediasoup device handler

## 1.14.2

### Patch Changes

- ad22d11: Fix reconnect loop in sfuReconnectV2 experiment

## 1.14.1

### Patch Changes

- c149827: Add action to turn camera off for remote participants

## 1.14.0

### Minor Changes

- 03c8fdf: Refactor RTCStats WebSocket connect timing

### Patch Changes

- 73c96f5: Add connection monitor rtc events handling

## 1.13.0

### Minor Changes

- a200436: Add SfuReconnectV2 experiment

## 1.12.2

### Patch Changes

- 58b9d4a: Close RtcStats connection when App is stopped

## 1.12.1

### Patch Changes

- 0d4385b: Add property to acceptnewstream interface

## 1.12.0

### Minor Changes

- 9ce30c8: Enable enforcing turn transport protocol in P2P

## 1.11.1

### Patch Changes

- d01aa03: Revert "media: consider signal connection state on sfu reconnect (#367)"

## 1.11.0

### Minor Changes

- ada15ac: Add notification for client unable to join full room

### Patch Changes

- b5adf9d: Consider signal connection state on SFU reconnect

## 1.10.1

### Patch Changes

- c936c88: Handle headerBytes missing from rtcstatsreport
- 3662377: Handle new track when mediasourceid is missing in rtcstatsreport

## 1.10.0

### Minor Changes

- 0b11d0d: media: Adds turn metrics to stats

### Patch Changes

- 1656f43: Remove debug in p2p replacetrack function

## 1.9.0

### Minor Changes

- 7a765e3: media: Updates rtcstats

## 1.8.0

### Minor Changes

- fb0db35: Add isDialIn property to room participants

### Patch Changes

- e299f5d: Update replace webcam track logic in vega rtcmanager

## 1.7.0

### Minor Changes

- 2eb29a9: Add live transcription events

## 1.6.5

### Patch Changes

- c2459a8: Improve handling of track ended listeners

## 1.6.4

### Patch Changes

- cc38ede: Fix issue where stream resolution is not set, as the consumer is not ready at the time resolution is reported.

## 1.6.3

### Patch Changes

- a211453: Handle senders without tracks when replacing tracks

## 1.6.2

### Patch Changes

- 582dc14: Update mediasoup-client to 3.7.12
- 319881b: Handle cam track ended event

## 1.6.1

### Patch Changes

- 18ec086: Add tracking for replace track issue in P2P
- 7320e54: Adjust SFU rtc manager folder structure to allow breaking it apart and testing
  the units. Also adds test for setting spatial and temporal layers.

## 1.6.0

### Minor Changes

- 80836f3: media: Allows uncapped 1:1 meetings on SFU

## 1.5.1

### Patch Changes

- 74f0c4c: Refactor StatsMonitor to allow for unit testing
- b9013ce: Add sampleInterval to cpu observer

## 1.5.0

### Minor Changes

- 8f146fb: media: Transfers features to sfu server

## 1.4.2

### Patch Changes

- a442c75: Add spotlight functionality

## 1.4.1

### Patch Changes

- 50ce696: Handle case when invalid characters are provided in display name

## 1.4.0

### Minor Changes

- 998eebb: Adds some information to analytics reconnect

## 1.3.9

### Patch Changes

- 7eb3cac: Drop sending of selfId in join_room signal request

## 1.3.8

### Patch Changes

- 48fbe84: Revert 31090cbc

## 1.3.7

### Patch Changes

- ca66fa7: Fix broken issue detectors when audio-only mode is enabled

## 1.3.6

### Patch Changes

- d5ec7f5: Wait for send transport before restarting video producer

## 1.3.5

### Patch Changes

- 8a75b16: Add action to mute participants

## 1.3.4

### Patch Changes

- 48dce0c: media: Allow creating producers for tracks not live yet

## 1.3.3

### Patch Changes

- d75644f: Refactor role name handling from signal

## 1.3.2

### Patch Changes

- b91990a: Reorder export fields, default should be last

## 1.3.1

### Patch Changes

- 5412e6f: Build package to .js instead of .mjs

## 1.3.0

### Minor Changes

- c6ff015: Expose `SignalClient`s `externalId`

## 1.2.1

### Patch Changes

- 5b61e58: Upgrade mediasoup-client to 3.7.3

## 1.2.0

### Minor Changes

- 3c84618: Add commonjs builds of package

## 1.1.3

### Patch Changes

- 6443ce0: Use audio settings for screenshare audio producer

## 1.1.2

### Patch Changes

- 31090cb: media: Handles recovering after trying to produce an ended track

## 1.1.1

### Patch Changes

- 048b147: Add clientClaim to room joined payload

## 1.1.0

### Minor Changes

- 044a207: Set package to public

## 1.1.0

### Minor Changes

- 381c5fd: Release
