import { Capacitor, registerPlugin } from "@capacitor/core";

const ZupperMedia = registerPlugin("ZupperMedia");

export function isNativeMediaAvailable() {
  try {
    return (
      Capacitor.isNativePlatform() && Capacitor.getPlatform() === "android"
    );
  } catch (error) {
    return false;
  }
}

export function mediaSetQueue(tracks, index, options = {}) {
  return ZupperMedia.setQueue({
    tracks,
    index,
    repeat: options.repeat || "off",
    shuffle: Boolean(options.shuffle),
    autoplay: options.autoplay !== false,
  });
}

export function mediaPlayIndex(index) {
  return ZupperMedia.playIndex({ index });
}

export function mediaPause() {
  return ZupperMedia.pause();
}

export function mediaResume() {
  return ZupperMedia.resume();
}

export function mediaNext() {
  return ZupperMedia.next();
}

export function mediaPrevious() {
  return ZupperMedia.previous();
}

export function mediaSeek(position) {
  return ZupperMedia.seek({ position });
}

export function mediaSetOptions(options) {
  return ZupperMedia.setOptions(options || {});
}

export function mediaSetVolume(volume) {
  return ZupperMedia.setVolume({ volume });
}

export function mediaStop() {
  return ZupperMedia.stop();
}

export function mediaSetFavourite(id, favourite) {
  return ZupperMedia.setFavourite({ id, favourite: Boolean(favourite) });
}

export function mediaGetState() {
  return ZupperMedia.getState();
}

export function onMediaEvent(event, handler) {
  return ZupperMedia.addListener(event, handler);
}
