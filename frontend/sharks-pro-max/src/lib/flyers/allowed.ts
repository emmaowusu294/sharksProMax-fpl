// "About 5 hours to the deadline" is not true any more when somebody reads it
// later. The deadline flyer has the day and the time.
const NO_FLYER = new Set(["deadline"]);
export const canBeFlyer = (story: { type: string }) => !NO_FLYER.has(story.type);
