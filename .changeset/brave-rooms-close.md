---
"@whereby.com/core": minor
---

The room connection state says why you were removed from the room. `kickReason` is a `KickReason`: `"end-meeting"`
when the host ended the meeting for everyone and `"kick"` when the host removed you, taken from the server's
`client_kicked`. It's null until you're kicked, and cleared when you join again. `selectRoomConnectionKickReason`
reads it from the store.
