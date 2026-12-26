const { withDangerousMod } = require('expo/config-plugins');
const fs = require('fs');
const path = require('path');

const WIDGET_PREVIEW_MAP = {
  daymark_today_widget_info: 'widget_preview_daymarktodaywidget',
  small_habit_widget_info: 'widget_preview_smallhabitwidget',
  compact_habit_list_widget_info: 'widget_preview_compacthabitlistwidget',
  medium_habit_widget_info: 'widget_preview_mediumhabitwidget',
  weekly_progress_widget_info: 'widget_preview_weeklyprogresswidget',
  monthly_progress_widget_info: 'widget_preview_monthlyprogresswidget',
};

const withAndroidWidgetPreviews = (config) => {
  return withDangerousMod(config, [
    'android',
    async (modConfig) => {
      const projectRoot = modConfig.modRequest.projectRoot;
      const androidRoot = modConfig.modRequest.platformProjectRoot;
      const previewSrcDir = path.join(projectRoot, 'assets', 'widget-previews');
      const drawableDir = path.join(androidRoot, 'app/src/main/res/drawable');
      const xmlDir = path.join(androidRoot, 'app/src/main/res/xml');

      fs.mkdirSync(drawableDir, { recursive: true });

      for (const [xmlBase, drawableName] of Object.entries(WIDGET_PREVIEW_MAP)) {
        const srcPng = path.join(previewSrcDir, `${drawableName}.png`);
        const destPng = path.join(drawableDir, `${drawableName}.png`);
        if (fs.existsSync(srcPng)) {
          fs.copyFileSync(srcPng, destPng);
        }

        const xmlPath = path.join(xmlDir, `${xmlBase}.xml`);
        if (fs.existsSync(xmlPath)) {
          let xml = fs.readFileSync(xmlPath, 'utf8');
          if (!xml.includes('android:previewImage')) {
            xml = xml.replace(
              'android:widgetCategory="home_screen"',
              `android:previewImage="@drawable/${drawableName}"\n  android:widgetCategory="home_screen"`
            );
            fs.writeFileSync(xmlPath, xml, 'utf8');
          }
        }
      }

      return modConfig;
    },
  ]);
};

module.exports = withAndroidWidgetPreviews;
