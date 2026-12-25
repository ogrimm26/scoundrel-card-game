// Makes the sounds away from the page, so that nothing on it ever stutters for one. sound.js asks for them one at a time (makeJob).
import { makeJob } from "./sound-synth.js";

self.onmessage = ({ data: job }) => {
  const made = makeJob(job);
  self.postMessage(made, made.map((a) => a.buffer));
};
