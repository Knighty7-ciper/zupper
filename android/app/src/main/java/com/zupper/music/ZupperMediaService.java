package com.zupper.music;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.BroadcastReceiver;
import android.content.ContentUris;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.content.pm.ServiceInfo;
import android.database.Cursor;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.media.AudioAttributes;
import android.media.AudioFocusRequest;
import android.media.AudioManager;
import android.media.MediaMetadata;
import android.media.MediaPlayer;
import android.media.session.MediaSession;
import android.media.session.PlaybackState;
import android.net.Uri;
import android.os.Build;
import android.os.Environment;
import android.os.Handler;
import android.os.IBinder;
import android.os.Looper;
import android.provider.MediaStore;
import android.provider.Settings;
import java.io.File;
import java.io.IOException;
import java.io.InputStream;
import java.net.URL;
import java.net.URLConnection;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Random;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import org.json.JSONArray;
import org.json.JSONObject;

/**
 * Background playback service. It owns the MediaPlayer, the media session
 * (notification, lock screen and headphone buttons) and audio focus.
 */
public class ZupperMediaService extends Service implements AudioManager.OnAudioFocusChangeListener {

    public static final String ACTION_SET_QUEUE = "com.zupper.music.action.SET_QUEUE";
    public static final String ACTION_PLAY_INDEX = "com.zupper.music.action.PLAY_INDEX";
    public static final String ACTION_TOGGLE_PLAY = "com.zupper.music.action.TOGGLE_PLAY";
    public static final String ACTION_PAUSE = "com.zupper.music.action.PAUSE";
    public static final String ACTION_RESUME = "com.zupper.music.action.RESUME";
    public static final String ACTION_NEXT = "com.zupper.music.action.NEXT";
    public static final String ACTION_PREVIOUS = "com.zupper.music.action.PREVIOUS";
    public static final String ACTION_SEEK = "com.zupper.music.action.SEEK";
    public static final String ACTION_STOP = "com.zupper.music.action.STOP";
    public static final String ACTION_OPTIONS = "com.zupper.music.action.OPTIONS";
    public static final String ACTION_VOLUME = "com.zupper.music.action.VOLUME";
    public static final String ACTION_TOGGLE_FAVOURITE = "com.zupper.music.action.TOGGLE_FAVOURITE";
    public static final String ACTION_SET_FAVOURITE = "com.zupper.music.action.SET_FAVOURITE";

    public static final String EXTRA_PAYLOAD = "payload";

    private static final String CHANNEL_ID = "zupper_playback";
    private static final int NOTIFICATION_ID = 4201;
    private static final String SESSION_ACTION_FAVOURITE = "TOGGLE_FAVOURITE";

    private static volatile ZupperMediaService instance;

    private final Handler handler = new Handler(Looper.getMainLooper());
    private final Random random = new Random();
    private final List<Item> queue = new ArrayList<>();
    private final ExecutorService artworkExecutor = Executors.newSingleThreadExecutor();
    private final Map<String, Bitmap> artworkCache = new HashMap<>();
    private Bitmap currentArtworkBitmap = null;
    private String artworkLoadingUrl = "";
    private boolean retryingCurrent = false;

    private MediaPlayer player;
    private MediaSession session;
    private AudioManager audioManager;
    private AudioFocusRequest focusRequest;
    private AudioAttributes audioAttributes;

    private int index = -1;
    private boolean prepared = false;
    private boolean playing = false;
    private boolean completed = false;
    private boolean hasFocus = false;
    private boolean resumeOnFocusGain = false;
    private boolean userPaused = false;
    private boolean foregroundStarted = false;
    private boolean noisyReceiverRegistered = false;
    private String repeatMode = "off";
    private boolean shuffle = false;
    private float volume = 1f;
    private String currentArtwork = "";

    private final BroadcastReceiver noisyReceiver = new BroadcastReceiver() {
        @Override
        public void onReceive(Context context, Intent intent) {
            if (AudioManager.ACTION_AUDIO_BECOMING_NOISY.equals(intent.getAction())) {
                pauseForExternalReason(true);
            }
        }
    };

    private final Runnable progressTicker = new Runnable() {
        @Override
        public void run() {
            if (player != null && prepared && playing) {
                emitProgress();
                handler.postDelayed(this, 500);
            }
        }
    };

    public static class Item {
        String id = "";
        String url = "";
        String path = "";
        String title = "Untitled";
        String artist = "Unknown artist";
        String artwork = "";
        double duration = 0;
        boolean favourite = false;
        boolean appData = false;
        boolean preview = false;

