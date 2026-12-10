---
"@whereby.com/browser-sdk": minor
---

`useRoomConnection` state has `kickReason`: why you were removed from the room, `"end-meeting"` when the host ended
the meeting for everyone or `"kick"` when the host removed you. It's null until you're kicked. The `KickReason` type
lists every reason the server sends.
