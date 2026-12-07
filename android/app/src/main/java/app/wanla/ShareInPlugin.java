package app.wanla;

import android.content.Intent;
import android.database.Cursor;
import android.net.Uri;
import android.provider.OpenableColumns;
import androidx.core.content.IntentCompat;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.File;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.io.OutputStream;

/**
 * รับคลิป / รูป / ข้อความที่ผู้ใช้กด "แชร์" มาจากแอปอื่น (แกลเลอรี, TikTok, Files ...)
 * ไฟล์ถูกคัดลอกไว้ในแคชของแอป (ลบของเก่าทุกครั้ง) แล้วส่งตำแหน่งไฟล์ให้หน้าเว็บอ่านต่อ
 * JS: take() = ของที่แชร์มาตอนเปิดแอป, event "shared" = แชร์มาระหว่างแอปเปิดอยู่
 */
@CapacitorPlugin(name = "ShareIn")
public class ShareInPlugin extends Plugin {
    private static final long MAX_BYTES = 60L * 1024 * 1024;
    private JSObject pending;

    @Override
    public void load() {
        pending = read(getActivity().getIntent());
    }

    @Override
    protected void handleOnNewIntent(Intent intent) {
        super.handleOnNewIntent(intent);
        JSObject data = read(intent);
        if (data != null) {
            pending = null;
            notifyListeners("shared", data, true);
        }
    }

    @PluginMethod
    public void take(PluginCall call) {
        JSObject result = pending != null ? pending : new JSObject();
        pending = null;
        call.resolve(result);
    }

    private JSObject read(Intent intent) {
        if (intent == null || !Intent.ACTION_SEND.equals(intent.getAction())) return null;
        String type = intent.getType() == null ? "" : intent.getType();
        JSObject data = new JSObject();
        data.put("type", type);
        String text = intent.getStringExtra(Intent.EXTRA_TEXT);
        if (text != null) data.put("text", text);
        Uri uri = IntentCompat.getParcelableExtra(intent, Intent.EXTRA_STREAM, Uri.class);
        if (uri != null) {
            try {
                File dir = new File(getContext().getCacheDir(), "shared");
                if (!dir.exists() && !dir.mkdirs()) throw new Exception("read_failed");
                File[] old = dir.listFiles();
                if (old != null) for (File f : old) f.delete();
                String name = displayName(uri);
                File out = new File(dir, "in-" + System.currentTimeMillis() + extension(name, type));
                long total = 0;
                try (InputStream in = getContext().getContentResolver().openInputStream(uri);
                     OutputStream os = new FileOutputStream(out)) {
                    if (in == null) throw new Exception("read_failed");
                    byte[] buf = new byte[65536];
                    int n;
                    while ((n = in.read(buf)) > 0) {
                        total += n;
                        if (total > MAX_BYTES) throw new Exception("too_big");
                        os.write(buf, 0, n);
                    }
                }
                data.put("path", out.getAbsolutePath());
                data.put("name", name);
                data.put("size", total);
            } catch (Exception e) {
                data.put("error", "too_big".equals(e.getMessage()) ? "too_big" : "read_failed");
            }
        }
        intent.setAction(null); // ไม่ประมวลผลการแชร์เดิมซ้ำ (เช่น ตอนหมุนจอ)
        return data;
    }

    private String displayName(Uri uri) {
        try (Cursor c = getContext().getContentResolver().query(uri, new String[] { OpenableColumns.DISPLAY_NAME }, null, null, null)) {
            if (c != null && c.moveToFirst()) {
                String s = c.getString(0);
                if (s != null) return s;
            }
        } catch (Exception ignored) {
        }
        String last = uri.getLastPathSegment();
        return last != null ? last : "shared";
    }

    private static String extension(String name, String type) {
        int dot = name.lastIndexOf('.');
        if (dot > 0 && name.length() - dot <= 6) return name.substring(dot).toLowerCase();
        switch (type) {
            case "video/mp4": return ".mp4";
            case "video/quicktime": return ".mov";
            case "video/webm": return ".webm";
            case "image/jpeg": return ".jpg";
            case "image/png": return ".png";
            case "image/webp": return ".webp";
            case "image/heic": return ".heic";
            default: return "";
        }
    }
}
