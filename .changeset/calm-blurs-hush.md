---
"@whereby.com/core": minor
---

Add camera effects and noise reduction to the LocalMedia client: `switchCameraEffect`, `switchCameraEffectCustom`, `clearCameraEffect`, `enableAudioDenoiser` and `disableAudioDenoiser`, with `cameraEffectId`, `isSwitchingCameraEffect`, `cameraEffectError`, `isAudioDenoiserEnabled`, `isSwitchingAudioDenoiser` and `audioDenoiserError` in its state. The methods now reject when the effect or noise reduction fails, or the browser can't run it, on RoomConnection too, where they are deprecated. Camera effects run on Safari with WebGL2, and `getUsableCameraEffectPresets` lists them there.
