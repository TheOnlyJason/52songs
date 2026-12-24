# What the page's memory does over an evening

`BUILT=1 node evening-mem.cjs` (test/evening.cjs with the memory of the page after every step), `BUILT=1 node growth.cjs songs | takes | voices | finish` (the same thing again and again). Memory is that of the browser's process for the page, after a garbage collection; peak is the highest between two steps. Chromium, computer size.

Measured on eef83f2, built: an evening ends at 767 MB, highest 1.7 GB for a moment while a song was built. Songs changed and played twenty times: 393 to 427 MB. The sound finished three times: 430. A voice sung anew 24 times and ten recordings more: 489. Forty changes proposed: the page's own objects grow by about 3 MB with each, 8 to 127 MB, and stay.
