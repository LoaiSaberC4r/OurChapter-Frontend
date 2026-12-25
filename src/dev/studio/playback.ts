/** Media objects never leave the proof route. Keep this class independent of network access. */
export interface Track {
  paused: boolean;
  play(): Promise<void>;
  pause(): void;
  currentTime: number;
}
export class Playback {
  private current?: Track;
  private resume = false;
  private generation = 0;
  constructor(private readonly bed: Track) {}
  async play(track: Track) {
    const generation = ++this.generation;
    if (this.current && this.current !== track && this.current !== this.bed) this.current.pause();
    if (track !== this.bed) {
      this.resume ||= !this.bed.paused;
      this.bed.pause();
    } else this.resume = false;
    this.current = track;
    try {
      await track.play();
    } catch {
      if (this.generation === generation) {
        this.current = undefined;
        this.resume = false;
      }
      return false;
    }
    if (this.generation !== generation && this.current !== track) track.pause();
    return generation === this.generation;
  }
  async ended(track: Track) {
    if (this.current !== track) return;
    this.current = undefined;
    if (this.resume && track !== this.bed) await this.play(this.bed);
    this.resume = false;
  }
  stop() {
    this.generation++;
    this.resume = false;
    if (this.current) {
      this.current.pause();
      this.current.currentTime = 0;
    }
    this.current = undefined;
    this.bed.pause();
    this.bed.currentTime = 0;
  }
}
