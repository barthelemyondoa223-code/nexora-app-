import type { AiVideoDuration, AiVideoScript } from '@/lib/aiVideoScriptsApi';

export interface SubtitleSegment {
  text: string;
  start: number;
  end: number;
  scene: number;
  isHook: boolean;
}

export interface SubtitleLine {
  words: Array<{ text: string; index: number }>;
  width: number;
}

export const AI_REEL_SILENT_MARKER = 'nexora-ai-reel:silent';
export const AI_REEL_DEFAULT_AUDIO_URL = '/audio/nexora-ambient.wav';
export const AI_REEL_MUSIC_LABEL = 'Bande-son Nexora · libre de droits';

const MIME_CANDIDATES = [
  'video/webm;codecs=vp9',
  'video/webm;codecs=vp8',
  'video/webm',
  'video/mp4',
];

export function reelDurationSeconds(duration: AiVideoDuration): number {
  if (duration === '15s') return 15;
  if (duration === '30s') return 30;
  return 60;
}

export function selectReelMimeType(isSupported: (mimeType: string) => boolean): string | null {
  return MIME_CANDIDATES.find(isSupported) ?? null;
}

export function buildSubtitleTimeline(script: AiVideoScript): SubtitleSegment[] {
  const totalDuration = reelDurationSeconds(script.duration);
  const hookDuration = Math.min(3, totalDuration * 0.2);
  const remainingDuration = totalDuration - hookDuration;
  const scenes = script.scenes.length
    ? script.scenes
    : [{ scene: 1, dialogue: script.topic, timing: '', screenAction: '' }];
  const totalWords = scenes.reduce((sum, scene) => sum + Math.max(1, scene.dialogue.trim().split(/\s+/u).length), 0);
  let cursor = hookDuration;
  const timeline: SubtitleSegment[] = [{
    text: script.hook.trim(),
    start: 0,
    end: hookDuration,
    scene: 0,
    isHook: true,
  }];

  scenes.forEach((scene, index) => {
    const wordCount = Math.max(1, scene.dialogue.trim().split(/\s+/u).length);
    const end = index === scenes.length - 1
      ? totalDuration
      : cursor + remainingDuration * wordCount / totalWords;
    timeline.push({
      text: scene.dialogue.trim(),
      start: cursor,
      end,
      scene: scene.scene,
      isHook: false,
    });
    cursor = end;
  });

  return timeline;
}

export function wrapSubtitleWords(
  words: string[],
  maxWidth: number,
  measure: (text: string) => number,
): SubtitleLine[] {
  const lines: SubtitleLine[] = [];
  let lineWords: SubtitleLine['words'] = [];
  let lineWidth = 0;

  words.forEach((text, index) => {
    const wordWidth = measure(text);
    const nextWidth = lineWords.length ? lineWidth + measure(' ') + wordWidth : wordWidth;
    if (lineWords.length && nextWidth > maxWidth) {
      lines.push({ words: lineWords, width: lineWidth });
      lineWords = [];
      lineWidth = 0;
    }
    lineWidth = lineWords.length ? lineWidth + measure(' ') + wordWidth : wordWidth;
    lineWords.push({ text, index });
  });

  if (lineWords.length) lines.push({ words: lineWords, width: lineWidth });
  return lines;
}

function roundedRect(
  context: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  radius: number,
) {
  context.beginPath();
  context.moveTo(x + radius, y);
  context.arcTo(x + width, y, x + width, y + height, radius);
  context.arcTo(x + width, y + height, x, y + height, radius);
  context.arcTo(x, y + height, x, y, radius);
  context.arcTo(x, y, x + width, y, radius);
  context.closePath();
}

