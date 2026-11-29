package zw.co.bidblitz.app;
import android.Manifest;
import android.app.Activity;
import android.app.AlertDialog;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import com.google.firebase.messaging.FirebaseMessaging;
public class NativePushActivity extends Activity {
    private String code;
    @Override public void onCreate(Bundle state) {
        super.onCreate(state);
        Uri uri = getIntent().getData();
        code = uri == null ? null : uri.getQueryParameter("code");
        if (uri == null || !"bidblitz".equals(uri.getScheme()) || !"native-push".equals(uri.getHost()) || code == null || !code.matches("[0-9a-f]{64}")) { finish(); return; }
        new AlertDialog.Builder(this).setTitle("Enable BidBlitz notifications").setMessage("Allow messages and listing updates on this phone?").setNegativeButton("Cancel", (d,w)->finish()).setOnCancelListener(d->finish()).setPositiveButton("Enable",(d,w)->{
            if(Build.VERSION.SDK_INT >= 33 && checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED)
                requestPermissions(new String[]{Manifest.permission.POST_NOTIFICATIONS}, 7);
            else enroll();
        }).show();
    }
    @Override public void onRequestPermissionsResult(int request, String[] permissions, int[] results) {
        super.onRequestPermissionsResult(request,permissions,results);
        if(request == 7 && results.length > 0 && results[0] == PackageManager.PERMISSION_GRANTED) enroll(); else finish();
    }
    private void enroll() {
        FirebaseMessaging.getInstance().getToken().addOnCompleteListener(task -> {
            if(!task.isSuccessful()) { result(false); return; }
            final String secret = NativePushClient.secret();
            new Thread(()->{
                boolean ok = NativePushClient.register(code,secret,task.getResult());
                if(ok) { NativePushClient.prefs(this).edit().putString("secret",secret).apply(); FirebaseMessaging.getInstance().setAutoInitEnabled(true); }
                runOnUiThread(()->result(ok));
            }).start();
        });
    }
    private void result(boolean ok) {
        new AlertDialog.Builder(this).setTitle(ok ? "Notifications enabled" : "Could not enable notifications").setMessage(ok ? "Return to BidBlitz. You can change alerts in your account menu." : "Return to BidBlitz and try again.").setPositiveButton("OK",(d,w)->finish()).setOnCancelListener(d->finish()).show();
    }
}
