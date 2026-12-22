// While a file is made, the time is what has been computed so far, however long that took: the engine compares its sound clock
// with the computer's, and would otherwise change the song's speed whenever the two differ (a slow computer, a busy page).
const EPOCH = 1.7e12;   // the same number as in render.js
Date.now = () => EPOCH + currentTime * 1000;
