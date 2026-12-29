# What the app does

This is the checklist for the rebuild. It lists what the old app did, taken from
its code and from running it, and what the new app does with each behavior:
keep it, change it, or remove it. The last section lists what is new.

The old code is on the `master` branch. Screenshots of it are in
[legacy/](legacy/) .

## Words

- **Host:** the person who runs a game. The old app said "assistant".
- **Scoreboard:** the screen the audience watches, usually a TV.
- **Admin:** whoever knows the server's `ADMIN_PASSWORD` .

## Getting in

| Old behavior                                                                       | New    | What the new app does                                                                                      |
| ---------------------------------------------------------------------------------- | ------ | ---------------------------------------------------------------------------------------------------------- |
| `/` opens the host's home page                                                     | Change | The home page has "Enter a game code" for the audience and "Host a game"                                   |
| Anyone can create a game, with a name and an optional password                     | Change | With `ADMIN_PASSWORD` set, only the admin creates games. Without it, anyone does and must set a password   |
| A game is identified by a long random id in the link                               | Change | A short code, for example `KXQP`                                                                           |
| The browser that created a game holds a token, and only that browser is the host   | Change | The game's code and password, or the admin password, open the host screen on any device                    |
| The game's password is stored and never asked for                                  | Change | It is asked for, and it works                                                                              |
| "Recent games" lists this browser's games that have not ended. Resume does nothing | Change | The admin has a list of all games, newest first, with date, player count and state. Selecting one opens it |

## A game's life

| Old behavior                                                                                                                       | New    | What the new app does                                      |
| ---------------------------------------------------------------------------------------------------------------------------------- | ------ | ---------------------------------------------------------- |
| "End game" marks the game ended and picks a winner. The game then disappears from every list, and the host screen will not open it | Change | An ended game stays in the list and can be opened and read |
| An ended game cannot be reopened                                                                                                   | Change | "Reopen" makes it live again                               |
| An ended game still accepts changes from anyone who sends them                                                                     | Change | It refuses changes until reopened                          |
| A game cannot be deleted                                                                                                           | Change | "Delete" is a separate action with a confirmation          |
| A tie is won by the name that comes first in the alphabet                                                                          | Change | Tied players share the win                                 |
| Games are kept forever                                                                                                             | Keep   | They are, unless `GAME_TTL_HOURS` is set                   |

## Players

| Old behavior                                                                | New    | What the new app does                                                                             |
| --------------------------------------------------------------------------- | ------ | ------------------------------------------------------------------------------------------------- |
| Add a player with a name and an optional picture                            | Keep   |                                                                                                   |
| A picture is turned upright, resized and stored as a JPEG                   | Keep   | It also loses its location data                                                                   |
| A player without a picture gets a placeholder                               | Keep   |                                                                                                   |
| The remove button appears only when a mouse is over the card                | Change | It is always visible                                                                              |
| Removing a player removes their scores, with the browser's own confirmation | Keep   | The confirmation is the app's own and says that the scores go too                                 |
| A removed player stays on other screens until they reload                   | Change | The player disappears everywhere at once                                                          |
| A player cannot be edited                                                   | Change | The name and the picture can be changed                                                           |
| At most 12 players                                                          | Remove | There is no limit. The scoreboard is designed for up to 12 in one row, and more may not look good |

## Tasks and scores

| Old behavior                                                          | New    | What the new app does                                    |
| --------------------------------------------------------------------- | ------ | -------------------------------------------------------- |
| A task is created at the moment its scores are submitted              | Change | Tasks can also be planned before the game. See "New"     |
| A task needs a name before it can be submitted                        | Change | The name is optional. An unnamed task is called "Task 7" |
| A task can have notes                                                 | Remove | No task ever had one                                     |
| Each player gets a score, with minus and plus buttons                 | Keep   |                                                          |
| Each player can get bonus points on a task, kept apart from the score | Keep   | The database has 8 of them                               |
| A score can be any whole number, also negative or above 5             | Keep   | The server refuses anything that is not a whole number   |
| "Reset" clears the form                                               | Keep   | The button is "Clear the form"                           |
| The history lists submitted tasks                                     | Keep   | Each task also shows every player's score                |
| "Undo last" does nothing                                              | Remove | Every task has "Edit scores" and "Delete task"           |
| At most 30 tasks                                                      | Remove | There is no limit                                        |

## The host's other controls

