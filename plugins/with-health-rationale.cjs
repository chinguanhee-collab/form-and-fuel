const {
  withAndroidManifest,
  withDangerousMod,
  AndroidConfig,
} = require("@expo/config-plugins");
const fs = require("node:fs/promises");
const path = require("node:path");

module.exports = function withHealthRationale(config) {
  const packageName = config.android?.package;
  if (!/^[a-zA-Z]\w*(\.[a-zA-Z]\w*)+$/.test(packageName ?? "")) {
    throw Error(
      "An Android package is required for the Health Connect privacy screen.",
    );
  }
  const activityName = `${packageName}.HealthPermissionsActivity`;
  config = withAndroidManifest(config, (config) => {
    const app = AndroidConfig.Manifest.getMainApplicationOrThrow(
      config.modResults,
    );
    const main = AndroidConfig.Manifest.getMainActivityOrThrow(
      config.modResults,
    );
    const rationale = "androidx.health.ACTION_SHOW_PERMISSIONS_RATIONALE";
    main["intent-filter"] = (main["intent-filter"] ?? []).filter(
      (filter) =>
        !(filter.action ?? []).some(
          (action) => action.$["android:name"] === rationale,
        ),
    );
    app.activity = (app.activity ?? []).filter(
      (activity) => activity.$["android:name"] !== activityName,
    );
    app.activity.push({
      $: {
        "android:name": activityName,
        "android:exported": "true",
        "android:theme": "@android:style/Theme.Material.NoActionBar",
      },
      "intent-filter": [{ action: [{ $: { "android:name": rationale } }] }],
    });
    const alias = app["activity-alias"]?.find(
      (item) => item.$["android:name"] === "ViewPermissionUsageActivity",
    );
    if (!alias)
      throw Error(
        "Configure react-native-health-connect before the health rationale plugin.",
      );
    alias.$["android:targetActivity"] = activityName;
    return config;
  });
  return withDangerousMod(config, [
    "android",
    async (config) => {
      const directory = path.join(
        config.modRequest.platformProjectRoot,
        "app",
        "src",
        "main",
        "java",
        ...packageName.split("."),
      );
      await fs.mkdir(directory, { recursive: true });
      await fs.writeFile(
        path.join(directory, "HealthPermissionsActivity.kt"),
        `package ${packageName}

import android.app.Activity
import android.graphics.Color
import android.os.Build
import android.os.Bundle
import android.view.WindowInsets
import android.widget.Button
import android.widget.LinearLayout
import android.widget.ScrollView
import android.widget.TextView

class HealthPermissionsActivity : Activity() {
  override fun onCreate(savedInstanceState: Bundle?) {
    super.onCreate(savedInstanceState)
    val padding = (24 * resources.displayMetrics.density).toInt()
    val layout = LinearLayout(this).apply {
      orientation = LinearLayout.VERTICAL
      setPadding(padding, padding * 2, padding, padding)
      setBackgroundColor(Color.rgb(20, 20, 20))
    }
    fun paragraph(content: String, size: Float = 17f) {
      layout.addView(TextView(this).apply {
        text = content
        textSize = size
        setTextColor(Color.WHITE)
        setPadding(0, 0, 0, padding)
      })
    }
    paragraph("Health Connect & your privacy", 25f)
    paragraph("Form & Fuel reads sleep, calories, resting heart rate, workout sessions, distance, steps, elevation gained, and workout heart-rate samples with your permission.")
    paragraph("You choose a source app. Daily summaries and source details are stored in your current Form & Fuel workspace. If you sign in, these summaries also save to your app account in Firebase.")
    paragraph("Sync runs when the app is open. Manual recovery entries take priority. Sleep is recorded on the day you wake up.")
    paragraph("To stop syncing, open Profile > Connected services > Stop sync. To revoke access, use Health Connect permissions in Android settings.")
    paragraph("To remove imported summaries from Form & Fuel, open Connected services > Remove imported health records.")
    layout.addView(Button(this).apply {
      text = "Back"
      setOnClickListener { finish() }
    })
    val scroll = ScrollView(this).apply {
      isFillViewport = true
      setBackgroundColor(Color.rgb(20, 20, 20))
      addView(layout)
    }
    scroll.setOnApplyWindowInsetsListener { view, insets ->
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
        val bars = insets.getInsets(WindowInsets.Type.systemBars() or WindowInsets.Type.displayCutout())
        layout.setPadding(
          padding + bars.left,
          padding + bars.top,
          padding + bars.right,
          padding + bars.bottom,
        )
      } else {
        @Suppress("DEPRECATION")
        layout.setPadding(
          padding + insets.systemWindowInsetLeft,
          padding + insets.systemWindowInsetTop,
          padding + insets.systemWindowInsetRight,
          padding + insets.systemWindowInsetBottom,
        )
      }
      view.onApplyWindowInsets(insets)
    }
    setContentView(scroll)
    scroll.requestApplyInsets()
  }
}
`,
      );
      return config;
    },
  ]);
};
