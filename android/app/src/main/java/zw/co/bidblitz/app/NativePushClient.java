package zw.co.bidblitz.app;
import android.content.Context;
import org.json.JSONObject;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.security.SecureRandom;
public final class NativePushClient {
    static String secret() {
        byte[] bytes = new byte[32]; new SecureRandom().nextBytes(bytes);
        StringBuilder s = new StringBuilder(); for(byte b:bytes) s.append(String.format(java.util.Locale.ROOT,"%02x",b & 255)); return s.toString();
    }
    static boolean register(String code, String secret, String token) {
        HttpURLConnection connection = null;
        try {
            connection = (HttpURLConnection) new URL("https://www.bidblitz.co.zw/api/native-push/register").openConnection();
            connection.setRequestMethod("POST"); connection.setDoOutput(true); connection.setInstanceFollowRedirects(false);
            connection.setConnectTimeout(5000); connection.setReadTimeout(5000);
            connection.setRequestProperty("Content-Type","application/json");
            JSONObject body = new JSONObject(); if(code != null) body.put("code", code); body.put("secret",secret); body.put("token",token);
            try(java.io.OutputStream out = connection.getOutputStream()) { out.write(body.toString().getBytes(StandardCharsets.UTF_8)); }
            return connection.getResponseCode() == 200;
        } catch(Exception e) { return false; } finally { if(connection != null) connection.disconnect(); }
    }
    static android.content.SharedPreferences prefs(Context c) { return c.getSharedPreferences("native_push", Context.MODE_PRIVATE); }
}
