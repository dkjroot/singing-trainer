export class Microphone {
  constructor(onEnded) { this.onEnded = onEnded; this.revision = 0; }
  async start(deviceId = '') {
    this.stop();
    const revision = this.revision;
    if (!navigator.mediaDevices?.getUserMedia || !window.AudioContext) {
      throw new Error('Microphone access needs a supported browser at localhost or HTTPS.');
    }
    let stream, context;
    try {
      // Resume AudioContext directly from the button gesture (including Safari).
      context = new AudioContext();
      this.context = context;
      await context.resume();
      stream = await navigator.mediaDevices.getUserMedia({audio: {
        deviceId: deviceId ? {exact: deviceId} : undefined,
        echoCancellation: false, noiseSuppression: false, autoGainControl: false, channelCount: 1
      }});
      if (revision !== this.revision) { stream.getTracks().forEach(t => t.stop()); await context.close(); return false; }
      this.stream = stream;
      this.source = context.createMediaStreamSource(stream);
      this.analyser = context.createAnalyser();
      this.analyser.fftSize = 4096;
      this.source.connect(this.analyser); // Intentionally never connected to speakers.
      this.samples = new Float32Array(this.analyser.fftSize);
      for (const track of stream.getTracks()) track.onended = () => { this.stop(); this.onEnded(); };
      context.onstatechange = () => {
        if (revision === this.revision && context.state === 'suspended') { this.stop(); this.onEnded(); }
      };
      return true;
    } catch (error) {
      stream?.getTracks().forEach(t => t.stop());
      if (revision === this.revision) this.stop();
      else if (context && context.state !== 'closed') await context.close().catch(() => {});
      throw error;
    }
  }
  stop() {
    this.revision++;
    this.source?.disconnect(); this.source = null;
    this.stream?.getTracks().forEach(t => { t.onended = null; t.stop(); }); this.stream = null;
    if (this.context) {
      this.context.onstatechange = null;
      if (this.context.state !== 'closed') this.context.close().catch(() => {});
    }
    this.context = null; this.analyser = null;
  }
  read() {
    if (!this.analyser) return null;
    this.analyser.getFloatTimeDomainData(this.samples);
    return {samples: this.samples, sampleRate: this.context.sampleRate};
  }
}
export function microphoneError(error) {
  return ({NotAllowedError: 'Microphone permission was denied. Allow it in your browser’s site settings, then try again.',
    NotFoundError: 'No microphone found. Connect one and try again.',
    NotReadableError: 'The microphone could not be opened. Check whether another app is using it.',
    OverconstrainedError: 'That microphone is no longer available. Select another input.'})[error.name] || error.message || 'The microphone could not start.';
}
