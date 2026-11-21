# Singing trainer

A local sight-singing practice app, borrowing the useful bits from my
[piano sight reader](https://github.com/dkjroot/piano_sight_reader). Sing scales
or random notes within your own range, tap in a vocal line of your own, or sing
freely and watch your pitch trace across a graph.

**[Support my work on Buy Me a Coffee](https://buymeacoffee.com/dkjroot)**

### Free to use. Please help keep it that way.

I develop this project to be freely available to everyone, supported, if at all,
by voluntary contributions. I do not want other people to profit from my work
by selling copies, putting it behind a paywall, or building a paid application
or hosted service around it. I ask you to respect that intention: please keep
this work freely available, credit its origins, and direct people to
[my official GitHub repository](https://github.com/dkjroot/singing-trainer) for the software.

If you want to help fund my development, please contribute **directly to me**
through [Buy Me a Coffee](https://buymeacoffee.com/dkjroot). Paying a distributor
or hosting provider does not fund my work unless I explicitly say otherwise.
There is no obligation to contribute.

**This is a personal request, not an additional license restriction.** The
[GNU General Public License v3.0](LICENSE) permits commercial use and
redistribution, including forks, subject to its terms. Those legal permissions
remain unchanged by this request. See [licensing details](LICENSING.md) and
[third-party credits](THIRD_PARTY_NOTICES.md).

## Install and run

You need **Python 3.10 or newer**, a microphone and a browser with Web Audio and
microphone support. Chrome or Edge are good starting points.

On Windows, double-click **start.cmd**. On macOS or Linux, run:

```sh
python3 launch.py
```

The launcher creates a private Python environment and opens
**http://127.0.0.1:8769**. Keep the terminal open and press Ctrl+C to stop.
Use `python3 launch.py --no-browser` to print the address without opening it,
or `--port 8770` to choose another port. Starting again reuses a running copy.
After updating, stop and restart the server. There is no frontend build step,
Node requirement or runtime package download.

To start without the launcher, run `python3 app.py` and open the same address.

## Have a sing

Choose **Scales**, **Random notes**, **Free singing** or **Vocal line**. Open
**Practice & Listening** below the live graph to set your lowest and highest notes,
then choose a key. Scales run up and down through the notes in that key
within your range; these are range exercises, so they do not always start on the
tonic. The minor option uses the natural minor notes of the selected signature.
Random exercises use the same notes and avoid immediate repeats.

Click **Start microphone**, allow access, and sing one note at a time. The staff
shows the current target and the next few notes. Hold the target within the
chosen cents tolerance for the selected time to move on. A cent is one hundredth
of a semitone. You can hear a reference note or skip a target. Use headphones
for reference notes so the microphone does not pick up the app itself.

The graph has a horizontal line for every semitone, with the target marked by a
dashed line. Shaded bands and × labels mark the chromatic notes outside your
chosen key. The key applies to the graph in Free singing too. One dot shows your current pitch and leaves a trail as it moves
left to right. At the right edge it starts another sweep. Silence and uncertain
pitch leave gaps. **Freeze trace** stops the graph for inspection while listening
and exercise matching continue; **Clear trace** starts a fresh sweep.
Free singing has no targets or scoring, so you can sing a song and see how steady
your sustained notes are. It does not compare your singing with a score.

### Find a comfortable range

You can choose your lowest and highest notes by hand, or open the **Singing Range** tab
to use **Find your singing range** and measure them. Pick **Normal voice** or **Falsetto**, then click
**Set low by singing** or **Set high by singing**. You get eight seconds to sing
towards that end of your range. Hold each note steadily for at least half a
second; the app chooses the lowest or highest steady note it heard. Brief
blips and unclear pitches do not count. If it cannot find a steady note, it
keeps your previous setting. You can cancel or repeat a measurement.

Measure both ends, then click **Use this range for practice**. Scales and random
notes will stay within those limits. Normal voice and falsetto are saved
separately, so you can practise either without assuming you can sing through
the space between them. Once both ranges are set, the app shows their measured
overlap or the number of notes between them. That only compares the endpoints;
it does not tell you how easily you can move between the two voices.

You choose which voice you are using. The app cannot identify registers from
pitch alone, and these measurements are not a voice assessment. Use notes that
feel comfortable. The supported range is C2–C6, and a sustained octave error
can still give a wrong result, so check the note names before applying a range.
If a measurement starts the microphone, it turns it off afterwards. If you
already had it running, it stays on.

### Tap in a vocal line

Open the **Vocal Lines** tab, choose a two-octave piano range and turn on **Record notes**.
On smaller screens, scroll the keyboard sideways to reach the other notes.
Tap the piano keys to enter the notes you want to sing. You can use Tab and
Enter or Space too. Each tap adds one note, so tap the same key twice for a
repeated note. **Undo note** removes the last tap. Turn off recording to try
notes on the piano without adding them.

Give the line a name and click **Save line**. Choose it from **Saved line** to
bring it back later, or click **New line** to start another. Saving an edited
line updates that saved line. **Practise this line** puts its notes on the
staff, using the same hold, skip and reference controls as the other exercises.
It repeats when you reach the end. You can also practise a draft before saving.

These are notes only, with no rhythm or duration. A line can hold up to 128
notes, and you can save up to 100 lines. Changing the key changes the spelling,
not the pitches you entered. Lines keep their original notes when you change
your practice range, with a message if any fall outside it. Use headphones
for the piano as well as reference notes when the microphone is on.

Your voice is analysed in your browser. Audio is not recorded, saved or uploaded.
Settings, measured ranges and saved vocal lines stay in this browser at this
address and port. Saved lines contain only note numbers and their names.
Clearing the browser’s site data removes them. **Stop microphone**
releases the microphone; switching tabs also stops it. Dark mode is remembered.

## If something is not working

Open the local address above rather than opening the HTML file directly.
Microphone access needs localhost or HTTPS. If permission was denied, allow it
in the browser's site settings and try again. Check your operating system's
microphone permissions and selected input too. Unplugging the microphone stops
listening; reconnect it and start again.

Use a quiet room and a single unaccompanied voice. Breathy sounds, background
music and strong overtones can produce missing notes or octave errors. Pitch
detection covers roughly C2–C7; the exercise range is C2–C6. This is a practice
aid, and microphone accuracy and latency depend on your device and browser.

## Credits

The note spelling model, launch script and visual starting point are adapted
from piano-sight-reader by Dave and contributors. See [licensing](LICENSING.md)
and [third-party notices](THIRD_PARTY_NOTICES.md). The code uses GPL-3.0-only.
