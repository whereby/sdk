---
"@whereby.com/core": minor
---

Add `cameraPermission` and `microphonePermission` to the local media state, known before media starts: `"granted"`,
`"denied"` or `"prompt"` (not known to be allowed or refused), and `null` until the browser has answered. They follow
the browser's permission changes and what each getUserMedia request learns, also during a call. The device list is
read again when a device is allowed, also before media starts, so a browser that lists devices before getUserMedia
(Chrome) has them when the site was allowed on an earlier visit. Add `subscribeCameraPermission`, `subscribeMicrophonePermission` and the
`local-media:camera-permission-changed` and `local-media:microphone-permission-changed` events to `LocalMediaClient`.
