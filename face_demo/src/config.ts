// Decision thresholds. The SDK returns scores only; the app decides.
export const Config = {
  livenessThreshold: 0.5, // live when LivenessResult.score >= this
  matchThreshold: 0.8, // same person when FaceTemplate.verify >= this
  topMatches: 3,
  maxImageEdge: 1600,
};
