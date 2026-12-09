package app.kalorientracker;

import android.service.notification.NotificationListenerService;

// Benachrichtigungszugriff für den Block "Mails". Android bindet diesen Dienst, sobald Nic den Zugriff erlaubt.
// Er speichert nichts: MailPlugin fragt bei Bedarf über instance die gerade sichtbaren Benachrichtigungen ab.
// instance ist null, solange Android den Dienst nicht gebunden hat (direkt nach dem Erlauben, nach einem Neustart).
public class GmailListener extends NotificationListenerService {
    static volatile GmailListener instance;

    @Override
    public void onListenerConnected() {
        super.onListenerConnected();
        instance = this;
    }

    @Override
    public void onListenerDisconnected() {
        if (instance == this) instance = null;
        super.onListenerDisconnected();
    }

    @Override
    public void onDestroy() {
        if (instance == this) instance = null;
        super.onDestroy();
    }
}
