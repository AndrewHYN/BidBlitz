package zw.co.bidblitz.app;
import android.app.*;
import android.content.*;
import android.net.Uri;
import android.os.Build;
import android.Manifest;
import android.content.pm.PackageManager;
import com.google.firebase.messaging.FirebaseMessagingService;
import com.google.firebase.messaging.RemoteMessage;
import com.google.androidbrowserhelper.trusted.LauncherActivity;
import java.util.Map;
public class BidBlitzMessagingService extends FirebaseMessagingService {
    @Override public void onNewToken(String token) {
        String secret = NativePushClient.prefs(this).getString("secret",null);
        if(secret != null) NativePushClient.register(null,secret,token);
    }
    private String safePath(String s) {
        return s != null && (s.equals("/notifications") || s.equals("/admin/listings") || s.matches("/(messages|listing|sell)/[0-9a-fA-F-]{36}")) ? s : "/notifications";
    }
    @Override public void onMessageReceived(RemoteMessage message) {
        if(Build.VERSION.SDK_INT >= 33 && checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) return;
        Map<String,String> data = message.getData();
        String path = safePath(data.get("url"));
        NotificationManager manager = (NotificationManager)getSystemService(NOTIFICATION_SERVICE);
        if(Build.VERSION.SDK_INT >= 26) manager.createNotificationChannel(new NotificationChannel("marketplace","Marketplace alerts",NotificationManager.IMPORTANCE_HIGH));
        Uri uri = Uri.parse("https://www.bidblitz.co.zw" + path);
        Intent intent = new Intent(this,LauncherActivity.class).setAction(Intent.ACTION_VIEW).setData(uri).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        String tag = data.get("tag"); if(tag == null) tag = "bidblitz";
        PendingIntent open = PendingIntent.getActivity(this,tag.hashCode(),intent,PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        Notification.Builder b = Build.VERSION.SDK_INT >= 26 ? new Notification.Builder(this,"marketplace") : new Notification.Builder(this);
        String title = data.get("title"), body = data.get("body"), label = data.get("actionLabel");
        b.setSmallIcon(R.drawable.ic_bidblitz_notification).setContentTitle(title == null ? "BidBlitz" : title).setContentText(body == null ? "Open BidBlitz to see your update." : body).setStyle(new Notification.BigTextStyle().bigText(body)).setContentIntent(open).setAutoCancel(true).setVisibility(Notification.VISIBILITY_PRIVATE).addAction(new Notification.Action.Builder(android.graphics.drawable.Icon.createWithResource(this,R.drawable.ic_bidblitz_notification),label == null ? "Open" : label,open).build());
        if(Build.VERSION.SDK_INT < 26) b.setPriority(Notification.PRIORITY_HIGH).setDefaults(Notification.DEFAULT_ALL);
        manager.notify(tag,1,b.build());
    }
}
