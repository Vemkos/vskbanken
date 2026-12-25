# Nordic Drift

Open [Nordic Drift](games.html) in a modern desktop or mobile browser with WebGL 2 enabled. For local testing serve this folder with `python3 -m http.server 8080 --bind 127.0.0.1` and visit http://127.0.0.1:8080/games.html. Use the server so the browser can load the local scenery textures.

## Race modes

**Street race** starts three cars side by side. Iris drives the orange GT and Axel drives the blue coupe. The two computer drivers watch for gaps, change lanes, brake for traffic and choose their own pace through corners. Ordinary traffic keeps to the right. Watch for oncoming headlights in the left lane. Each route starts with the same traffic pattern on every attempt. The drivers react to your line as you race.

The coloured markers on the progress bar show the two rivals. Finishing order determines the race winner. At the line you see the time gap to rivals who finished ahead and the distance to those still behind. The pass counter tracks ordinary cars you overtake in the same direction. Barrier hits and traffic impacts you cause add two seconds to your time. A sustained traffic scrape counts once. Your adjusted time determines qualification, route unlocks and your place on the leaderboard.

**Time trial** gives you a clear road and a ghost of your best drive when it is ahead. Previous personal records are kept here. The two modes have separate top tens per route. Each driver has one qualifying time on each board. The garage, unlocked routes, credits and challenges carry across both modes.

## Controls

| Action | PC | Touchscreen |
| --- | --- | --- |
| Accelerate | W or ↑ | Hold Gas |
| Steer | A and D or ← and → | Hold left or right |
| Brake | S or ↓ | Brake |
| Drift | Space | Drift |
| Cycle chase, low chase and hood views | C | Tap the camera |
| Look back until released | Hold V | Hold the camera |
| Pause or resume | P or Esc | Pause or Resume |
| Restart | R | Pause, then Restart |

The clock starts on throttle after the countdown. Release the accelerator to coast. Select **Sound on** before driving to hear the engine, passing cars, tyres and impacts. Headphones make it easier to hear which side another car is on.

At 25 km/h or above, steer into a bend and press Drift or Space to start a slide. Steer back and apply gas to catch it. On a phone you can slide your right thumb from Gas to Drift while the left thumb steers. Without steering input, the drift assist uses the upcoming bend to choose a side. Automatic gears, engine braking, road slope and grip affect the car. This is an assisted arcade driving model.

## Progress

All drivers start with the Fjord S on Atlantic Road and zero Nordic Credits. Beat each target including penalties to unlock the next route. Daily goals rotate, weekly goals require three distinct qualifying routes and monthly goals require twelve qualifying runs. Rewards are automatic, once per period based on finish time. Goals reset at midnight UTC each day, each Monday and on the first of each month. Use credits in Garage.

## Profiles

Select Guest to create a driver before racing. Static hosting, including GitHub Pages, uses browser storage. Local profiles are shared by people using that browser and site. Clearing storage removes them. Private browsing and local files can limit persistence. Local profiles and guest runs stay separate from online accounts.

## Shared accounts and leaderboard

Use Node.js 24 and run `node scripts/drift-server.js`. Open http://127.0.0.1:3000/ and select Guest to register. The standalone server hosts only the game and its API. It uses the bundled engine to replay inputs, check elapsed time and calculate results. This cannot rule out automated drivers. Live head-to-head play is outside this version.

For public hosting use one server process with a persistent writable volume, behind an HTTPS reverse proxy at a dedicated domain root. Forward the game and /api paths together. Set DRIFT_ORIGIN to the exact external origin such as https://game.example.org without a trailing slash. HOST defaults to 127.0.0.1 and PORT to 3000. Set DRIFT_DB to a private absolute path outside public files. It defaults to nordic.sqlite in the server user's home directory. Keep SQLite backups private. Configure rate limits at the proxy. Usernames and qualifying leaderboard results are public. Sign-in sessions expire after 30 days. Starting a new run replaces the previous ticket for that driver. Tickets expire after 30 minutes or on server restart.

## Development

The browser and optional server both run `engine.js` and `traffic.js` at 60 simulation steps per second. The server binds the mode, route and car to the run ticket and replays the driver's inputs to verify the result. `vehicles.js` renders the visible traffic using a pool of 3D models. The courses are fictional routes inspired by Norway. The bundled WebP panoramas and facade textures are original AI-generated artwork.

Run `node --test tests/drift.test.js` to check both race modes, collisions, progression, rewards and server replay. With Python Playwright and Chromium installed, `python3 scripts/check-drift-controls.py` exercises the desktop controls, camera changes, long presses, pedal changes, two-finger operation and cancellation in both phone orientations. Three.js r160 is bundled under the MIT license in js/drift/vendor.
