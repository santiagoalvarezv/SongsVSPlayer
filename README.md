<div align="center">

# SongsVSPlayer

### Your Spotify song, written live as code.

## Play a track and its lyrics get typed word by word, in sync, inside a JavaScript file.

**No editor screenshot, no video editing. One HTML page, opened with Live Server.**

Spotify sync · word-by-word timing · emotion-aware highlights · camera, shake and particles

<img src="docs/media/en-hero.png" width="100%" alt="Black screen with JavaScript code: a verse function and an async chorus function whose strings are song lyrics; night, heart, fire, forever, CRASH and heaven glow in their own colours while the last line is being typed">

<sub>The English demo (<code>?local&demo=en</code>) at 27 seconds: verses become <code>function verse1()</code>, the chorus becomes <code>async function chorus()</code>, and the words with feeling glow in their own colour while the cursor types the line being sung.</sub>

<br>

| **0** | **1 s** | **122** | **7** | **9 + 7** |
|:---:|:---:|:---:|:---:|:---:|
| dependencies: plain HTML, CSS and JavaScript | how often it asks Spotify what is playing | trigger words (Spanish and English) that mark a word as important | highlight colours: love, fire, sad, night, sky, hook, shout | code templates for lyric lines and stanza blocks |

[The idea](#the-idea) · [How it works](#how-it-works) · [Features](#features) · [Tech stack](#tech-stack) · [Run it locally](#run-it-locally) · [Author](#author)

</div>

---

## The idea

There is a trend of videos where song lyrics appear as if someone were programming them in VS Code. They are usually edited by hand, one song at a time.

**SongsVSPlayer does it live for whatever you are playing.** It follows your Spotify, downloads the synced lyrics and types them into a JavaScript-looking file on a black screen, word by word, while the song plays. The words that carry the feeling of the song get their own colour and hit the screen harder.

## How it works

<img src="docs/media/en-fire.png" width="100%" alt="The first verse has just been typed: const voice = &quot;and the fire never leaves the room&quot;, with fire glowing orange, heart pink and night purple">

1. **Follow Spotify.** The page logs in with Spotify (OAuth with PKCE, no server and no secret) and asks the Web API every second which track is playing and at what position. The sound comes from your own Spotify app.
2. **Get the lyrics.** For each new track it looks up time-synced lyrics (LRC) on [lrclib.net](https://lrclib.net). If only plain lyrics exist, it spreads them across the song.
3. **Turn them into code.** Lines are grouped into stanzas (a new one after a pause longer than 4.5 s or every 6 lines). Each stanza becomes a block such as `function verse2() {` or `while (song.isPlaying()) {`, and each line becomes `console.log("...")`, `const memory = "..."`, `await sing("...")`, a comment, and so on.
4. **Type each word when it is sung.** LRC only gives the start of each line, so the time until the next line is split between the words by syllable count. The code around the words is typed just before the line starts, and a stanza's closing `}` waits until its last line has finished. If the lyrics include per-word timestamps (`<mm:ss.xx>`), those are used exactly.
5. **Find the feeling.** Words are matched against 122 roots in five moods (love, fire, sad, night, sky). Words that repeat a lot in that song (the chorus hook) and words in CAPITALS are also marked.
6. **Hit the screen.** An important word slams in, glows in its colour, flashes the background and throws particles (hearts for love, stars for sky). The camera follows the cursor, punches in on each new line, and pushes harder on repeated chorus lines.

## Features

| Visual | What it does |
|---|---|
| Typing | Thick blinking cursor, word-by-word typing, small pop on every finished word |
| Important words | Mood colour, glow and pulse while the line is active, zoom slam, screen shake, coloured flash, particles |
| Code look | VS Code dark-theme colours, coloured bracket pairs, 9 line templates and 7 block headers in English |
| Camera | Follows the active line, eases into each new line, slides lines in, dims past lines |
| Chorus | Lines that repeat in the song glow and hit harder |
| Glitch and hacked mode | `!line` glitches a line, `@hack` / `@normal` switch the screen to green terminal mode (also on the H key) |

| Mode | Lyrics | Sound |
|---|---|---|
| Spotify | lrclib.net, picked automatically for the current track | Your Spotify app |
| Local (`?local`) | `letra.js`, in LRC format | `cancion.mp3` in the project folder |
| English demo (`?local&demo=en`) | `demo-en.js`, original lyrics written for this project | none (silent clock) |

<p>
<img src="docs/media/en-chorus.png" width="49%" alt="The chorus starts: yield &quot;stay with me forever in this code&quot; is being typed, with forever glowing gold">
<img src="docs/media/en-hack.png" width="49%" alt="Hacked mode: the code turns green on black with scanlines while the glitched line with CRASH is typed">
</p>

<sub>Left: the chorus opens as <code>async function chorus()</code> and <i>forever</i> lights up gold. Right: hacked mode, switched on by <code>@hack</code> in the lyrics, with the line glitching.</sub>

### Controls

| Key | Action |
|---|---|
| Click / Enter | Start (local) or connect to Spotify |
| F | Full screen |
| H | Hacked mode on and off |
| Space, R, ← → | Pause, restart, move 5 s (local mode) |
| L | Log out of Spotify |

## Tech stack

- **Page:** HTML, CSS animations and vanilla JavaScript, no build step and no packages
- **Music:** Spotify Web API (`/me/player/currently-playing`) with Authorization Code + PKCE in the browser
- **Lyrics:** [LRCLIB](https://lrclib.net) public API, LRC and enhanced LRC parsing
- **Dev server:** VS Code [Live Server](https://marketplace.visualstudio.com/items?itemName=ritwickdey.LiveServer) (or Python's `http.server`)

## Run it locally

You need VS Code with the Live Server extension (or Python 3).

```sh
git clone https://github.com/santiagoalvarezv/SongsVSPlayer.git
cd SongsVSPlayer
code .
```

Right-click `index.html` and choose **Open with Live Server**. It opens at `http://127.0.0.1:5500`. Add `?local` to the URL to try the Spanish demo lyrics without Spotify, or `?local&demo=en` for the English one.

To connect Spotify:

1. Create an app at the [Spotify developer dashboard](https://developer.spotify.com/dashboard), tick **Web API** and add the redirect URI `http://127.0.0.1:5500/`.
2. Create `config.local.js` next to `index.html` (it is git-ignored):

   ```js
   window.SPOTIFY_CLIENT_ID = "your-client-id";
   ```
3. Reload the page, click to connect, and play a song on Spotify.

Without Live Server, `correr.bat` serves the folder on the same address with Python:

```sh
.\correr.bat
```

## Author

Built by **Santiago Alvarez** ([@santiagoalvarezv](https://github.com/santiagoalvarezv)).