function paintBackground(context: CanvasRenderingContext2D, elapsed: number) {
  const width = context.canvas.width;
  const height = context.canvas.height;
  const pulse = (Math.sin(elapsed * 0.55) + 1) / 2;
  const hue = (214 + elapsed * 4.5) % 360;
  const background = context.createLinearGradient(0, 0, width, height);
  background.addColorStop(0, `hsl(${hue} 54% 12%)`);
  background.addColorStop(0.5, `hsl(${(hue + 31) % 360} 42% 8%)`);
  background.addColorStop(1, `hsl(${(hue + 82) % 360} 48% 11%)`);
  context.fillStyle = background;
  context.fillRect(0, 0, width, height);

  const glow = context.createRadialGradient(
    width * (0.3 + pulse * 0.4),
    height * (0.22 + Math.sin(elapsed * 0.28) * 0.05),
    10,
    width * 0.48,
    height * 0.42,
    height * 0.72,
  );
  glow.addColorStop(0, `hsla(${(hue + 18) % 360}, 88%, 58%, ${0.19 + pulse * 0.07})`);
  glow.addColorStop(0.45, `hsla(${(hue + 112) % 360}, 58%, 52%, 0.14)`);
  glow.addColorStop(1, 'rgba(4, 7, 16, 0)');
  context.fillStyle = glow;
  context.fillRect(0, 0, width, height);

  for (let index = 0; index < 18; index += 1) {
    const x = ((index * 197 + elapsed * (12 + index % 4)) % (width + 60)) - 30;
    const y = (index * 131 + Math.sin(elapsed * 0.32 + index) * 22) % height;
    const radius = 1.2 + (index % 3) * 0.7;
    context.beginPath();
    context.arc(x, y, radius, 0, Math.PI * 2);
    context.fillStyle = `rgba(188, 231, 255, ${0.16 + (index % 4) * 0.08})`;
    context.fill();
  }

  context.save();
  context.translate(width / 2, height * 0.43);
  context.rotate(elapsed * 0.04);
  context.strokeStyle = `rgba(0, 212, 255, ${0.1 + pulse * 0.04})`;
  context.lineWidth = 2;
  context.beginPath();
  context.ellipse(0, 0, 265, 420, -0.34, 0, Math.PI * 2);
  context.stroke();
  context.strokeStyle = 'rgba(181, 96, 255, 0.11)';
  context.beginPath();
  context.ellipse(0, 0, 220, 370, 0.64, 0, Math.PI * 2);
  context.stroke();
  context.restore();
}

function drawCaption(
  context: CanvasRenderingContext2D,
  segment: SubtitleSegment,
  progress: number,
  sceneCount: number,
  elapsed: number,
) {
  const width = context.canvas.width;
  const words = segment.text.split(/\s+/u).filter(Boolean);
  const fontSize = 48;
  context.font = `700 ${fontSize}px Inter, Arial, sans-serif`;
  const lines = wrapSubtitleWords(words, 560, text => context.measureText(text).width);
  const visibleCount = Math.max(1, Math.min(words.length, Math.ceil(progress * words.length)));
  const activeLineIndex = Math.max(0, lines.findIndex(line => line.words.some(word => word.index === visibleCount - 1)));
  const firstLine = Math.max(0, activeLineIndex - 3);
  const visibleLines = lines.slice(firstLine, firstLine + 4);
  const panelTop = 750;
  const panelHeight = 390;
  const lineHeight = 64;
  const captionBlockHeight = visibleLines.length * lineHeight + 84;
  const captionTop = Math.min(panelTop + 42, panelTop + panelHeight - captionBlockHeight - 24);

  const panel = context.createLinearGradient(0, panelTop, 0, panelTop + panelHeight);
  panel.addColorStop(0, 'rgba(5, 8, 17, 0)');
  panel.addColorStop(0.18, 'rgba(5, 8, 17, 0.42)');
  panel.addColorStop(1, 'rgba(5, 8, 17, 0.92)');
  context.fillStyle = panel;
  context.fillRect(0, panelTop, width, panelHeight);

  const label = segment.isHook ? 'L’ACCROCHE' : `SCÈNE ${segment.scene} / ${sceneCount}`;
  context.font = '700 19px Inter, Arial, sans-serif';
  context.textAlign = 'center';
  context.fillStyle = segment.isHook ? '#8d8bff' : '#5de6ff';
  context.fillText(label, width / 2, captionTop);

  const lineStartY = captionTop + 50;
  context.font = `700 ${fontSize}px Inter, Arial, sans-serif`;
  visibleLines.forEach((line, lineIndex) => {
    const wordsToDraw = line.words.filter(word => word.index < visibleCount);
    if (!wordsToDraw.length) return;
    const displayedWidth = wordsToDraw.reduce((sum, word, index) => sum + context.measureText(word.text).width + (index ? context.measureText(' ').width : 0), 0);
    let x = (width - displayedWidth) / 2;
    const y = lineStartY + lineIndex * lineHeight;
    wordsToDraw.forEach((word, wordPosition) => {
      const wordWidth = context.measureText(word.text).width;
      context.fillStyle = word.index === visibleCount - 1 ? '#5de6ff' : '#ffffff';
      context.shadowColor = word.index === visibleCount - 1 ? 'rgba(0,212,255,.42)' : 'transparent';
      context.shadowBlur = word.index === visibleCount - 1 ? 18 : 0;
      context.textAlign = 'left';
      context.fillText(word.text, x, y);
      context.shadowBlur = 0;
      x += wordWidth + (wordPosition < wordsToDraw.length - 1 ? context.measureText(' ').width : 0);
    });
  });

  const progressWidth = 370;
  const progressLeft = (width - progressWidth) / 2;
  const progressTop = panelTop + panelHeight - 44;
  roundedRect(context, progressLeft, progressTop, progressWidth, 6, 3);
  context.fillStyle = 'rgba(255,255,255,.22)';
  context.fill();
  roundedRect(context, progressLeft, progressTop, Math.max(8, progressWidth * Math.max(0, Math.min(1, progress)),), 6, 3);
  context.fillStyle = '#31dafa';
  context.fill();

  void elapsed;
}

