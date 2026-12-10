---
"@whereby.com/core": minor
---

Allow host actions for every role the server allows them for, not only hosts. Owners, members and assistants can now
lock the room, remove participants, end the meeting, ask others to turn their camera, microphone or screenshare on or
off, spotlight and manage breakout groups, and owners and assistants can manage room integrations. In a room that
doesn't belong to an organization, visitors and guests let in after knocking can lock it and manage breakout groups,
as the server allows. Before, core refused these to everyone but hosts, so a logged-in owner couldn't use them.

The server still refuses what the room's plan or organization doesn't support.

`RoomState` has a new `isClaimed` field, from `room_joined`, so code that builds it by hand needs it added.
