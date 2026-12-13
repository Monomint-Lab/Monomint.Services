/* MonoMint · NO.12 Before It's Too Late — recorder (v1.0.0)
   window.BeforeRecorder: a thin MediaRecorder wrapper. Audio stays in this
   tab as a Blob; nothing here ever uploads or stores it. The app offers the
   file as a download the moment recording stops. */
(function () {
  'use strict';

  var TYPES = [
    { mime: 'audio/webm;codecs=opus', ext: 'webm' },
    { mime: 'audio/webm', ext: 'webm' },
    { mime: 'audio/mp4', ext: 'm4a' },          /* Safari 14.1+ */
    { mime: 'audio/ogg;codecs=opus', ext: 'ogg' }
  ];

  /* 'ok' · 'insecure' (http/file — no microphone API) · 'unsupported' */
  function support() {
    if (typeof window.MediaRecorder !== 'function') return 'unsupported';
    if (!navigator.mediaDevices || typeof navigator.mediaDevices.getUserMedia !== 'function') {
      return window.isSecureContext === false ? 'insecure' : 'unsupported';
    }
    return 'ok';
  }

  function pickType() {
    for (var i = 0; i < TYPES.length; i++) {
      try { if (MediaRecorder.isTypeSupported(TYPES[i].mime)) return TYPES[i]; } catch (e) {}
    }
    return { mime: '', ext: 'webm' };
  }

  function Recorder() {
    this.stream = null;
    this.rec = null;
    this.chunks = [];
    this.bytes = 0;
    this.started = 0;
    this.type = null;
    this.ctx = null;
    this.analyser = null;
    this.buf = null;
  }

  /* Ask for the microphone. Resolves when recording has started; rejects with
     the browser's error (err.name 'NotAllowedError' = the visitor said no). */
  Recorder.prototype.start = function () {
    var self = this;
    return navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } })
      .then(function (stream) {
        self.stream = stream;
        self.type = pickType();
        self.chunks = [];
        self.bytes = 0;
        self.rec = self.type.mime ? new MediaRecorder(stream, { mimeType: self.type.mime }) : new MediaRecorder(stream);
        self.rec.ondataavailable = function (e) {
          if (e.data && e.data.size) { self.chunks.push(e.data); self.bytes += e.data.size; }
        };
        try {
          var AC = window.AudioContext || window.webkitAudioContext;
          if (AC) {
            self.ctx = new AC();
            var src = self.ctx.createMediaStreamSource(stream);
            self.analyser = self.ctx.createAnalyser();
            self.analyser.fftSize = 512;
            self.buf = new Uint8Array(self.analyser.fftSize);
            src.connect(self.analyser);
          }
        } catch (e) { self.analyser = null; }
        self.rec.start(1000);   /* a chunk a second, so the size estimate moves */
        self.started = Date.now();
      });
  };

  /* 0..1 loudness for the level meter. */
  Recorder.prototype.level = function () {
    if (!this.analyser) return 0;
    this.analyser.getByteTimeDomainData(this.buf);
    var sum = 0;
    for (var i = 0; i < this.buf.length; i++) {
      var v = (this.buf[i] - 128) / 128;
      sum += v * v;
    }
    return Math.min(1, Math.sqrt(sum / this.buf.length) * 3.2);
  };

  Recorder.prototype.elapsed = function () { return this.started ? Date.now() - this.started : 0; };
  Recorder.prototype.size = function () { return this.bytes; };

  Recorder.prototype.release = function () {
    if (this.stream) this.stream.getTracks().forEach(function (t) { t.stop(); });
    if (this.ctx && this.ctx.close) { try { this.ctx.close(); } catch (e) {} }
    this.stream = null; this.ctx = null; this.analyser = null;
  };

  /* Resolves { blob, ext, ms } once the last chunk is in. */
  Recorder.prototype.stop = function () {
    var self = this;
    return new Promise(function (resolve) {
      if (!self.rec || self.rec.state === 'inactive') { self.release(); resolve(null); return; }
      var ms = self.elapsed();
      self.rec.onstop = function () {
        var blob = new Blob(self.chunks, { type: (self.type && self.type.mime ? self.type.mime.split(';')[0] : 'audio/webm') });
        self.release();
        self.started = 0;
        resolve({ blob: blob, ext: self.type ? self.type.ext : 'webm', ms: ms });
      };
      self.rec.stop();
    });
  };

  /* Throw away a take without keeping anything. */
  Recorder.prototype.cancel = function () {
    if (this.rec && this.rec.state !== 'inactive') {
      this.rec.onstop = null;
      try { this.rec.stop(); } catch (e) {}
    }
    this.chunks = [];
    this.started = 0;
    this.release();
  };

  window.BeforeRecorder = { support: support, create: function () { return new Recorder(); } };
})();