function drawFrame(
  context: CanvasRenderingContext2D,
  script: AiVideoScript,
  timeline: SubtitleSegment[],
  elapsed: number,
) {
  const width = context.canvas.width;
  const totalDuration = reelDurationSeconds(script.duration);
  paintBackground(context, elapsed);

  context.fillStyle = 'rgba(4, 7, 16, 0.4)';
  roundedRect(context, 46, 48, width - 92, 76, 28);
  context.fill();
  const topic = script.topic.length > 46 ? `${script.topic.slice(0, 43).trim()}…` : script.topic;
  context.font = '500 19px Inter, Arial, sans-serif';
  context.textAlign = 'center';
  context.fillStyle = 'rgba(255,255,255,.84)';
  context.fillText(topic, width / 2, 94);

  const segment = timeline.find(item => elapsed >= item.start && elapsed < item.end)
    ?? timeline[timeline.length - 1];
  const segmentProgress = Math.max(0, Math.min(1, (elapsed - segment.start) / Math.max(0.1, segment.end - segment.start)));
  drawCaption(context, segment, segmentProgress, script.scenes.length, elapsed);

  const overallProgress = Math.min(1, elapsed / totalDuration);
  context.fillStyle = 'rgba(255,255,255,.34)';
  context.fillRect(0, 0, width * overallProgress, 7);
}

interface ReelAudioCapture {
  stream: MediaStream;
  cleanup: () => void;
}

async function createReelAudioCapture(canvas: HTMLCanvasElement): Promise<ReelAudioCapture> {
  if (!window.AudioContext) {
    throw new Error('Ce navigateur ne prend pas en charge la musique dans les vidéos générées.');
  }

  const audioContext = new window.AudioContext();
  let stream: MediaStream | null = null;
  let destination: MediaStreamAudioDestinationNode | null = null;
  let source: AudioBufferSourceNode | null = null;
  let sourceStarted = false;
  let cleaned = false;

  const cleanup = () => {
    if (cleaned) return;
    cleaned = true;
    if (sourceStarted) {
      try { source?.stop(); } catch { /* The source may already have ended. */ }
    }
    source?.disconnect();
    destination?.stream.getTracks().forEach(track => track.stop());
    stream?.getTracks().forEach(track => track.stop());
    void audioContext.close().catch(() => {});
  };

  try {
    await audioContext.resume();
    const response = await fetch(AI_REEL_DEFAULT_AUDIO_URL, { cache: 'force-cache' });
    if (!response.ok) throw new Error('Audio file unavailable.');
    const audioBuffer = await audioContext.decodeAudioData(await response.arrayBuffer());
    if (audioBuffer.length === 0) throw new Error('Audio file is empty.');

    stream = canvas.captureStream(24);
    destination = audioContext.createMediaStreamDestination();
    const audioTrack = destination.stream.getAudioTracks()[0];
    if (!audioTrack) throw new Error('Audio capture is unavailable.');

    const gain = audioContext.createGain();
    gain.gain.value = 0.32;
    source = audioContext.createBufferSource();
    source.buffer = audioBuffer;
    source.loop = true;
    source.connect(gain);
    gain.connect(destination);
    stream.addTrack(audioTrack);
    source.start();
    sourceStarted = true;

    return { stream, cleanup };
  } catch {
    cleanup();
    throw new Error('La musique de fond n’a pas pu être chargée. Réessayez; aucune vidéo silencieuse n’a été créée.');
  }
}