        static Item fromJson(JSONObject json) {
            Item item = new Item();
            item.id = json.optString("id", "");
            item.url = json.optString("url", "");
            item.path = json.optString("path", "");
            item.title = json.optString("title", "Untitled");
            item.artist = json.optString("artist", "Unknown artist");
            item.artwork = json.optString("artwork", "");
            item.duration = json.optDouble("duration", 0);
            item.favourite = json.optBoolean("favourite", false);
            item.appData = json.optBoolean("appData", false);
            item.preview = json.optBoolean("preview", false);
            return item;
        }
    }

    public static ZupperMediaService getInstance() {
        return instance;
    }

    public static boolean isRunning() {
        return instance != null;
    }

    public static String getStateJson() {
        ZupperMediaService service = instance;
        if (service == null) {
            JSONObject empty = new JSONObject();
            try {
                empty.put("playing", false);
                empty.put("hasQueue", false);
            } catch (Exception ignored) {}
            return empty.toString();
        }
        return service.snapshot().toString();
    }

    private JSONObject snapshot() {
        JSONObject data = new JSONObject();
        try {
            Item item = currentItem();
            data.put("playing", playing);
            data.put("prepared", prepared);
            data.put("loading", player != null && !prepared && !completed);
            data.put("index", index);
            data.put("hasQueue", !queue.isEmpty());
            data.put("repeat", repeatMode);
            data.put("shuffle", shuffle);
            if (item != null) {
                data.put("id", item.id);
                data.put("favourite", item.favourite);
                data.put("title", item.title);
                data.put("artist", item.artist);
                data.put("artwork", item.artwork == null ? "" : item.artwork);
                data.put("preview", item.preview);
                if (item.url != null && item.url.startsWith("http")) {
                    data.put("url", item.url);
                }
                double duration = item.duration;
                if (prepared && player != null && player.getDuration() > 0) {
                    duration = player.getDuration() / 1000.0;
                }
                data.put("duration", duration);
                if (prepared && player != null) {
                    try {
                        data.put("position", Math.max(0, player.getCurrentPosition() / 1000.0));
                    } catch (Exception ignored) {}
                }
            }
        } catch (Exception ignored) {}
        return data;
    }

    private Item currentItem() {
        if (index < 0 || index >= queue.size()) return null;
        return queue.get(index);
    }

    private void emit(String event, JSONObject data) {
        ZupperMediaPlugin.emit(event, data == null ? "{}" : data.toString());
    }

    private void emitState() {
        emit("state", snapshot());
    }

    private void emitProgress() {
        Item item = currentItem();
        if (item == null || player == null || !prepared) return;
        try {
            JSONObject data = new JSONObject();
            data.put("id", item.id);
            data.put("position", Math.max(0, player.getCurrentPosition() / 1000.0));
            int durationMs = player.getDuration();
            data.put("duration", durationMs > 0 ? durationMs / 1000.0 : item.duration);
            data.put("playing", playing);
            emit("progress", data);
        } catch (Exception ignored) {}
    }

    private void emitError(String message) {
        try {
            JSONObject data = new JSONObject();
            Item item = currentItem();
            if (item != null) data.put("id", item.id);
            data.put("message", message);
            emit("error", data);
        } catch (Exception ignored) {}
    }

    @Override
    public void onCreate() {
        super.onCreate();
        instance = this;
        audioManager = (AudioManager) getSystemService(Context.AUDIO_SERVICE);
        audioAttributes = new AudioAttributes.Builder()
            .setUsage(AudioAttributes.USAGE_MEDIA)
            .setContentType(AudioAttributes.CONTENT_TYPE_MUSIC)
            .build();
        focusRequest = new AudioFocusRequest.Builder(AudioManager.AUDIOFOCUS_GAIN)
            .setAudioAttributes(audioAttributes)
            .setWillPauseWhenDucked(false)
            .setAcceptsDelayedFocusGain(false)
            .setOnAudioFocusChangeListener(this)
            .build();

        ensureChannel();
        setupSession();
        registerNoisyReceiver();
    }

    private void ensureChannel() {
        NotificationManager manager = getSystemService(NotificationManager.class);
        if (manager == null) return;
        NotificationChannel channel = new NotificationChannel(
            CHANNEL_ID,
            "Playback",
            NotificationManager.IMPORTANCE_LOW
        );
        channel.setDescription("Music controls for Zupper");
        channel.setShowBadge(false);
        channel.setLockscreenVisibility(Notification.VISIBILITY_PUBLIC);
        channel.enableLights(false);
        channel.enableVibration(false);
        channel.setSound(null, null);
        manager.createNotificationChannel(channel);
    }

