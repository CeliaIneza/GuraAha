export function extractYouTubeVideoId(url) {
  if (!url || typeof url !== 'string') return null;
  const trimmed = url.trim();
  const patterns = [
    /(?:youtube\.com\/watch\?(?:.*&)?v=|youtu\.be\/|youtube\.com\/embed\/|youtube\.com\/shorts\/)([A-Za-z0-9_-]{11})/,
  ];
  for (const regex of patterns) {
    const match = trimmed.match(regex);
    if (match && match[1]) return match[1];
  }
  return null;
}

export function isYouTubeUrl(url) {
  return Boolean(extractYouTubeVideoId(url));
}

export function getYouTubeEmbedUrl(url) {
  const id = extractYouTubeVideoId(url);
  return id ? `https://www.youtube.com/embed/${id}?rel=0` : null;
}

export function isValidVideoTourInput(url) {
  if (!url || !String(url).trim()) return true;
  const str = String(url).trim();
  if (isYouTubeUrl(str)) return true;
  return /\.(mp4|webm)(\?.*)?$/i.test(str) || str.startsWith('listing-videos/') || str.includes('/uploads/listing-videos/');
}