export async function renderAiReelVideo(
  script: AiVideoScript,
  onProgress: (percent: number) => void = () => {},
): Promise<Blob> {
  if (typeof document === 'undefined' || typeof window === 'undefined') {
    throw new Error('Le rendu vidéo nécessite un navigateur compatible.');
  }
  if (typeof MediaRecorder === 'undefined') {
    throw new Error('Ce navigateur ne prend pas en charge la création vidéo. Essayez un navigateur récent.');
  }

  const canvas = document.createElement('canvas');
  canvas.width = 720;
  canvas.height = 1280;
  const context = canvas.getContext('2d');
  if (!context || typeof canvas.captureStream !== 'function') {
    throw new Error('Le rendu Canvas n’est pas disponible dans ce navigateur.');
  }

  const supportedType = selectReelMimeType(type => MediaRecorder.isTypeSupported(type));
  if (!supportedType) {
    throw new Error('Aucun format vidéo compatible n’est disponible dans ce navigateur.');
  }

  const baseMime = supportedType.startsWith('video/mp4') ? 'video/mp4' : 'video/webm';
  const audioCapture = await createReelAudioCapture(canvas);
  const stream = audioCapture.stream;
  let recorder: MediaRecorder;
  try {
    recorder = new MediaRecorder(stream, { mimeType: supportedType, videoBitsPerSecond: 2_200_000 });
  } catch {
    audioCapture.cleanup();
    throw new Error('Le navigateur a refusé le format vidéo demandé. Essayez un navigateur récent.');
  }

  const timeline = buildSubtitleTimeline(script);
  const duration = reelDurationSeconds(script.duration);
  const chunks: BlobPart[] = [];
  let frameId = 0;
  let lastProgress = -1;

  return new Promise<Blob>((resolve, reject) => {
    const release = () => {
      if (frameId) cancelAnimationFrame(frameId);
      audioCapture.cleanup();
    };

    recorder.addEventListener('dataavailable', event => {
      if (event.data.size > 0) chunks.push(event.data);
    });
    recorder.addEventListener('error', () => {
      release();
      reject(new Error('Le rendu vidéo a été interrompu. Réessayez.'));
    }, { once: true });
    recorder.addEventListener('stop', () => {
      release();
      if (!chunks.length) {
        reject(new Error('La vidéo générée est vide. Réessayez.'));
        return;
      }
      onProgress(100);
      resolve(new Blob(chunks, { type: baseMime }));
    }, { once: true });

    try {
      recorder.start(500);
    } catch {
      release();
      reject(new Error('Le navigateur n’a pas pu démarrer l’enregistrement vidéo.'));
      return;
    }

    const startTime = performance.now();
    const draw = (timestamp: number) => {
      try {
        const elapsed = Math.min(duration, Math.max(0, (timestamp - startTime) / 1000));
        drawFrame(context, script, timeline, elapsed);
        const progress = Math.min(99, Math.floor(elapsed / duration * 100));
        if (progress !== lastProgress) {
          lastProgress = progress;
          onProgress(progress);
        }
        if (elapsed >= duration) {
          try {
            recorder.stop();
          } catch {
            release();
            reject(new Error('Le navigateur n’a pas pu finaliser la vidéo.'));
          }
          return;
        }
        frameId = requestAnimationFrame(draw);
      } catch {
        release();
        if (recorder.state !== 'inactive') recorder.stop();
        reject(new Error('Le rendu Canvas a échoué. Fermez les autres onglets et réessayez.'));
      }
    };

    draw(startTime);
    frameId = requestAnimationFrame(draw);
  });
}
