// Makes the sounds away from the page, so that nothing on it ever stutters for one. sound.js asks for them one at a time: a sound
// { name, rate, variant }, or the echo of a hall { hall: [seconds, dark], rate }.
import { renderSound } from "./sound-synth.js";
import { hall } from "./sounds/track.js";

self.onmessage = ({ data: job }) => {
  const made = job.hall ? hall(job.rate, job.hall[0], 11, job.hall[1]) : [renderSound(job.name, job.rate, job.variant + 1)];
  self.postMessage(made, made.map((a) => a.buffer));
};