| Old behavior                                     | New    | What the new app does                                       |
| ------------------------------------------------ | ------ | ----------------------------------------------------------- |
| "Preview scoreboard" opens an empty popup        | Remove | The game header has the scoreboard's link, code and QR code |
| A settings tab with a QR code and a link to copy | Change | They move to the game header                                |
| A light and dark setting that changes nothing    | Remove |                                                             |
| An "enable sounds" checkbox that changes nothing | Change | See "Sounds"                                                |
| Export as JSON or CSV                            | Remove |                                                             |
| Short messages confirm each action               | Keep   | Screen readers announce them                                |
| Popups close only with a small "×"               | Change | Escape, a tap outside, or a large button closes them        |

## The scoreboard

| Old behavior                                                                           | New    | What the new app does                                                          |
| -------------------------------------------------------------------------------------- | ------ | ------------------------------------------------------------------------------ |
| The typewriter background, a gold frame around each picture, a wax seal with the total | Keep   | With the files of `material/theme` . Without them the board is plain           |
| Players stand in one row, lowest total on the left, highest on the right               | Keep   |                                                                                |
| Players are shown by picture and total, with no name                                   | Keep   | A player without a picture is shown by name                                    |
| The leader's frame is larger                                                           | Keep   |                                                                                |
| A new total counts up, and players slide to their new places                           | Keep   |                                                                                |
| A new player appears without a reload                                                  | Keep   |                                                                                |
| Buttons in the corner: sound, full screen, QR code                                     | Keep   |                                                                                |
| The QR popup shows the link, with a copy button                                        | Keep   |                                                                                |
| Full screen does nothing on an iPad                                                    | Change | It works, or the app can be added to the home screen                           |
| When the game ends, an overlay shows the winner's picture, name and total              | Change | It also shows every other player, smaller, with their totals. It can be closed |
| "View game details" opens under the winner overlay, so it cannot be read               | Change | It opens above it                                                              |
| The details list each task with its scores, and offer export                           | Change | The same without export                                                        |
| Opening the scoreboard of an ended game shows the winner                               | Keep   |                                                                                |
| After the server restarts, the screen stops updating until a reload                    | Change | It reconnects and catches up by itself                                         |
| A wrong link shows an error                                                            | Keep   |                                                                                |

## Sounds

| Old behavior                                                                                           | New    | What the new app does                                                    |
| ------------------------------------------------------------------------------------------------------ | ------ | ------------------------------------------------------------------------ |
| Sound is off until someone presses the button on the scoreboard, and each browser remembers the choice | Change | Sound is on. A browser needs one tap anywhere on the board to let it out |
| A fixed sound plays when a score arrives, and the theme when the game ends                             | Change | A game names a file or "No sound" for saved scores and for the end       |
| A sound plays when a player is added                                                                   | Remove | The soundboard can play one                                              |
| The host cannot play a sound                                                                           | Change | See "New"                                                                |

## The server

| Old behavior                                        | New    | What the new app does                                      |
| --------------------------------------------------- | ------ | ---------------------------------------------------------- |
| `/health` answers when the server is up             | Keep   | The container's healthcheck uses it and works              |
| Every address is limited to 100 requests a minute   | Change | Sign-in attempts and game creation are limited             |
| A security header that blocks the app's own buttons | Change | A stricter header that the tests prove the app works under |
| The database is created at first start              | Keep   | Later versions upgrade it in place, after copying the file |

## New

| Behavior                                                                                    | Phase |
| ------------------------------------------------------------------------------------------- | ----- |
| Game codes, game passwords and the admin password                                           | 2     |
| The admin's list of all games                                                               | 2     |
| Reopen and delete a game                                                                    | 2     |
| Games that expire, for a demo server                                                        | 2     |
| A setting that turns picture uploads off, for a demo server                                 | 2     |
| Host screens that work with a keyboard and a screen reader                                  | 3     |
| Edit a player                                                                               | 3     |
| Edit the scores of a submitted task, and delete a task                                      | 3     |
| Planned tasks: enter the list before the game, then pick the next one and enter only scores | 3     |
| Start a new game with the players of an earlier one                                         | 3     |
| Show and hide the scores on the scoreboard                                                  | 4     |
| The winner screen shows everyone                                                            | 4     |
| A soundboard: the host taps a sound and the scoreboard plays it, with stop and volume       | 5     |
| A large stopwatch on the scoreboard, run by the host                                        | 5     |
| Full screen on the iPad                                                                     | 5     |
| A countdown on the stopwatch, with a sound at zero                                          | 5     |
| A plain scoreboard, and a server without sounds, when the `material` folder is missing      | 6     |

## Promised by the old README and never built

None of these is planned: hourly backups, keeping backups for 30 days, confetti,
a changelog.
