package io.github.josephd93.friendshiptree;

import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.net.Uri;
import android.os.Bundle;
import android.widget.Toast;

/** Opens the permanent latest-release page without starting or resetting the main WebView. */
public class LatestBuildActivity extends Activity {
    private static final String LATEST_RELEASE =
        "https://github.com/JosephD-93/FriendshipTree/releases/latest";

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        try {
            Intent browser = new Intent(Intent.ACTION_VIEW, Uri.parse(LATEST_RELEASE));
            browser.addCategory(Intent.CATEGORY_BROWSABLE);
            browser.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            Intent github = new Intent(browser);
            github.setPackage("com.github.android");
            try {
                startActivity(github);
            } catch (ActivityNotFoundException | SecurityException noGitHubHandler) {
                startActivity(browser);
            }
        } catch (ActivityNotFoundException exception) {
            Toast.makeText(this, R.string.shortcut_no_browser, Toast.LENGTH_LONG).show();
        } finally {
            finish();
        }
    }
}
