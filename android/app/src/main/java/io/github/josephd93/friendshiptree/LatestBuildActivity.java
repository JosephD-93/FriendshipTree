package io.github.josephd93.friendshiptree;

import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.net.Uri;
import android.os.Bundle;
import android.widget.Toast;

/** Prefer the GitHub app's repository releases list, not the web-only latest redirect. */
public class LatestBuildActivity extends Activity {
    private static final String REPOSITORY = "https://github.com/JosephD-93/FriendshipTree";
    private static final String RELEASES = REPOSITORY + "/releases";
    private static final String GITHUB_PACKAGE = "com.github.android";

    private boolean openNative(String url) {
        Intent intent = new Intent(Intent.ACTION_VIEW, Uri.parse(url));
        intent.addCategory(Intent.CATEGORY_BROWSABLE);
        intent.setPackage(GITHUB_PACKAGE);
        intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        try {
            startActivity(intent);
            return true;
        } catch (ActivityNotFoundException | SecurityException unavailable) {
            return false;
        }
    }

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        try {
            if (openNative(RELEASES)) return;
            // If the installed version cannot route releases, open the repo in GitHub.
            if (openNative(REPOSITORY)) return;
            Intent app = getPackageManager().getLaunchIntentForPackage(GITHUB_PACKAGE);
            if (app != null) {
                app.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                startActivity(app);
                return;
            }
            Intent browser = new Intent(Intent.ACTION_VIEW, Uri.parse(RELEASES));
            browser.addCategory(Intent.CATEGORY_BROWSABLE);
            browser.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            startActivity(browser);
        } catch (ActivityNotFoundException | SecurityException exception) {
            Toast.makeText(this, R.string.shortcut_no_browser, Toast.LENGTH_LONG).show();
        } finally {
            finish();
        }
    }
}