    private void setupSession() {
        session = new MediaSession(this, "Zupper");
        session.setFlags(
            MediaSession.FLAG_HANDLES_MEDIA_BUTTONS |
                MediaSession.FLAG_HANDLES_TRANSPORT_CONTROLS
        );
        session.setCallback(
            new MediaSession.Callback() {
                @Override
                public void onPlay() {
                    resumePlayback();
                }

                @Override
                public void onPause() {
                    pauseByUser();
                }

                @Override
                public void onSkipToNext() {
                    skipNext(true);
                }

                @Override
                public void onSkipToPrevious() {
                    skipPrevious();
                }

                @Override
                public void onSeekTo(long pos) {
                    seekToMs(pos);
                }

                @Override
                public void onStop() {
                    stopPlayback();
                }

                @Override
                public void onCustomAction(String action, android.os.Bundle extras) {
                    if (SESSION_ACTION_FAVOURITE.equals(action)) {
                        toggleFavourite();
                    }
                }
            }
        );
        session.setActive(true);
    }

    private void registerNoisyReceiver() {
        if (noisyReceiverRegistered) return;
        IntentFilter filter = new IntentFilter(AudioManager.ACTION_AUDIO_BECOMING_NOISY);
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            registerReceiver(noisyReceiver, filter, Context.RECEIVER_NOT_EXPORTED);
        } else {
            registerReceiver(noisyReceiver, filter);
        }
        noisyReceiverRegistered = true;
    }

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        // A foreground service must show its notification right away.
        ensureForeground();
        if (intent == null || intent.getAction() == null) {
            return START_STICKY;
        }
        String action = intent.getAction();
        String payload = intent.getStringExtra(EXTRA_PAYLOAD);
        JSONObject data = null;
        if (payload != null) {
            try {
                data = new JSONObject(payload);
            } catch (Exception ignored) {}
        }

        switch (action) {
            case ACTION_SET_QUEUE:
                handleSetQueue(data);
                break;
            case ACTION_PLAY_INDEX:
                if (data != null) playIndex(data.optInt("index", 0), true);
                break;
            case ACTION_TOGGLE_PLAY:
                if (playing) pauseByUser();
                else resumePlayback();
                break;
            case ACTION_PAUSE:
                pauseByUser();
                break;
            case ACTION_RESUME:
                resumePlayback();
                break;
            case ACTION_NEXT:
                skipNext(true);
                break;
            case ACTION_PREVIOUS:
                skipPrevious();
                break;
            case ACTION_SEEK:
                if (data != null) seekToMs((long) (data.optDouble("position", 0) * 1000));
                break;
            case ACTION_STOP:
                stopPlayback();
                break;
            case ACTION_OPTIONS:
                if (data != null) {
                    if (data.has("repeat")) repeatMode = data.optString("repeat", "off");
                    if (data.has("shuffle")) shuffle = data.optBoolean("shuffle", false);
                    updateSession();
                    updateNotification();
                }
                break;
            case ACTION_VOLUME:
                if (data != null) {
                    volume = (float) Math.max(0, Math.min(1, data.optDouble("volume", 1)));
                    applyVolume();
                }
                break;
            case ACTION_TOGGLE_FAVOURITE:
                toggleFavourite();
                break;
            case ACTION_SET_FAVOURITE:
                if (data != null) setFavourite(data.optString("id", ""), data.optBoolean("favourite", false));
                break;
            default:
                break;
        }
        return START_STICKY;
    }

    private void handleSetQueue(JSONObject data) {
        if (data == null) return;
        JSONArray array = data.optJSONArray("tracks");
        queue.clear();
        if (array != null) {
            for (int i = 0; i < array.length(); i += 1) {
                JSONObject entry = array.optJSONObject(i);
                if (entry != null) queue.add(Item.fromJson(entry));
            }
        }
        repeatMode = data.optString("repeat", repeatMode);
        shuffle = data.optBoolean("shuffle", shuffle);
        int wanted = data.optInt("index", 0);
        if (queue.isEmpty()) {
            updateSession();
            updateNotification();
            emitState();
            return;
        }
        if (wanted < 0 || wanted >= queue.size()) wanted = 0;
        playIndex(wanted, data.optBoolean("autoplay", true));
    }

    private void playIndex(int newIndex, boolean autoPlay) {
        retryingCurrent = false;
        playIndexInternal(newIndex, autoPlay);
    }

    private void playIndexInternal(int newIndex, boolean autoPlay) {
        if (newIndex < 0 || newIndex >= queue.size()) return;
        index = newIndex;
        userPaused = !autoPlay;
        completed = false;
        prepared = false;
        playing = false;
        releasePlayer();
        handler.removeCallbacks(progressTicker);

        Item item = queue.get(index);
        if (item == null) return;
        String nextArtwork = item.artwork == null ? "" : item.artwork;
        if (!nextArtwork.equals(currentArtwork)) {
            currentArtwork = nextArtwork;
            loadArtwork(currentArtwork);
        }

        try {
            MediaPlayer mp = createPlayerFor(item);
            player = mp;
            mp.setOnPreparedListener(mediaPlayer -> {
                if (player != mediaPlayer) return;
                prepared = true;
                completed = false;
                if (autoPlay && !userPaused) {
                    startPlaybackInternal(false);
                } else {
                    updateSession();
                    updateNotification();
                    emitState();
                }
            });
            mp.setOnCompletionListener(mediaPlayer -> {
                if (player != mediaPlayer) return;
                handleCompletion();
            });
            final boolean retryingNow = retryingCurrent;
            mp.setOnErrorListener((mediaPlayer, what, extra) -> {
                if (player != mediaPlayer) return true;
                playing = false;
                prepared = false;
                handler.removeCallbacks(progressTicker);
                boolean stream = item.url != null && item.url.startsWith("http");
                if (!retryingNow && !stream) {
                    // A saved link can fail on the first prepare after an app
                    // update. Try the file in Downloads and MediaStore once.
                    retryingCurrent = true;
                    playIndexInternal(index, autoPlay);
                    return true;
                }
                emitError(
                    stream
                        ? "This song could not be played. Check your connection and try again."
                        : "This downloaded song could not be opened. Download it again from the song menu."
                );
                updateSession();
                updateNotification();
                emitState();
                return true;
            });
            mp.prepareAsync();
        } catch (Exception error) {
            playing = false;
            prepared = false;
            player = null;
            boolean stream = item.url != null && item.url.startsWith("http");
            emitError(
                stream
                    ? "This song could not be played. Check your connection and try again."
                    : "This downloaded song could not be opened. Download it again from the song menu."
            );
            updateSession();
            updateNotification();
            emitState();
        }
        updateSession();
        updateNotification();
        emitState();
    }

    private MediaPlayer newPlayer() {
        MediaPlayer mp = new MediaPlayer();
        mp.setAudioAttributes(audioAttributes);
        return mp;
    }

    private File downloadFileFor(Item item) {
        if (item == null) return null;
        File file = resolveDownloadFile(item);
        if (file != null && file.exists() && file.isFile()) return file;
        String url = item.url == null ? "" : item.url;
        if (url.startsWith("file://")) {
            try {
                File direct = new File(Uri.parse(url).getPath());
                if (direct.exists() && direct.isFile()) return direct;
            } catch (Exception ignored) {
                // Try the next place.
            }
        }
        return null;
    }

    private String fileNameFor(Item item) {
        if (item == null) return "";
        if (item.path != null && !item.path.isEmpty()) {
            String path = item.path.startsWith("file://")
                ? Uri.parse(item.path).getPath()
                : item.path;
            if (path != null) {
                int slash = path.lastIndexOf('/');
                String name = slash >= 0 ? path.substring(slash + 1) : path;
                if (!name.isEmpty()) return name;
            }
        }
        String url = item.url == null ? "" : item.url;
        if (url.startsWith("content://")) {
            try (
                Cursor cursor = getContentResolver().query(
                    Uri.parse(url),
                    new String[] { MediaStore.MediaColumns.DISPLAY_NAME },
                    null,
                    null,
                    null
                )
            ) {
                if (cursor != null && cursor.moveToFirst()) {
                    String name = cursor.getString(0);
                    if (name != null && !name.isEmpty()) return name;
                }
            } catch (Exception ignored) {
                // The stale link can no longer be read. Use the saved path.
            }
        }
        return "";
    }

    private Uri findAudioByName(String name) {
        if (name == null || name.isEmpty()) return null;
        Uri collection = Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q
            ? MediaStore.Downloads.EXTERNAL_CONTENT_URI
            : MediaStore.Files.getContentUri("external");
        try (
            Cursor cursor = getContentResolver().query(
                collection,
                new String[] { MediaStore.MediaColumns._ID },
                MediaStore.MediaColumns.DISPLAY_NAME + "=?",
                new String[] { name },
                null
            )
        ) {
            if (cursor != null && cursor.moveToFirst()) {
                return ContentUris.withAppendedId(collection, cursor.getLong(0));
            }
        } catch (Exception ignored) {
            // MediaStore lookup is best-effort.
        }
        return null;
    }

    /**
     * Builds a player from the first source that works. A download can be
     * opened by its Downloads file, its saved content link, or its name in
     * MediaStore. Old content links stop working after some app updates.
     */
    private MediaPlayer createPlayerFor(Item item) throws IOException {
        String url = item.url == null ? "" : item.url;
        if (url.startsWith("http://") || url.startsWith("https://")) {
            MediaPlayer mp = newPlayer();
            try {
                mp.setDataSource(url);
                return mp;
            } catch (Exception error) {
                mp.release();
                throw new IOException("This song could not be played.", error);
            }
        }
        if (item.appData) {
            File file = resolveFile(item);
            if (file != null && file.exists()) {
                MediaPlayer mp = newPlayer();
                try {
                    mp.setDataSource(file.getAbsolutePath());
                    return mp;
                } catch (Exception ignored) {
                    mp.release();
                }
            }
        }
        File download = downloadFileFor(item);
        if (download != null) {
            MediaPlayer mp = newPlayer();
            try {
                mp.setDataSource(download.getAbsolutePath());
                return mp;
            } catch (Exception ignored) {
                mp.release();
            }
        }
        if (!retryingCurrent && url.startsWith("content://")) {
            MediaPlayer mp = newPlayer();
            try {
                mp.setDataSource(this, Uri.parse(url));
                return mp;
            } catch (Exception ignored) {
                mp.release();
            }
        }
        String name = fileNameFor(item);
        if (!name.isEmpty()) {
            Uri mediaUri = findAudioByName(name);
            if (mediaUri != null) {
                MediaPlayer mp = newPlayer();
                try {
                    mp.setDataSource(this, mediaUri);
                    return mp;
                } catch (Exception ignored) {
                    mp.release();
                }
            }
        }
        if (!url.isEmpty() && !url.startsWith("content://")) {
            MediaPlayer mp = newPlayer();
            try {
                mp.setDataSource(
                    url.startsWith("file://") ? Uri.parse(url).getPath() : url
                );
                return mp;
            } catch (Exception ignored) {
                mp.release();
            }
        }
        throw new IOException("This downloaded song could not be opened.");
    }

    private File resolveFile(Item item) {
        if (item.path == null || item.path.isEmpty()) return null;
        if (item.appData) return new File(getFilesDir(), item.path);
        return new File(item.path);
    }

    private File resolveDownloadFile(Item item) {
        if (item == null || item.path == null || item.path.isEmpty()) return null;
        String path = item.path;
        if (path.startsWith("/")) return new File(path);
        if (path.startsWith("file://")) {
            try {
                return new File(Uri.parse(path).getPath());
            } catch (Exception ignored) {
                return null;
            }
        }
        File downloads = Environment.getExternalStoragePublicDirectory(
            Environment.DIRECTORY_DOWNLOADS
        );
        String relative = path;
        if (relative.startsWith("Downloads/")) relative = relative.substring("Downloads/".length());
        return new File(downloads, relative);
    }

    private void loadArtwork(String url) {
        if (url == null || url.isEmpty()) {
            currentArtworkBitmap = null;
            return;
        }
        Bitmap cached = artworkCache.get(url);
        if (cached != null) {
            currentArtworkBitmap = cached;
            return;
        }
        currentArtworkBitmap = null;
        if (url.equals(artworkLoadingUrl)) return;
        artworkLoadingUrl = url;
        artworkExecutor.execute(() -> {
            Bitmap loaded = null;
            try {
                URLConnection connection = new URL(url).openConnection();
                connection.setConnectTimeout(8000);
                connection.setReadTimeout(8000);
                connection.setRequestProperty("User-Agent", "Zupper-Music");
                try (InputStream input = connection.getInputStream()) {
                    loaded = BitmapFactory.decodeStream(input);
                }
            } catch (Exception ignored) {
                // Songs play fine without cover art.
            }
            final Bitmap bitmap = loaded;
            handler.post(() -> {
                if (bitmap != null) {
                    if (artworkCache.size() > 24) artworkCache.clear();
                    artworkCache.put(url, bitmap);
                }
                if (url.equals(currentArtwork)) {
                    currentArtworkBitmap = bitmap;
                    updateSession();
                    updateNotification();
                }
            });
        });
    }

    private void applyVolume() {
        if (player == null) return;
        try {
            player.setVolume(volume, volume);
        } catch (Exception ignored) {}
    }

    private boolean requestFocus() {
        if (audioManager == null) return false;
        int result = audioManager.requestAudioFocus(focusRequest);
        hasFocus = result == AudioManager.AUDIOFOCUS_REQUEST_GRANTED;
        return hasFocus;
    }

    private void abandonFocus() {
        if (audioManager != null && focusRequest != null) {
            audioManager.abandonAudioFocusRequest(focusRequest);
        }
        hasFocus = false;
    }

    private void startPlaybackInternal(boolean fromFocusGain) {
        if (player == null || !prepared) return;
        if (!fromFocusGain && !hasFocus) {
            if (!requestFocus()) {
                playing = false;
                emitError("Another app is using audio right now.");
                emitState();
                return;
            }
        }
        try {
            if (completed) {
                player.seekTo(0);
                completed = false;
            }
            applyVolume();
            player.start();
            playing = true;
            userPaused = false;
            updateSession();
            updateNotification();
            emitState();
            handler.removeCallbacks(progressTicker);
            handler.postDelayed(progressTicker, 500);
        } catch (Exception error) {
            playing = false;
            emitError("This song could not be played.");
        }
    }

    /** User pressed play or resume. */
    private void resumePlayback() {
        userPaused = false;
        resumeOnFocusGain = false;
        if (queue.isEmpty()) return;
        if (player == null) {
            playIndex(index < 0 ? 0 : index, true);
            return;
        }
        if (prepared) {
            if (playing) return;
            startPlaybackInternal(false);
        } else if (completed || index >= 0) {
            playIndex(index < 0 ? 0 : index, true);
        }
    }

    /** User pressed pause. */
    private void pauseByUser() {
        userPaused = true;
        resumeOnFocusGain = false;
        pauseInternal();
    }

    /** Audio focus loss, headphone unplug or a phone call. */
    private void pauseForExternalReason(boolean blockAutoResume) {
        if (blockAutoResume) {
            userPaused = true;
            resumeOnFocusGain = false;
        }
        pauseInternal();
    }

    private void pauseInternal() {
        if (player != null && prepared) {
            try {
                if (player.isPlaying()) player.pause();
            } catch (Exception ignored) {}
        }
        playing = false;
        handler.removeCallbacks(progressTicker);
        updateSession();
        updateNotification();
        emitState();
    }

    @Override
    public void onAudioFocusChange(int focusChange) {
        switch (focusChange) {
            case AudioManager.AUDIOFOCUS_LOSS:
                // Another app took over audio. Do not resume on its own.
                resumeOnFocusGain = false;
                pauseInternal();
                abandonFocus();
                break;
            case AudioManager.AUDIOFOCUS_LOSS_TRANSIENT:
            case AudioManager.AUDIOFOCUS_LOSS_TRANSIENT_CAN_DUCK:
                // Phone call or short interruption. Resume when focus returns.
                if (playing) {
                    resumeOnFocusGain = true;
                    pauseInternal();
                }
                break;
            case AudioManager.AUDIOFOCUS_GAIN:
                hasFocus = true;
                if (resumeOnFocusGain && !userPaused) {
                    resumeOnFocusGain = false;
                    if (prepared && !playing) startPlaybackInternal(true);
                }
                break;
            default:
                break;
        }
    }

    private void seekToMs(long positionMs) {
        if (player == null || !prepared) return;
        try {
            long duration = player.getDuration();
            long next = Math.max(0, positionMs);
            if (duration > 0) next = Math.min(next, duration);
            player.seekTo((int) next);
            completed = false;
            updateSession();
            emitState();
        } catch (Exception ignored) {}
    }

    private void skipNext(boolean manual) {
        if (queue.isEmpty()) return;
        userPaused = false;
        resumeOnFocusGain = false;
        int size = queue.size();
        if (size == 1) {
            playIndex(index, true);
            return;
        }
        int nextIndex;
        if (shuffle) {
            do {
                nextIndex = random.nextInt(size);
            } while (nextIndex == index);
        } else {
            nextIndex = index + 1;
            if (nextIndex >= size) {
                if ("all".equals(repeatMode) || manual) {
                    nextIndex = 0;
                } else {
                    // End of queue, keep the last song ready to replay.
                    playing = false;
                    completed = true;
                    pauseInternal();
                    return;
                }
            }
        }
        playIndex(nextIndex, true);
    }

    private void skipPrevious() {
        if (queue.isEmpty()) return;
        if (player != null && prepared && playing) {
            try {
                if (player.getCurrentPosition() > 3000) {
                    seekToMs(0);
                    return;
                }
            } catch (Exception ignored) {}
        }
        userPaused = false;
        resumeOnFocusGain = false;
        int size = queue.size();
        if (size == 1) {
            playIndex(index, true);
            return;
        }
        int prevIndex;
        if (shuffle) {
            do {
                prevIndex = random.nextInt(size);
            } while (prevIndex == index);
        } else {
            prevIndex = index - 1;
            if (prevIndex < 0) prevIndex = size - 1;
        }
        playIndex(prevIndex, true);
    }

    private void handleCompletion() {
        if (queue.isEmpty()) return;
        if ("one".equals(repeatMode)) {
            if (player != null) {
                try {
                    player.seekTo(0);
                    applyVolume();
                    player.start();
                    playing = true;
                    updateSession();
                    updateNotification();
                    emitState();
                    handler.removeCallbacks(progressTicker);
                    handler.postDelayed(progressTicker, 500);
                } catch (Exception ignored) {}
            }
            return;
        }
        int size = queue.size();
        if (size == 1) {
            if ("all".equals(repeatMode)) {
                playIndex(index, true);
            } else {
                completed = true;
                playing = false;
                updateSession();
                updateNotification();
                emitState();
            }
            return;
        }
        int nextIndex;
        if (shuffle) {
            do {
                nextIndex = random.nextInt(size);
            } while (nextIndex == index);
        } else {
            nextIndex = index + 1;
            if (nextIndex >= size) {
                if ("all".equals(repeatMode)) nextIndex = 0;
                else {
                    completed = true;
                    playing = false;
                    updateSession();
                    updateNotification();
                    emitState();
                    return;
                }
            }
        }
        playIndex(nextIndex, true);
    }

    private void toggleFavourite() {
        Item item = currentItem();
        if (item == null) return;
        item.favourite = !item.favourite;
        emitFavourite(item);
        updateSession();
        updateNotification();
    }

    private void setFavourite(String id, boolean favourite) {
        boolean changed = false;
        for (Item item : queue) {
            if (item != null && item.id.equals(id)) {
                item.favourite = favourite;
                changed = true;
            }
        }
        Item current = currentItem();
        if (current != null && current.id.equals(id)) {
            updateSession();
            updateNotification();
        }
        if (changed) emitState();
    }

    private void emitFavourite(Item item) {
        try {
            JSONObject data = new JSONObject();
            data.put("id", item.id);
            data.put("favourite", item.favourite);
            emit("favourite", data);
        } catch (Exception ignored) {}
    }

    private void stopPlayback() {
        handler.removeCallbacks(progressTicker);
        playing = false;
        prepared = false;
        completed = false;
        userPaused = true;
        resumeOnFocusGain = false;
        releasePlayer();
        abandonFocus();
        if (session != null) {
            session.setPlaybackState(
                new PlaybackState.Builder()
                    .setState(PlaybackState.STATE_STOPPED, PlaybackState.PLAYBACK_POSITION_UNKNOWN, 0f)
                    .build()
            );
            session.setActive(false);
        }
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.N) {
            stopForeground(STOP_FOREGROUND_REMOVE);
        } else {
            stopForeground(true);
        }
        foregroundStarted = false;
        emit("stopped", new JSONObject());
        stopSelf();
    }

    private void releasePlayer() {
        if (player != null) {
            try {
                player.reset();
            } catch (Exception ignored) {}
            try {
                player.release();
            } catch (Exception ignored) {}
            player = null;
        }
    }

    private void ensureForeground() {
        Notification notification = buildNotification();
        if (!foregroundStarted) {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                startForeground(
                    NOTIFICATION_ID,
                    notification,
                    ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PLAYBACK
                );
            } else {
                startForeground(NOTIFICATION_ID, notification);
            }
            foregroundStarted = true;
        } else {
            NotificationManager manager = getSystemService(NotificationManager.class);
            if (manager != null) manager.notify(NOTIFICATION_ID, notification);
        }
    }

    private void updateNotification() {
        if (!foregroundStarted) {
            if (playing || prepared) ensureForeground();
            return;
        }
        NotificationManager manager = getSystemService(NotificationManager.class);
        if (manager != null) manager.notify(NOTIFICATION_ID, buildNotification());
    }

    private PendingIntent serviceIntent(String action) {
        Intent intent = new Intent(this, ZupperMediaService.class).setAction(action);
        int flags = PendingIntent.FLAG_UPDATE_CURRENT;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) flags |= PendingIntent.FLAG_IMMUTABLE;
        return PendingIntent.getService(this, action.hashCode(), intent, flags);
    }

    private Notification buildNotification() {
        Item item = currentItem();
        Intent launch = new Intent(this, MainActivity.class);
        launch.setFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        int piFlags = PendingIntent.FLAG_UPDATE_CURRENT;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) piFlags |= PendingIntent.FLAG_IMMUTABLE;
        PendingIntent contentIntent = PendingIntent.getActivity(this, 0, launch, piFlags);

        String title = item != null ? item.title : "Zupper";
        String subtitle = item != null ? item.artist : "Pick a song to start listening";
        boolean favourite = item != null && item.favourite;

        Notification.Builder builder = new Notification.Builder(this, CHANNEL_ID);
        builder
            .setSmallIcon(R.drawable.ic_stat_zupper)
            .setContentTitle(title)
            .setContentText(subtitle)
            .setContentIntent(contentIntent)
            .setVisibility(Notification.VISIBILITY_PUBLIC)
            .setCategory(Notification.CATEGORY_TRANSPORT)
            .setColor(0xFFD8FF4F)
            .setOnlyAlertOnce(true)
            .setShowWhen(false)
            .setOngoing(playing)
            .setDeleteIntent(serviceIntent(ACTION_STOP))
            .addAction(
                android.R.drawable.ic_media_previous,
                "Previous",
                serviceIntent(ACTION_PREVIOUS)
            )
            .addAction(
                playing ? android.R.drawable.ic_media_pause : android.R.drawable.ic_media_play,
                playing ? "Pause" : "Play",
                serviceIntent(ACTION_TOGGLE_PLAY)
            )
            .addAction(
                android.R.drawable.ic_media_next,
                "Next",
                serviceIntent(ACTION_NEXT)
            )
            .addAction(
                favourite
                    ? android.R.drawable.btn_star_big_on
                    : android.R.drawable.btn_star_big_off,
                favourite ? "Remove favourite" : "Add to favourites",
                serviceIntent(ACTION_TOGGLE_FAVOURITE)
            );

        if (currentArtworkBitmap != null) {
            builder.setLargeIcon(currentArtworkBitmap);
        }
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
            builder.setForegroundServiceBehavior(Notification.FOREGROUND_SERVICE_IMMEDIATE);
        }
        if (session != null) {
            builder.setStyle(
                new Notification.MediaStyle()
                    .setMediaSession(session.getSessionToken())
                    .setShowActionsInCompactView(0, 1, 2)
            );
        }
        return builder.build();
    }

    private void updateSession() {
        if (session == null) return;
        Item item = currentItem();
        long actions =
            PlaybackState.ACTION_PLAY |
            PlaybackState.ACTION_PAUSE |
            PlaybackState.ACTION_STOP |
            PlaybackState.ACTION_SKIP_TO_NEXT |
            PlaybackState.ACTION_SKIP_TO_PREVIOUS |
            PlaybackState.ACTION_SEEK_TO;

        int state = playing
            ? PlaybackState.STATE_PLAYING
            : prepared
            ? PlaybackState.STATE_PAUSED
            : PlaybackState.STATE_BUFFERING;
        long position = PlaybackState.PLAYBACK_POSITION_UNKNOWN;
        if (prepared && player != null) {
            try {
                position = player.getCurrentPosition();
            } catch (Exception ignored) {}
        }

        PlaybackState.Builder stateBuilder = new PlaybackState.Builder()
            .setActions(actions)
            .setState(state, position, playing ? 1f : 0f);

        if (item != null) {
            MediaMetadata.Builder meta = new MediaMetadata.Builder()
                .putString(MediaMetadata.METADATA_KEY_TITLE, item.title)
                .putString(MediaMetadata.METADATA_KEY_ARTIST, item.artist)
                .putString(MediaMetadata.METADATA_KEY_ALBUM, "Zupper");
            if (item.duration > 0) {
                meta.putLong(
                    MediaMetadata.METADATA_KEY_DURATION,
                    (long) (item.duration * 1000)
                );
            }
            if (currentArtworkBitmap != null) {
                meta.putBitmap(MediaMetadata.METADATA_KEY_ALBUM_ART, currentArtworkBitmap);
                meta.putBitmap(MediaMetadata.METADATA_KEY_ART, currentArtworkBitmap);
            }
            session.setMetadata(meta.build());

            stateBuilder.addCustomAction(
                new PlaybackState.CustomAction.Builder(
                    SESSION_ACTION_FAVOURITE,
                    item.favourite ? "Remove favourite" : "Add to favourites",
                    item.favourite
                        ? android.R.drawable.btn_star_big_on
                        : android.R.drawable.btn_star_big_off
                ).build()
            );
        }
        session.setPlaybackState(stateBuilder.build());
        session.setActive(true);
    }

    @Override
    public void onTaskRemoved(Intent rootIntent) {
        // Keep playing if the user only swiped the app out of recents.
        super.onTaskRemoved(rootIntent);
    }

    @Override
    public void onDestroy() {
        handler.removeCallbacksAndMessages(null);
        artworkExecutor.shutdownNow();
        releasePlayer();
        abandonFocus();
        if (noisyReceiverRegistered) {
            try {
                unregisterReceiver(noisyReceiver);
            } catch (Exception ignored) {}
            noisyReceiverRegistered = false;
        }
        if (session != null) {
            try {
                session.setActive(false);
                session.release();
            } catch (Exception ignored) {}
            session = null;
        }
        if (instance == this) instance = null;
        super.onDestroy();
    }

    @Override
    public IBinder onBind(Intent intent) {
        return null;
    }
}
