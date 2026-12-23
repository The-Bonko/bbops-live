// A phone (not a tablet): the studio is made for a computer, so a phone gets the Player and its demos.
// The same test stands as a small script in the head of studio/index.html, which has to run before the studio loads.
export const isPhone = () => /Android.+Mobile|iPhone|iPod/.test(navigator.userAgent);
