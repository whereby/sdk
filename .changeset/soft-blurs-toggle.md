---
"@whereby.com/browser-sdk": minor
---

Add `switchCameraEffect`, `switchCameraEffectCustom`, `clearCameraEffect`, `enableAudioDenoiser` and `disableAudioDenoiser` to the actions of `useLocalMedia`, and whether each is on, switching or failed to its state. The same actions on `useRoomConnection` are deprecated, and they now reject when they fail.
