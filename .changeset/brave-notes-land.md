---
"@whereby.com/core": minor
---

Track delivery state for chat messages you send. `sendChatMessage` adds the message to `chatMessages` straight away,
with `deliveryStatus: "pending"` and a `localId`, and returns `{ localId }`. When the server's copy arrives, the
message takes its `id`, `sig` and `timestamp` and becomes `sent`, in place, so there's no duplicate. If the server
refuses it, or doesn't answer within 10 seconds, it becomes `failed`, with the reason in `deliveryError` (the server's
error code, such as `too_long_text`, or `timeout`). `retryChatMessage(localId)` sends a failed message again.

Sending while the room isn't connected now adds the message as `failed` with `deliveryError: "not_connected"` instead
of only logging a warning, and so does retrying. Nothing is sent again on reconnect: a message still pending when the
connection drops fails with `timeout`, and can be retried once the room is connected.

Errors the server sends on `chat_message`, other than file sharing errors, no longer show up in `chatMessages` as
empty messages.
