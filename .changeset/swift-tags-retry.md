---
"@whereby.com/browser-sdk": minor
---

`useRoomConnection` exposes chat delivery state: `sendChatMessage` returns `{ localId }`, each message you send has
`localId`, `deliveryStatus` (`pending`, `sent` or `failed`) and `deliveryError`, and the new
`retryChatMessage(localId)` action sends a failed message again. `ChatMessageDeliveryStatus` and
`SendChatMessageResult` are exported.
