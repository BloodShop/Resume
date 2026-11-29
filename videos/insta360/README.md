Put local Insta360 preview clips here (optional).

Without a clip, each "Motion logs" card shows its poster image and opens the
Insta360 share link. To play a clip inline instead:

1. Add the file here, e.g. `videos/insta360/ride.mp4` (MP4 or WebM preferred;
   GIF also works).
2. In `scripts/main.js`, add a `video` field to the matching entry in
   `INSTA360_CAPTURES`:

   ```js
   {
     key: "ride",
     title: "Ride with riders",
     video: "videos/insta360/ride.mp4",
     ...
   }
   ```

Clips are declared explicitly on purpose: the page never probes for files that
may not exist, so it makes no failed requests.
