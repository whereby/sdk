---
"@whereby.com/media": minor
---

Add `rtcStats.server.endSession()`. It sends the events an rtcstats session still has buffered on a connection to that session's room, and starts the next session with a new client id and no values from the previous one. `rtcStats.setRoomUrl()` also ends the session when it is given a different room.
